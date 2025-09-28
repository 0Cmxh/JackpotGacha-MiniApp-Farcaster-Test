# 🚀 Deployment Guide

Complete guide for deploying JackpotGacha to production.

## 📋 Pre-Deployment Checklist

### Infrastructure Requirements
- [ ] Domain name registered
- [ ] SSL certificate configured
- [ ] CDN setup (optional)
- [ ] Base network RPC endpoint
- [ ] Deployment wallet with ETH for gas

### Chainlink Services
- [ ] VRF Subscription created and funded
- [ ] Automation Upkeep registered and funded
- [ ] ETH/USD Price Feed verified on Base

### Development Environment
- [ ] Node.js 18+ installed
- [ ] Git repository ready
- [ ] Environment variables configured
- [ ] Contract compiled and tested

## 🔧 Smart Contract Deployment

### 1. Prepare Deployment Environment

```bash
# Clone repository
git clone https://github.com/yourusername/jackpotgacha
cd jackpotgacha

# Install dependencies
npm install

# Set up environment
cp .env.example .env.local
```

### 2. Configure Environment Variables

```bash
# .env.local
PRIVATE_KEY=your_private_key_here
RPC_URL=https://mainnet.base.org
ETHERSCAN_API_KEY=your_basescan_api_key
```

### 3. Deploy Contract (Remix Method)

1. **Open Remix IDE**: https://remix.ethereum.org/
2. **Import Contract**: Upload `contract.sol`
3. **Compile Contract**:
   - Solidity version: 0.8.24
   - Enable optimization: 200 runs
4. **Deploy Configuration**:
   - Network: Base Mainnet
   - Account: Your deployment wallet
   - Gas Limit: 3,000,000
5. **Deploy Contract**
6. **Verify Contract**: Use Basescan verification

### 4. Deploy Contract (Hardhat Method)

```javascript
// hardhat.config.js
require("@nomicfoundation/hardhat-toolbox");

module.exports = {
  solidity: {
    version: "0.8.24",
    settings: {
      optimizer: {
        enabled: true,
        runs: 200
      }
    }
  },
  networks: {
    base: {
      url: "https://mainnet.base.org",
      accounts: [process.env.PRIVATE_KEY]
    }
  },
  etherscan: {
    apiKey: process.env.ETHERSCAN_API_KEY,
    customChains: [
      {
        network: "base",
        chainId: 8453,
        urls: {
          apiURL: "https://api.basescan.org/api",
          browserURL: "https://basescan.org"
        }
      }
    ]
  }
};
```

```javascript
// scripts/deploy.js
async function main() {
  const JackpotGacha = await ethers.getContractFactory("JackpotGacha");
  const contract = await JackpotGacha.deploy();
  await contract.deployed();

  console.log("JackpotGacha deployed to:", contract.address);

  // Verify contract
  await hre.run("verify:verify", {
    address: contract.address,
    constructorArguments: [],
  });
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
```

```bash
# Deploy contract
npx hardhat run scripts/deploy.js --network base

# Note the contract address for frontend configuration
```

## ⚙️ Post-Deployment Configuration

### 1. Configure Chainlink Services

```solidity
// 1. Set VRF Subscription (replace with your subscription ID)
contract.setVRF(123, 300000, 3);

// 2. Set Automation Forwarder (get from Chainlink Automation)
contract.setAutomationForwarder(0xYourForwarderAddress);

// 3. Optional: Adjust economics
contract.setEconomics(10, 85, 100, 0xYourFeeAddress);
```

### 2. Test Contract Functions

```bash
# Test basic functionality
cast call $CONTRACT_ADDRESS "currentRound()" --rpc-url https://mainnet.base.org
cast call $CONTRACT_ADDRESS "currentTicketWei()" --rpc-url https://mainnet.base.org
```

## 🌐 Frontend Deployment

### 1. Configure Environment

```bash
# .env.local (production)
NEXT_PUBLIC_CONTRACT_ADDRESS=0xYourContractAddress
NEXT_PUBLIC_CHAIN_ID=8453
NEXT_PUBLIC_CHAIN_NAME=Base
NEXT_PUBLIC_RPC_URL=https://mainnet.base.org
NEXT_PUBLIC_APP_URL=https://yourdomain.com
```

### 2. Build and Test

```bash
# Build production bundle
npm run build

# Test locally
npm start

# Verify all features work correctly
```

### 3. Deploy to Vercel

```bash
# Install Vercel CLI
npm i -g vercel

# Login to Vercel
vercel login

# Deploy
vercel --prod

# Set environment variables in Vercel dashboard
```

### 4. Deploy to Netlify

```bash
# Build for static export
npm run build
npm run export

# Deploy to Netlify
# Upload 'out' directory or connect GitHub repo
```

### 5. Deploy to Custom Server

```bash
# Build application
npm run build

# Copy files to server
scp -r .next user@yourserver:/var/www/jackpotgacha/
scp package.json user@yourserver:/var/www/jackpotgacha/

# On server
cd /var/www/jackpotgacha
npm install --production
pm2 start npm --name "jackpotgacha" -- start
```

## 📱 Farcaster MiniApp Setup

### 1. Configure Manifest

Update `public/.well-known/farcaster.json`:

```json
{
  "miniapp": {
    "version": "1",
    "name": "JackpotGacha",
    "homeUrl": "https://yourdomain.com",
    "iconUrl": "https://yourdomain.com/icon.svg",
    "splashImageUrl": "https://yourdomain.com/icon.svg",
    "splashBackgroundColor": "#0f172a",
    "requiredChains": ["eip155:8453"],
    "requiredCapabilities": [
      "actions.ready",
      "actions.composeCast",
      "wallet.getEthereumProvider"
    ],
    "description": "Social raffle on Base: $0.10 tickets, top-5 jackpot, random 85% refunds."
  }
}
```

### 2. Verify Icon Requirements

- Size: 1024x1024 pixels
- Format: PNG
- No transparency
- Location: `public/icon.png`

### 3. Test MiniApp

1. Share your URL in Farcaster client
2. Test wallet connection
3. Verify ticket purchase flow
4. Test sharing functionality

## 🔍 Verification & Testing

### Contract Verification Checklist

- [ ] Contract verified on Basescan
- [ ] All functions callable
- [ ] Events emitted correctly
- [ ] Access controls working
- [ ] VRF integration functional
- [ ] Price feed returning valid data
- [ ] Automation upkeep executing

### Frontend Testing Checklist

- [ ] Loads correctly in Farcaster
- [ ] Wallet connection works
- [ ] Ticket purchase flow complete
- [ ] Price display accurate
- [ ] Error handling working
- [ ] Mobile responsive
- [ ] Share functionality works

### Performance Testing

```bash
# Lighthouse audit
npm install -g lighthouse
lighthouse https://yourdomain.com --view

# Load testing
npm install -g loadtest
loadtest -n 1000 -c 10 https://yourdomain.com
```

## 🚨 Emergency Procedures

### Contract Issues

1. **Pause Contract** (if implemented):
   ```solidity
   contract.pause();
   ```

2. **Emergency Withdrawal** (owner only):
   ```solidity
   contract.emergencyWithdraw();
   ```

3. **Update Configuration**:
   ```solidity
   contract.setEconomics(newParams);
   ```

### Frontend Issues

1. **Rollback Deployment**:
   ```bash
   vercel rollback
   ```

2. **Enable Maintenance Mode**:
   - Update environment variable
   - Display maintenance message

3. **Check Service Status**:
   - Verify Chainlink services
   - Check Base network status
   - Monitor error rates

## 📊 Monitoring Setup

### Application Monitoring

```javascript
// Add to your app
import { Analytics } from '@vercel/analytics/react';

export default function App() {
  return (
    <>
      <YourApp />
      <Analytics />
    </>
  );
}
```

### Contract Event Monitoring

```javascript
// Monitor contract events
const contract = new ethers.Contract(address, abi, provider);

contract.on("TicketBought", (id, buyer, n, paidWei, ticketWei) => {
  console.log(`Ticket bought: ${n} tickets by ${buyer}`);
  // Send to analytics
});

contract.on("RoundStarted", (id, endTs) => {
  console.log(`New round started: ${id}`);
  // Update monitoring dashboard
});
```

### Health Checks

```javascript
// API route: /api/health
export default async function handler(req, res) {
  try {
    // Check contract connectivity
    const contract = getContract(provider);
    const currentRound = await contract.currentRound();

    // Check price feed
    const ticketPrice = await contract.currentTicketWei();

    res.status(200).json({
      status: 'healthy',
      currentRound: currentRound.toString(),
      ticketPrice: ethers.formatEther(ticketPrice)
    });
  } catch (error) {
    res.status(500).json({
      status: 'unhealthy',
      error: error.message
    });
  }
}
```

## 🔐 Security Considerations

### Production Security

- [ ] Private keys secured (hardware wallet/HSM)
- [ ] Environment variables encrypted
- [ ] Access logs enabled
- [ ] Rate limiting implemented
- [ ] CORS configured properly
- [ ] CSP headers set
- [ ] SSL/TLS enforced

### Operational Security

- [ ] Admin functions restricted
- [ ] Monitoring alerts configured
- [ ] Backup procedures documented
- [ ] Incident response plan ready
- [ ] Regular security reviews scheduled

## 📈 Launch Strategy

### Soft Launch (Week 1)
- Deploy to production
- Test with small group
- Monitor for issues
- Gather feedback

### Public Launch (Week 2)
- Announce on Farcaster
- Social media campaign
- Monitor scaling needs
- Collect user feedback

### Post-Launch (Ongoing)
- Monitor metrics
- Optimize performance
- Plan feature updates
- Community engagement

## 🛠️ Maintenance

### Regular Tasks
- Monitor Chainlink service balances
- Check contract performance
- Update dependencies
- Review security logs
- Backup critical data

### Updates
- Test updates on testnet first
- Plan migration strategies
- Communicate changes to users
- Monitor post-update performance