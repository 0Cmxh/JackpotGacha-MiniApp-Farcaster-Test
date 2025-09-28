# 🔗 Chainlink Integration Documentation

This document provides detailed information about JackpotGacha's integration with Chainlink services.

## Overview

JackpotGacha leverages three core Chainlink services:
- **Price Feeds**: For real-time ETH/USD conversion
- **VRF v2.5**: For cryptographically secure randomness
- **Automation**: For autonomous round finalization

## 📊 Price Feeds Integration

### ETH/USD Price Feed
- **Contract Address**: `0x71041dddad3595F9CEd3DcCFBe3D1F4b0a16Bb70` (Base Mainnet)
- **Decimals**: 8
- **Update Frequency**: ~30 seconds
- **Heartbeat**: 3600 seconds (1 hour)

### Implementation
```solidity
AggregatorV3Interface public constant ETH_USD_FEED =
    AggregatorV3Interface(0x71041dddad3595F9CEd3DcCFBe3D1F4b0a16Bb70);

function currentTicketWei() public view returns (uint256) {
    (, int256 answer,,,) = ETH_USD_FEED.latestRoundData();
    require(answer > 0, "bad price");
    uint8 dec = ETH_USD_FEED.decimals();
    return (ticketUsdCents * 1e18 * (10 ** dec)) / (100 * uint256(answer));
}
```

### Price Calculation Logic
1. Fetch latest ETH/USD price from Chainlink
2. Convert $0.10 USD to Wei equivalent
3. Formula: `(10 cents * 1e18 * 10^8) / (100 * ETH_price_in_cents)`

### Error Handling
- Validates price > 0
- Reverts with "bad price" if feed returns invalid data
- Frontend fallback to cached price in case of temporary failures

## 🎲 VRF v2.5 Integration

### VRF Coordinator
- **Contract Address**: `0xd5D517aBE5cF79B7e95eC98dB0f0277788aFF634` (Base Mainnet)
- **Key Hash**: `0x00b81b5a830cb0a4009fbd8904de511e28631e62ce5ad231373d3cdad373ccab` (2 gwei)
- **Confirmations**: 3 blocks
- **Gas Limit**: 300,000

### VRF Configuration
```solidity
uint256 public VRF_SUB_ID = 0;        // Must be set by owner
uint32  public vrfGasLimit = 300000;
uint16  public vrfConfs    = 3;

function setVRF(uint256 subId, uint32 gasLimit, uint16 confs) external onlyOwner {
    VRF_SUB_ID = subId;
    vrfGasLimit = gasLimit;
    vrfConfs = confs;
}
```

### Randomness Request
```solidity
function _requestFinalizeInternal() internal {
    uint256 reqId = VRF_COORDINATOR.requestRandomWords(
        VRF_KEYHASH_2_GWEI,
        VRF_SUB_ID,
        vrfConfs,
        vrfGasLimit,
        4  // Request 4 random words
    );
    requestToRound[reqId] = currentRound;
    r.vrfRequested = true;
}
```

### Random Number Usage
1. **Word 1**: Top 5 winner selection
2. **Word 2**: Refund lottery seed
3. **Word 3**: Additional entropy for refunds
4. **Word 4**: Reserved for future features

### VRF Callback
```solidity
function rawFulfillRandomWords(uint256 requestId, uint256[] calldata rw) external override {
    require(msg.sender == address(VRF_COORDINATOR), "only VRF");
    _fulfillRandomness(requestId, rw);
}
```

## ⚙️ Automation Integration

### Automation Setup
- **Network**: Base Mainnet
- **Trigger**: Time-based + Custom logic
- **Upkeep**: Custom logic upkeep
- **Gas Limit**: 2,500,000

### Check Upkeep Logic
```solidity
function checkUpkeep(bytes calldata) external view override
    returns (bool upkeepNeeded, bytes memory performData) {
    Round storage r = rounds[currentRound];
    upkeepNeeded =
        (block.timestamp >= r.endTs) &&      // Round has ended
        (!r.vrfRequested) &&                 // VRF not yet requested
        (!r.finalized) &&                    // Round not finalized
        (tickets[currentRound].length > 0);  // Has participants

    if (upkeepNeeded) {
        performData = abi.encode(currentRound);
    }
}
```

### Perform Upkeep
```solidity
function performUpkeep(bytes calldata performData) external override onlyForwarderOrOwner {
    uint256 rid = (performData.length > 0) ? abi.decode(performData, (uint256)) : currentRound;
    Round storage r = rounds[rid];
    require(block.timestamp >= r.endTs, "not ended");
    require(!r.vrfRequested && !r.finalized, "already");
    require(tickets[rid].length > 0, "no tickets");
    _requestFinalizeInternal();
}
```

### Forwarder Security
```solidity
modifier onlyForwarderOrOwner() {
    require(msg.sender == automationForwarder || msg.sender == owner(), "not authorized");
    _;
}

function setAutomationForwarder(address a) external onlyOwner {
    require(a != address(0), "zero addr");
    automationForwarder = a;
    emit AutomationForwarderSet(a);
}
```

## 🔧 Setup Instructions

### 1. VRF Subscription Setup
1. Visit [Chainlink VRF Subscription Manager](https://vrf.chain.link/)
2. Connect wallet and switch to Base network
3. Create new subscription
4. Fund subscription with LINK tokens
5. Add JackpotGacha contract as consumer
6. Note subscription ID for contract configuration

### 2. Automation Upkeep Setup
1. Visit [Chainlink Automation](https://automation.chain.link/)
2. Connect wallet and switch to Base network
3. Register new upkeep:
   - Target Contract: JackpotGacha address
   - Admin Address: Your address
   - Gas Limit: 2,500,000
   - Starting Balance: 5+ LINK
   - Check Data: `0x` (empty)
4. Note forwarder address from upkeep details
5. Call `setAutomationForwarder(forwarderAddress)` on contract

### 3. Contract Configuration
```solidity
// After deployment, call these functions:
contract.setVRF(subscriptionId, 300000, 3);
contract.setAutomationForwarder(forwarderAddress);
```

## 💡 Best Practices

### VRF Optimization
- Use appropriate gas limit (300k is usually sufficient)
- Request only needed number of random words
- Handle fulfillment failures gracefully
- Monitor subscription LINK balance

### Price Feed Reliability
- Always validate price data
- Implement circuit breakers for extreme price movements
- Consider price staleness checks
- Have fallback mechanisms

### Automation Efficiency
- Optimize `checkUpkeep` for gas efficiency
- Use specific conditions to avoid unnecessary executions
- Monitor upkeep balance and performance
- Set appropriate gas limits

## 🚨 Common Issues & Solutions

### VRF Issues
**Problem**: VRF request fails
**Solutions**:
- Check subscription has sufficient LINK
- Verify contract is added as consumer
- Ensure gas limit is adequate
- Check network congestion

**Problem**: VRF fulfillment delayed
**Solutions**:
- Increase confirmation blocks
- Check if gas limit is too low
- Monitor Chainlink network status

### Price Feed Issues
**Problem**: "bad price" error
**Solutions**:
- Check if price feed is operational
- Verify correct feed address for network
- Implement price staleness checks

### Automation Issues
**Problem**: Upkeep not executing
**Solutions**:
- Check upkeep has sufficient LINK balance
- Verify `checkUpkeep` returns true
- Check if forwarder address is correct
- Monitor automation network status

## 📈 Monitoring & Analytics

### Key Metrics to Monitor
- VRF request frequency and fulfillment time
- Price feed update frequency and deviation
- Automation execution success rate
- Gas consumption patterns

### Recommended Monitoring Tools
- Chainlink ecosystem monitoring
- Custom event tracking for contract interactions
- Gas usage analytics
- Price deviation alerts

## 🔮 Future Enhancements

### Planned Integrations
- Cross-chain VRF for multi-chain deployment
- Additional price feeds for multi-currency support
- Functions for off-chain computation
- Proof of Reserve for transparency

### Optimization Opportunities
- Batch VRF requests for multiple rounds
- Dynamic gas limit adjustment
- Adaptive price update thresholds
- Advanced automation conditions