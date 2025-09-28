# 🏗️ JackpotGacha Architecture

Comprehensive technical architecture documentation for the JackpotGacha MiniApp.

## 📁 Project Structure

```
jackpotgacha/
├── 📄 Smart Contract
│   └── contract.sol                 # Main JackpotGacha contract
├── 🎨 Frontend Application
│   ├── app/
│   │   ├── page.tsx                # Main application page
│   │   ├── layout.tsx              # App layout wrapper
│   │   └── api/
│   │       └── og/
│   │           └── route.tsx       # Dynamic OG image generation
│   ├── components/
│   │   ├── Countdown.tsx           # Round countdown timer
│   │   └── ShareButton.tsx         # Farcaster sharing component
│   └── lib/
│       ├── contract.ts             # Contract interaction utilities
│       ├── farcaster.ts            # Farcaster SDK integration
│       ├── providers.ts            # Provider configurations
│       └── jackpotgacha.abi.json   # Contract ABI
├── 🌐 Public Assets
│   ├── public/
│   │   ├── .well-known/
│   │   │   └── farcaster.json      # Farcaster MiniApp manifest
│   │   ├── icon.png                # App icon (1024x1024)
│   │   └── icon.svg                # Vector icon
├── ⚙️ Configuration
│   ├── .env.example                # Environment template
│   ├── .env.local                  # Local environment (gitignored)
│   ├── .gitignore                  # Git ignore rules
│   ├── next.config.mjs             # Next.js configuration
│   ├── tailwind.config.js          # Tailwind CSS config
│   ├── tsconfig.json               # TypeScript configuration
│   └── package.json                # Dependencies and scripts
└── 📚 Documentation
    ├── README.md                   # Main project documentation
    ├── CHAINLINK.md               # Chainlink integration details
    ├── DEPLOYMENT.md              # Deployment instructions
    └── ARCHITECTURE.md            # This file
```

## 🏛️ System Architecture

### High-Level Overview

```mermaid
graph TB
    subgraph "Frontend Layer"
        FA[Farcaster Client] --> UI[Next.js UI]
        UI --> SDK[Farcaster SDK]
    end

    subgraph "Blockchain Layer"
        UI --> WP[Wallet Provider]
        WP --> BC[Base Chain]
        BC --> JG[JackpotGacha Contract]
    end

    subgraph "Chainlink Services"
        JG --> PF[Price Feeds]
        JG --> VRF[VRF v2.5]
        JG --> AUTO[Automation]
    end

    subgraph "External Services"
        PF --> ETHUSD[ETH/USD Oracle]
        VRF --> VRFC[VRF Coordinator]
        AUTO --> AUTOC[Automation Network]
    end
```

### Component Interactions

```mermaid
sequenceDiagram
    participant U as User
    participant F as Farcaster
    participant UI as Frontend
    participant W as Wallet
    participant C as Contract
    participant CL as Chainlink

    U->>F: Open MiniApp
    F->>UI: Load Application
    UI->>W: Request Wallet Connection
    W->>UI: Provide Signer

    U->>UI: Buy Tickets
    UI->>C: Get Current Price
    C->>CL: Fetch ETH/USD Price
    CL->>C: Return Price Data
    C->>UI: Return Ticket Price
    UI->>C: Execute buyTickets()
    C->>UI: Transaction Receipt

    Note over C: Round Timer Expires
    CL->>C: Trigger performUpkeep()
    C->>CL: Request Random Numbers
    CL->>C: Fulfill Random Numbers
    C->>C: Distribute Prizes
```

## 🔧 Technical Components

### Smart Contract Layer

#### Core Contract (`JackpotGacha.sol`)
- **Base Class**: `Ownable`, `ReentrancyGuard`, `VRFConsumer`, `AutomationCompatibleInterface`
- **Language**: Solidity 0.8.24
- **Network**: Base Mainnet (Chain ID: 8453)
- **Features**:
  - Round-based gameplay
  - Chainlink price feeds integration
  - VRF-powered randomness
  - Automated execution
  - Gas-optimized operations

#### Key Functions
```solidity
// User Functions
function buyTickets(uint256 n) external payable nonReentrant
function claim(uint256 roundId) external nonReentrant

// View Functions
function currentTicketWei() public view returns (uint256)
function currentRound() public view returns (uint256)

// Admin Functions
function setVRF(uint256 subId, uint32 gasLimit, uint16 confs) external onlyOwner
function setAutomationForwarder(address a) external onlyOwner

// Chainlink Integration
function checkUpkeep(bytes calldata) external view override
function performUpkeep(bytes calldata performData) external override
function rawFulfillRandomWords(uint256 requestId, uint256[] calldata rw) external override
```

### Frontend Architecture

#### Technology Stack
- **Framework**: Next.js 14 (App Router)
- **Language**: TypeScript
- **Styling**: Tailwind CSS
- **Blockchain**: ethers.js v6
- **Integration**: Farcaster SDK

#### Component Hierarchy
```
App Layout
├── Header (Logo, Round Info)
├── Feedback Messages
├── Main Content
│   ├── Pot Display
│   └── Tab Content
│       ├── Tickets Tab
│       │   ├── Buy Tickets Form
│       │   └── Claim Rewards
│       ├── Prizes Tab
│       │   └── Winners List
│       └── Profile Tab
│           └── User Statistics
└── Bottom Navigation
```

#### State Management
```typescript
// Main Application State
const [loading, setLoading] = useState<boolean>(true)
const [round, setRound] = useState<Round | null>(null)
const [ticketWei, setTicketWei] = useState<bigint | null>(null)
const [claimable, setClaimable] = useState<bigint>(0n)
const [feedback, setFeedback] = useState<Feedback | null>(null)

// UI State
const [activeTab, setActiveTab] = useState<'tickets' | 'prizes' | 'profile'>('tickets')
const [showLeaderboard, setShowLeaderboard] = useState<boolean>(false)
```

### Integration Layer

#### Farcaster SDK Integration
```typescript
// SDK Initialization
async function initializeSDK() {
    const isInFarcasterContext = detectFarcasterContext();
    if (!isInFarcasterContext) return;

    const sdk = await loadSDK();
    await sdk.actions.ready();
}

// Wallet Integration
async function getMiniAppSigner() {
    const sdk = await loadSDK();
    const provider = await sdk.wallet.getEthereumProvider();
    return new ethers.BrowserProvider(provider).getSigner();
}

// Social Features
async function shareResult(message: string) {
    const sdk = await loadSDK();
    await sdk.actions.composeCast({ text: message });
}
```

#### Contract Interaction
```typescript
// Contract Factory
function getContract(signerOrProvider: ethers.Signer | ethers.Provider) {
    const address = process.env.NEXT_PUBLIC_CONTRACT_ADDRESS;
    return new ethers.Contract(address, abi, signerOrProvider);
}

// Transaction Handling
async function buyTickets(quantity: number) {
    const signer = await getMiniAppSigner();
    const contract = getContract(signer);

    // Get fresh price
    const ticketPrice = await contract.currentTicketWei();
    const value = ticketPrice * BigInt(quantity);

    // Execute transaction
    const tx = await contract.buyTickets(quantity, { value });
    return await tx.wait();
}
```

## 🎯 Game Mechanics Implementation

### Round System
```solidity
struct Round {
    uint256 id;        // Unique identifier
    uint256 startTs;   // Start timestamp
    uint256 endTs;     // End timestamp (startTs + 2 hours)
    uint256 pot;       // Accumulated ETH
    bool vrfRequested; // Random number requested
    bool finalized;    // Prize distribution complete
}
```

### Ticket Purchase Flow
1. **Price Calculation**: Fetch ETH/USD price from Chainlink
2. **Payment Validation**: Ensure sufficient ETH sent
3. **Ticket Registration**: Add to tickets array and participant mapping
4. **Event Emission**: Emit `TicketBought` event

### Winner Selection Algorithm
```solidity
function _topNBySqrtTickets(uint256 roundId, uint256 N)
    internal view returns (address[] memory) {
    // 1. Get all participants
    // 2. Calculate √tickets for each participant
    // 3. Sort by score (descending)
    // 4. Return top N addresses
}

function _pickTopWinnersEmit(uint256 roundId, uint256 seed, uint256 prizePool)
    internal returns (uint256 paidTotal) {
    // 1. Get top 5 participants by √tickets
    // 2. Use weighted random selection
    // 3. Distribute prizes according to position
    // 4. Emit events for each winner
}
```

### Prize Distribution
- **Gross Pot**: Total ETH collected from ticket sales
- **Developer Fee**: 1% to fee address
- **Net Pot**: 99% for distribution
- **Jackpot Pool**: 50% of net → Top 5 winners
- **Refund Pool**: 50% of net → 85% random refunds

## 🔗 Chainlink Integration Details

### Price Feeds
- **Feed**: ETH/USD on Base
- **Update Frequency**: ~30 seconds
- **Decimals**: 8
- **Staleness Check**: Implemented in frontend

### VRF v2.5
- **Subscription Model**: LINK token payments
- **Request Limit**: 4 random words per request
- **Confirmation Blocks**: 3 (configurable)
- **Gas Limit**: 300,000 (configurable)

### Automation
- **Trigger Type**: Custom Logic
- **Check Frequency**: Every block
- **Execution Condition**: Round ended + not finalized + has participants
- **Gas Limit**: 2,500,000

## 🚀 Performance Optimizations

### Smart Contract
- **Storage Optimization**: Packed structs where possible
- **Gas Optimization**: Minimal external calls
- **Batch Operations**: Multiple tickets in single transaction
- **Event Indexing**: Proper event parameter indexing

### Frontend
- **Code Splitting**: Dynamic imports for large components
- **Lazy Loading**: Images and non-critical components
- **Caching**: Contract data and price feeds
- **Error Boundaries**: Graceful error handling

### Network
- **RPC Optimization**: Multiple provider fallbacks
- **Transaction Batching**: Combined read operations
- **Cache Strategy**: Local storage for frequent data
- **Retry Logic**: Automatic retry for failed requests

## 🔒 Security Architecture

### Contract Security
- **Access Control**: Owner-only admin functions
- **Reentrancy Protection**: ReentrancyGuard on all payable functions
- **Integer Overflow**: Solidity 0.8+ built-in protection
- **External Call Safety**: Proper error handling for Chainlink calls

### Frontend Security
- **Input Validation**: Client and contract-side validation
- **XSS Prevention**: Proper data sanitization
- **CORS Configuration**: Restrictive cross-origin policies
- **Environment Variables**: Sensitive data protection

### Operational Security
- **Private Key Management**: Hardware wallet recommended
- **Multi-signature**: For admin functions (future enhancement)
- **Monitoring**: Real-time error and anomaly detection
- **Incident Response**: Documented procedures

## 📊 Monitoring & Analytics

### Contract Events
```solidity
event RoundStarted(uint256 indexed id, uint256 endTs);
event TicketBought(uint256 indexed id, address indexed buyer, uint256 n, uint256 paidWei, uint256 ticketWei);
event TopWinnerPicked(uint256 indexed id, uint256 index, address winner, uint256 amount);
event WinnersSummary(uint256 indexed id, uint256 jackpotPaid, uint256 refundsCount, uint256 totalPaid);
event Claimed(uint256 indexed id, address indexed user, uint256 amount);
```

### Key Metrics
- Total Volume (ETH)
- Active Players
- Round Completion Rate
- Average Tickets per Player
- Prize Distribution Efficiency
- Gas Usage Statistics

### Health Checks
- Contract Connectivity
- Price Feed Validity
- VRF Subscription Balance
- Automation Upkeep Status
- Frontend Performance

## 🔮 Future Architecture Considerations

### Scalability
- Layer 2 integration options
- Cross-chain deployment strategies
- Database layer for analytics
- API rate limiting

### Feature Expansions
- Multi-currency support architecture
- NFT integration possibilities
- Social features enhancement
- Advanced analytics dashboard

### Technical Debt
- Contract upgrade patterns
- Frontend refactoring opportunities
- Testing infrastructure improvements
- Documentation automation