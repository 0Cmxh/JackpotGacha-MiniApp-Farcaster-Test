# 🎰 JackpotGacha - Farcaster MiniApp

![Base](https://img.shields.io/badge/Base-0052FF?style=flat&logo=ethereum&logoColor=white)
![Farcaster](https://img.shields.io/badge/Farcaster-8A63D2?style=flat)
![Chainlink](https://img.shields.io/badge/Chainlink-375BD2?style=flat&logo=chainlink&logoColor=white)
![Next.js](https://img.shields.io/badge/Next.js-000000?style=flat&logo=next.js&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-007ACC?style=flat&logo=typescript&logoColor=white)

**JackpotGacha** is a decentralized social raffle game built as a MiniApp for the Farcaster ecosystem. Combine the excitement of gacha gaming with blockchain transparency and Farcaster's social integration.

## 🌟 Key Features

### 🎮 Game Mechanics
- **$0.10 USD Tickets**: Fixed dollar price, automatically converted to ETH via Chainlink Price Feeds
- **Top 5 Jackpot**: The top 5 players compete for the main jackpot
- **85% Refunds**: Random refund system for 85% of tickets
- **2-Hour Rounds**: Each round lasts exactly 2 hours
- **Weight System**: More tickets = higher chance to win (based on square root of tickets)

### 🔗 Technical Integrations
- **Chainlink VRF v2.5**: Truly random randomness for draws
- **Chainlink Price Feeds**: Real-time USD/ETH conversion
- **Chainlink Automation**: Automatic round finalization
- **Base Network**: Deployed on Base for low fees
- **Farcaster SDK**: Native integration with Farcaster wallets

### 🏆 Prize System

#### Main Jackpot (50% of net pot)
1. **1st Place**: 25% of prize pool
2. **2nd Place**: 12.5% of prize pool
3. **3rd Place**: 6.5% of prize pool
4. **4th Place**: 3% of prize pool
5. **5th Place**: 3% of prize pool

#### Refund System (Remaining 50%)
- **85% of tickets** receive partial refunds
- Random selection via Chainlink VRF
- Refund value: 85% of ticket price

## 🏗️ Technical Architecture

### Smart Contract (`JackpotGacha.sol`)

```solidity
contract JackpotGacha is Ownable, ReentrancyGuard, VRFConsumer, AutomationCompatibleInterface
```

**Main Components:**

#### 1. **Price Oracle Integration**
```solidity
function currentTicketWei() public view returns (uint256) {
    (, int256 answer,,,) = ETH_USD_FEED.latestRoundData();
    require(answer > 0, "bad price");
    uint8 dec = ETH_USD_FEED.decimals();
    return (ticketUsdCents * 1e18 * (10 ** dec)) / (100 * uint256(answer));
}
```
- Integration with Chainlink ETH/USD Price Feed
- Automatic conversion from $0.10 USD to equivalent ETH value
- Protection against invalid prices

#### 2. **Chainlink VRF Integration**
```solidity
function _requestFinalizeInternal() internal {
    uint256 reqId = VRF_COORDINATOR.requestRandomWords(
        VRF_KEYHASH_2_GWEI, VRF_SUB_ID, vrfConfs, vrfGasLimit, 4
    );
    requestToRound[reqId] = currentRound;
    r.vrfRequested = true;
}
```
- Uses VRF v2.5 for cryptographically secure randomness
- 4 random numbers per round (1 for top winners, 3 for refunds)
- Configurable gas limit for cost optimization

#### 3. **Automation Integration**
```solidity
function checkUpkeep(bytes calldata) external view override
    returns (bool upkeepNeeded, bytes memory performData) {
    Round storage r = rounds[currentRound];
    upkeepNeeded = (block.timestamp >= r.endTs) &&
                   (!r.vrfRequested) &&
                   (!r.finalized) &&
                   (tickets[currentRound].length > 0);
}
```
- Automatic round finalization via Chainlink Automation
- Condition checking for execution
- Protection against duplicate execution

#### 4. **Winner Selection Algorithm**
```solidity
function _pickTopWinnersEmit(uint256 roundId, uint256 seed0, uint256 prizePool)
    internal returns (uint256 paidTotal) {
    address[] memory top = _topNBySqrtTickets(roundId, 5);
    // Weight based on square root of tickets
    uint256 wi = _sqrt(ticketsByWallet[roundId][top[i]]);
}
```
- Weight-based selection (√tickets)
- Proportional selection algorithm
- Protection against manipulation

### Frontend Architecture

#### 1. **Farcaster SDK Integration**
```typescript
async function getMiniAppSigner() {
    const sdk = await loadSDK();
    const provider = await sdk.wallet.getEthereumProvider();
    return new ethers.BrowserProvider(provider).getSigner();
}
```

#### 2. **Real-time Price Fetching**
```typescript
async function buy() {
    // Fetch current price from contract
    const currentTicketPrice = await c.currentTicketWei();
    const value = currentTicketPrice * BigInt(n);

    // Gas estimation with error handling
    const gasEstimate = await c.buyTickets.estimateGas(n, { value });
}
```

#### 3. **Error Handling & UX**
- Contract configuration verification
- Specific VRF/Price Feed error handling
- Fallback to demo mode
- Detailed user feedback

## 🔧 Setup and Deployment

### Prerequisites
- Node.js 18+
- Base Network account
- Chainlink VRF Subscription
- Chainlink Automation Upkeep

### 1. Installation
```bash
npm install
# or
pnpm install
# or
yarn install
```

### 2. Environment Configuration
```bash
# .env.local
NEXT_PUBLIC_CONTRACT_ADDRESS=0x...
NEXT_PUBLIC_CHAIN_ID=8453
NEXT_PUBLIC_CHAIN_NAME=Base
NEXT_PUBLIC_RPC_URL=https://mainnet.base.org
NEXT_PUBLIC_APP_URL=https://yourdomain.com
```

### 3. Contract Deployment
```bash
# Deploy via Remix or Hardhat
# Base Mainnet addresses already configured:
# ETH/USD Feed: 0x71041dddad3595F9CEd3DcCFBe3D1F4b0a16Bb70
# VRF Coordinator: 0xd5D517aBE5cF79B7e95eC98dB0f0277788aFF634
```

### 4. Post-Deployment Configuration
```solidity
// Configure VRF Subscription
contract.setVRF(subscriptionId, gasLimit, confirmations);

// Configure Automation Forwarder
contract.setAutomationForwarder(forwarderAddress);

// Adjust economic parameters (optional)
contract.setEconomics(usdCents, refundPct, feeBps, feeAddress);
```

### 5. Local Development
```bash
npm run dev
# Open http://localhost:3000
```

### 6. Frontend Deployment
```bash
npm run build
# Deploy to Vercel, Netlify, etc.
```

## 📊 Data Structure

### Round Structure
```solidity
struct Round {
    uint256 id;        // Unique round ID
    uint256 startTs;   // Start timestamp
    uint256 endTs;     // End timestamp
    uint256 pot;       // Total accumulated value
    bool vrfRequested; // If randomness was requested
    bool finalized;    // If round was finalized
}
```

### Storage Mappings
```solidity
mapping(uint256 => address[]) public tickets;              // tickets[roundId] = [addresses]
mapping(uint256 => mapping(address => uint256)) public ticketsByWallet; // count per wallet
mapping(uint256 => mapping(address => uint256)) public claimable;       // claimable amounts
```

## 🔒 Security and Audits

### Implemented Security Measures
- **ReentrancyGuard**: Protection against reentrancy attacks
- **Ownable**: Administrative access control
- **VRF Integration**: Cryptographically secure randomness
- **Price Feed Validation**: Valid price verification
- **Gas Optimization**: Optimizations to reduce costs

### Security Considerations
- ⚠️ **This project is for educational purposes**
- ⚠️ **Not audited by security firms**
- ⚠️ **Use at your own risk in production**

## 🌐 Contract Addresses

### Base Mainnet
- **JackpotGacha Contract**: `0xb87327355b07029487370Ef03872a6485eF0FF7D`
- **ETH/USD Price Feed**: `0x71041dddad3595F9CEd3DcCFBe3D1F4b0a16Bb70`
- **VRF Coordinator**: `0xd5D517aBE5cF79B7e95eC98dB0f0277788aFF634`

## 📱 Farcaster MiniApp

### Configuration
- Manifest file: `public/.well-known/farcaster.json`
- Icon: 1024x1024 PNG without transparency at `public/icon.png`
- OG Image: `/api/og` endpoint for dynamic images

### Farcaster Integration
- Wallet provider via `sdk.wallet.getEthereumProvider()`
- Sharing via `sdk.actions.composeCast(...)`
- Native Base Chain support (EIP-155: 8453)

## 🎯 Roadmap and Future Improvements

### V2 Features
- [ ] Multi-token support (USDC, USDT)
- [ ] NFT rewards integration
- [ ] Social leaderboards
- [ ] Referral system
- [ ] Cross-chain compatibility

### Optimizations
- [ ] Gas optimization audits
- [ ] Frontend performance improvements
- [ ] Mobile-first redesign
- [ ] Advanced analytics dashboard

## 🤝 Contributions

This is a private project, but we're open to:
- Bug reports
- Improvement suggestions
- Architecture discussions
- UX/UI feedback

## 📄 License

This project is private and proprietary. All rights reserved.

## 🔗 Useful Links

- [Farcaster Developer Docs](https://docs.farcaster.xyz/)
- [Chainlink VRF Documentation](https://docs.chain.link/vrf)
- [Base Network Documentation](https://docs.base.org/)
- [Next.js Documentation](https://nextjs.org/docs)

---

**Built with ❤️ for the Farcaster ecosystem**

*JackpotGacha - Where luck meets blockchain technology*