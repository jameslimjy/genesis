# Genesis - Tokenized Fund Management Platform

A proof-of-concept DLT-based fund management platform that enables cross-fund netting to reduce transaction costs.

## Overview

Genesis reimagines traditional fund infrastructure by:
- **Tokenizing** underlying assets (stocks)
- **Sharing** a central asset pool across multiple funds
- **Netting** buy/sell orders internally before executing external trades
- **Enabling** instant internal settlement

### Key Benefits
- Reduced broker fees and transaction costs
- Lower minimum AUM for bespoke portfolios
- Instant internal settlement between funds
- Transparent, auditable operations

## Project Structure

```
genesis/
├── contracts/              # Solidity smart contracts
│   ├── tokens/
│   │   ├── Stablecoin.sol          # Mock USDC (6 decimals)
│   │   ├── TokenizedStock.sol      # ERC20 for stocks
│   │   └── FundToken.sol           # ERC20 for fund shares
│   └── core/
│       ├── NAVOracle.sol           # Price feed
│       ├── AssetPool.sol           # Central pool
│       ├── Fund.sol                # Fund logic
│       └── RebalanceEngine.sol     # Cross-fund netting
├── scripts/
│   └── deploy.js           # Deployment script
├── frontend/               # React application
│   └── src/
│       ├── context/        # App state management
│       └── components/     # UI components
└── PROJECT_SPECIFICATION.md  # Detailed specification
```

## Smart Contracts

### Deployed Contracts
1. **Stablecoin** - Mock USDC for subscriptions/redemptions
2. **NAVOracle** - Provides stock prices for NAV calculations
3. **AssetPool** - Central pool tracking fund allocations
4. **RebalanceEngine** - Handles cross-fund netting
5. **TokenizedStock** x10 - TSLA, AAPL, MSFT, GOOGL, AMZN, NVDA, META, JPM, V, JNJ
6. **Fund** x3 - Tech Growth, Balanced, Blue Chip
7. **FundToken** x3 - Investor shares for each fund

### Fund Strategies

**Fund A - Tech Growth**
- 20% TSLA, 20% NVDA, 15% AAPL, 15% MSFT, 15% GOOGL, 15% AMZN

**Fund B - Balanced**
- Diversified: 40% Tech, 30% Finance, 30% Other sectors

**Fund C - Blue Chip**
- Conservative: 60% Finance (JPM, V), 25% Tech, 15% Healthcare

## Setup & Installation

### Prerequisites
- Node.js (v18+ recommended, though v23 works with warnings)
- npm or yarn

### Quick Start (One Command)

```bash
npm install  # First time only
npm start    # Starts everything
```

This single command will:
1. Start Hardhat local blockchain
2. Deploy all smart contracts
3. Launch the frontend application

The frontend will be available at `http://localhost:5173` (or next available port).

Press **Ctrl+C** to stop all services.

For more details, see `QUICKSTART.md`.

### Manual Setup (Alternative)

If you prefer to run each step separately:

1. **Install dependencies:**
```bash
npm install
```

2. **Compile contracts:**
```bash
npx hardhat compile
```

3. **Start local Hardhat node:**
```bash
npx hardhat node
```

4. **Deploy contracts (in another terminal):**
```bash
npx hardhat run scripts/deploy.js --network localhost
```

5. **Start frontend (in another terminal):**
```bash
cd frontend
npm install
npm run dev
```

The frontend will be available at `http://localhost:5173`

## Usage

### Demo Accounts

The platform includes pre-configured demo accounts:

| Account | Address | Role |
|---------|---------|------|
| Deployer | 0xf39F...2266 | Admin |
| Fund Manager A | 0x7099...79C8 | Fund Manager (Fund A) |
| Fund Manager B | 0x3C44...293BC | Fund Manager (Fund B) |
| Fund Manager C | 0x90F7...3b906 | Fund Manager (Fund C) |
| Investor 1 | 0x15d3...6A65 | Investor |
| Investor 2 | 0x9965...A4dc | Investor |
| Investor 3 | 0x976E...0aa9 | Investor |

### User Journeys

#### Investor
1. Select "Investor" account from header dropdown
2. View portfolio and fund overview
3. Subscribe to a fund with USDC
4. Redeem shares back to USDC
5. View transaction history

#### Fund Manager
1. Select a Fund Manager account
2. View current vs target allocations
3. Update target weights for your fund
4. Trigger cross-fund rebalance
5. View rebalance report showing internal transfers vs external trades

#### Admin
1. Select "Deployer" (Admin) account
2. View system-wide metrics
3. Update stock prices in oracle
4. Process corporate actions (dividends, splits)

## Key Features Demonstrated

### Cross-Fund Netting
When Fund A needs to sell 100 shares and Fund B needs to buy 40 shares:
- **Traditional:** 2 external trades (sell 100, buy 40)
- **Genesis:** 1 internal transfer + 1 external trade (sell 60)

### Benefits
- Reduced external trades = lower fees
- Instant internal settlement
- Transparent netting reports

## Technical Architecture

### Smart Contract Flow

```
Investor
    ↓ subscribe(USDC)
Fund Contract
    ↓ mint FundTokens
    ↓ update allocation
AssetPool
    ↓ tracks holdings per fund

Rebalance:
RebalanceEngine
    ↓ collects needs from all funds
    ↓ matches buyers/sellers internally
    ↓ executes internalTransfer()
AssetPool
    ↓ updates fund holdings
    ↓ queues net external trades
```

### Frontend Architecture

```
AppProvider (Context)
    ├── ethers.js provider
    ├── Contract instances
    └── Demo account management
        │
        ├── InvestorView
        ├── FundManagerView
        └── AdminView
```

## Development Notes

### Compilation
- Solidity 0.8.24
- Optimizer enabled with via-IR for complex contracts
- OpenZeppelin 5.0 for secure token implementations

### Known Limitations (PoC)
- Mock prices (hardcoded, updated by admin)
- Simplified NAV calculation
- No actual external trade execution
- Demo accounts use Hardhat's default accounts
- No wallet connection (MetaMask) - uses pre-configured signers

## Future Enhancements

For production deployment:
1. Integrate real oracle services (Chainlink, etc.)
2. Implement queued redemptions with liquidity management
3. Add comprehensive access controls and governance
4. Implement swing pricing for large redemptions
5. Add detailed audit trails and compliance reporting
6. Integrate with actual tokenized security providers
7. Deploy to permissioned blockchain (Hyperledger Besu, etc.)

## License

MIT

## Contact

For questions or feedback, please refer to PROJECT_SPECIFICATION.md for detailed design decisions and trade-offs.
