// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {Ownable} from "@openzeppelin/contracts/access/Ownable.sol";
import {ReentrancyGuard} from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";

/* -------- Minimal Chainlink Automation interface (avoid import hassles in Remix) -------- */
interface AutomationCompatibleInterface {
  function checkUpkeep(bytes calldata checkData) external view returns (bool upkeepNeeded, bytes memory performData);
  function performUpkeep(bytes calldata performData) external;
}

/* -------- External interfaces -------- */
interface AggregatorV3Interface {
  function latestRoundData() external view returns (uint80,int256,uint256,uint256,uint80);
  function decimals() external view returns (uint8);
}

interface IVRFCoordinatorV25 {
  function requestRandomWords(
    bytes32 keyHash,
    uint256 subId,
    uint16 requestConfirmations,
    uint32 callbackGasLimit,
    uint32 numWords
  ) external returns (uint256 requestId);
}

abstract contract VRFConsumer {
  function rawFulfillRandomWords(uint256 requestId, uint256[] calldata randomWords) external virtual;
}

/**
 * JackpotGacha (Base)
 * - Chainlink Automation (checkUpkeep/performUpkeep) + Forwarder gating
 * - Only the Automation Forwarder OR Owner can finalize
 * - $0.10 ticket (USD-pegged via ETH/USD feed), 1% fee
 * - 50% net → Top-5 jackpot (√tickets), 50% net → 85% refunds
 */
contract JackpotGacha is Ownable, ReentrancyGuard, VRFConsumer, AutomationCompatibleInterface {
  /* -------- Chainlink addresses: Base mainnet -------- */
  // ETH/USD price feed (Base)
  AggregatorV3Interface public constant ETH_USD_FEED =
    AggregatorV3Interface(0x71041dddad3595F9CEd3DcCFBe3D1F4b0a16Bb70); // Base ETH/USD. :contentReference[oaicite:1]{index=1}
  // VRF v2.5 Coordinator (Base)
  IVRFCoordinatorV25 public constant VRF_COORDINATOR =
    IVRFCoordinatorV25(0xd5D517aBE5cF79B7e95eC98dB0f0277788aFF634);     // Supported networks. :contentReference[oaicite:2]{index=2}
  // Gas lane (2 gwei) keyHash (Base)
  bytes32 public constant VRF_KEYHASH_2_GWEI =
    0x00b81b5a830cb0a4009fbd8904de511e28631e62ce5ad231373d3cdad373ccab; // Supported networks. :contentReference[oaicite:3]{index=3}

  /* -------- VRF config -------- */
  uint256 public VRF_SUB_ID = 0;        // set via setVRF(subId, gasLimit, confs)
  uint32  public vrfGasLimit = 300000;
  uint16  public vrfConfs    = 3;

  /* -------- Economics / round -------- */
  uint256 public ticketUsdCents = 10;   // $0.10
  uint8   public refundPct      = 85;   // 85%
  uint256 public roundDuration  = 2 hours;
  uint256 public feeBps         = 100;  // 1%
  address public feeTo          = 0x28F4a9a2E747ec2cb1b4E235a55DFF5bE2EF48D6;

  struct Round {
    uint256 id;
    uint256 startTs;
    uint256 endTs;
    uint256 pot;           // gross (before dev fee)
    bool    vrfRequested;
    bool    finalized;
  }

  uint256 public currentRound;
  mapping(uint256 => Round) public rounds;

  // tickets
  mapping(uint256 => address[]) public tickets;
  mapping(uint256 => mapping(address => uint256)) public ticketsByWallet;
  mapping(uint256 => address[]) public participants;
  mapping(uint256 => mapping(address => bool)) public isParticipant;

  // claims
  mapping(uint256 => mapping(address => uint256)) public claimable;

  // VRF request tracking
  mapping(uint256 => uint256) public requestToRound;

  // Automation: only Forwarder (or Owner) can performUpkeep
  address public automationForwarder;

  /* -------- Events -------- */
  event RoundStarted(uint256 indexed id, uint256 endTs);
  event TicketBought(uint256 indexed id, address indexed buyer, uint256 n, uint256 paidWei, uint256 ticketWei);
  event RandomnessRequested(uint256 indexed id, uint256 reqId);
  event TopWinnerPicked(uint256 indexed id, uint256 index, address winner, uint256 amount);
  event WinnersSummary(uint256 indexed id, uint256 jackpotPaid, uint256 refundsCount, uint256 totalPaid);
  event Claimed(uint256 indexed id, address indexed user, uint256 amount);
  event AutomationForwarderSet(address indexed forwarder);

  /* -------- Modifiers -------- */
  modifier onlyForwarderOrOwner() {
    require(msg.sender == automationForwarder || msg.sender == owner(), "not authorized");
    _;
  }

  /* -------- Constructor -------- */
  constructor() Ownable(msg.sender) { _startNewRound(); }

  /* -------- Admin -------- */
  function setVRF(uint256 subId, uint32 gasLimit, uint16 confs) external onlyOwner {
    VRF_SUB_ID = subId; vrfGasLimit = gasLimit; vrfConfs = confs;
  }
  function setEconomics(uint256 usdCents, uint8 _refundPct, uint256 _feeBps, address _feeTo) external onlyOwner {
    require(_refundPct >= 80 && _refundPct <= 90, "refund 80..90");
    require(_feeTo != address(0), "feeTo=0");
    ticketUsdCents = usdCents; refundPct = _refundPct; feeBps = _feeBps; feeTo = _feeTo;
  }
  function setRoundDuration(uint256 secs) external onlyOwner { require(secs >= 30 minutes, "too short"); roundDuration = secs; }

  // set after registering the upkeep (Automation App → Upkeep details → Forwarder)
  function setAutomationForwarder(address a) external onlyOwner {
    require(a != address(0), "zero addr");
    automationForwarder = a;
    emit AutomationForwarderSet(a);
  }

  /* -------- Lifecycle -------- */
  function _startNewRound() internal {
    currentRound += 1;
    rounds[currentRound] = Round({
      id: currentRound,
      startTs: block.timestamp,
      endTs: block.timestamp + roundDuration,
      pot: 0,
      vrfRequested: false,
      finalized: false
    });
    emit RoundStarted(currentRound, rounds[currentRound].endTs);
  }

  /* -------- Pricing: $0.10 → wei via Chainlink ETH/USD -------- */
  function currentTicketWei() public view returns (uint256) {
    (, int256 answer,,,) = ETH_USD_FEED.latestRoundData();
    require(answer > 0, "bad price");
    uint8 dec = ETH_USD_FEED.decimals();
    return (ticketUsdCents * 1e18 * (10 ** dec)) / (100 * uint256(answer));
  }

  /* -------- Buy -------- */
  function buyTickets(uint256 n) external payable nonReentrant {
    require(n > 0, "n=0");
    Round storage r = rounds[currentRound];
    require(block.timestamp < r.endTs, "ended");

    uint256 priceWei = currentTicketWei();
    uint256 want = priceWei * n;
    require(msg.value >= want, "underpay");

    r.pot += want;

    if (!isParticipant[currentRound][msg.sender]) {
      isParticipant[currentRound][msg.sender] = true;
      participants[currentRound].push(msg.sender);
    }
    for (uint256 i = 0; i < n; i++) { tickets[currentRound].push(msg.sender); }
    ticketsByWallet[currentRound][msg.sender] += n;

    emit TicketBought(currentRound, msg.sender, n, msg.value, priceWei);

    uint256 excess = msg.value - want;
    if (excess > 0) {
      (bool ok,) = msg.sender.call{value: excess}("");
      require(ok, "refund excess failed");
    }
  }

  /* -------- Manual finalize (owner fallback) -------- */
  function requestFinalize() external onlyOwner { _requestFinalizeInternal(); }

  /* -------- Automation (Chainlink) -------- */
  function checkUpkeep(bytes calldata) external view override returns (bool upkeepNeeded, bytes memory performData) {
    Round storage r = rounds[currentRound];
    upkeepNeeded =
      (block.timestamp >= r.endTs) &&
      (!r.vrfRequested) &&
      (!r.finalized) &&
      (tickets[currentRound].length > 0);
    if (upkeepNeeded) {
      performData = abi.encode(currentRound);
    }
  }

  function performUpkeep(bytes calldata performData) external override onlyForwarderOrOwner {
    uint256 rid = (performData.length > 0) ? abi.decode(performData, (uint256)) : currentRound;
    Round storage r = rounds[rid];
    require(block.timestamp >= r.endTs, "not ended");
    require(!r.vrfRequested && !r.finalized, "already");
    require(tickets[rid].length > 0, "no tickets");
    _requestFinalizeInternal();
  }

  /* -------- Internal finalize → VRF request -------- */
  function _requestFinalizeInternal() internal {
    Round storage r = rounds[currentRound];
    require(block.timestamp >= r.endTs, "not ended");
    require(!r.vrfRequested && !r.finalized, "already");

    uint256 reqId = VRF_COORDINATOR.requestRandomWords(
      VRF_KEYHASH_2_GWEI, VRF_SUB_ID, vrfConfs, vrfGasLimit, 4
    );
    requestToRound[reqId] = currentRound;
    r.vrfRequested = true;
    emit RandomnessRequested(currentRound, reqId);
  }

  /* -------- VRF callback -------- */
  function rawFulfillRandomWords(uint256 requestId, uint256[] calldata rw) external override {
    require(msg.sender == address(VRF_COORDINATOR), "only VRF");
    _fulfillRandomness(requestId, rw);
  }

  function _fulfillRandomness(uint256 requestId, uint256[] calldata rw) internal {
    uint256 rid = requestToRound[requestId];
    Round storage r = rounds[rid];
    require(!r.finalized, "finalized");
    require(tickets[rid].length > 0, "no tickets");

    // 1) dev fee (1%) + net
    uint256 fee = (r.pot * feeBps) / 10_000;
    uint256 net = r.pot - fee;
    (bool okFee,) = feeTo.call{value: fee}(""); require(okFee, "fee xfer");

    // 2) jackpot: 50% of net → Top-5 (√tickets)
    uint256 prizePool = (net * 50) / 100;
    uint256 jackpotPaid = _pickTopWinnersEmit(rid, rw[0], prizePool);

    // 3) refunds: remaining 50% of net → 85% per ticket
    uint256 refundPool = net - jackpotPaid;
    uint256 refundsCount = _assignRefunds(rid, (rw.length > 1 ? rw[1] : rw[0]), refundPool);

    r.finalized = true;
    emit WinnersSummary(rid, jackpotPaid, refundsCount, net - refundPool);

    _startNewRound();
  }

  /* -------- Internals (stack-friendly) -------- */
  function _payoutForPick(uint256 pick, uint256 pool) internal pure returns (uint256) {
    if (pick == 0) return (pool * 250) / 1000; // 25.0%
    if (pick == 1) return (pool * 125) / 1000; // 12.5%
    if (pick == 2) return (pool *  65) / 1000; //  6.5%
    return (pool * 30) / 1000;                 //  3.0% (for pick 3 and 4)
  }

  function _pickTopWinnersEmit(uint256 roundId, uint256 seed0, uint256 prizePool) internal returns (uint256 paidTotal) {
    address[] memory top = _topNBySqrtTickets(roundId, 5);
    uint256 L = top.length;

    uint256[] memory w = new uint256[](L);
    uint256 totalW;
    for (uint256 i = 0; i < L; i++) { uint256 wi = _sqrt(ticketsByWallet[roundId][top[i]]); w[i] = wi; totalW += wi; }

    uint256 seed = seed0;
    // *** stack fix: storage pointer instead of nested mapping index each time ***
    mapping(address => uint256) storage bucket = claimable[roundId];

    for (uint256 pick = 0; pick < L; pick++) {
      if (totalW == 0) break;
      seed = uint256(keccak256(abi.encode(seed, pick)));
      uint256 rdn = seed % totalW;

      uint256 acc; uint256 chosen;
      for (uint256 i = 0; i < L; i++) {
        uint256 wi = w[i];
        if (wi == 0) continue;
        acc += wi;
        if (rdn < acc) { chosen = i; break; }
      }

      address winner = top[chosen];
      uint256 pay = _payoutForPick(pick, prizePool);

      // was: claimable[roundId][winner] += pay;  // <- triggers stack-too-deep in some builds
      bucket[winner] += pay; // <-- storage pointer reduces stack pressure

      paidTotal += pay;

      emit TopWinnerPicked(roundId, pick, winner, pay);

      totalW -= w[chosen];
      w[chosen] = 0;
    }
  }

  function _assignRefunds(uint256 roundId, uint256 seed0, uint256 refundPool) internal returns (uint256 refundsCount) {
    if (refundPool == 0) return 0;
    uint256 ticketWei = currentTicketWei();
    uint256 refundPer = (ticketWei * refundPct) / 100;
    if (refundPer == 0) return 0;

    address[] memory tix = tickets[roundId];
    uint256 totalTickets = tix.length;

    uint256 seed = seed0;
    uint256 maxK = refundPool / refundPer;

    // *** stack fix: reuse storage pointer here as well ***
    mapping(address => uint256) storage bucket = claimable[roundId];

    for (uint256 i = 0; i < maxK && refundPool >= refundPer; i++) {
      seed = uint256(keccak256(abi.encode(seed, i)));
      uint256 idx = seed % totalTickets;
      address cand = tix[idx];
      bucket[cand] += refundPer;  // was: claimable[roundId][cand] += refundPer;
      refundPool -= refundPer;
      refundsCount++;
    }
  }

  /* -------- Views / helpers -------- */
  function _topNBySqrtTickets(uint256 roundId, uint256 N) internal view returns (address[] memory) {
    address[] memory parts = participants[roundId];
    address[] memory res = new address[](N);
    uint256[] memory val = new uint256[](N);
    for (uint256 i = 0; i < parts.length; i++) {
      address wlt = parts[i];
      uint256 score = _sqrt(ticketsByWallet[roundId][wlt]);
      for (uint256 j = 0; j < N; j++) {
        if (score > val[j]) {
          for (uint256 k = N - 1; k > j; k--) { res[k] = res[k-1]; val[k] = val[k-1]; }
          res[j] = wlt; val[j] = score; break;
        }
      }
    }
    uint256 m; for (uint256 j = 0; j < N; j++) if (res[j] != address(0)) m++;
    address[] memory out = new address[](m == 0 ? 1 : m);
    if (m == 0) { out[0] = address(0); } else { for (uint256 j = 0; j < m; j++) out[j] = res[j]; }
    return out;
  }

  function claim(uint256 roundId) external nonReentrant {
    uint256 amt = claimable[roundId][msg.sender];
    require(amt > 0, "nothing");
    claimable[roundId][msg.sender] = 0;
    (bool ok,) = msg.sender.call{value: amt}("");
    require(ok, "xfer");
    emit Claimed(roundId, msg.sender, amt);
  }

  function _sqrt(uint256 x) internal pure returns (uint256 y) {
    if (x == 0) return 0;
    uint256 z = (x + 1) / 2; y = x;
    while (z < y) { y = z; z = (x / z + z) / 2; }
  }

  receive() external payable {}
}
