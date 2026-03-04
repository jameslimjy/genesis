# Genesis - Project Context for AI Agents

**Last Updated:** February 27, 2026  
**Status:** Proof-of-Concept — Demo Scripted

---

## What is Genesis?

Genesis is a DLT-based fund management platform that enables **cross-fund netting** to reduce transaction costs in asset management firms. It reimagines traditional fund infrastructure where multiple funds operate in silos, causing unnecessary external trades when they have offsetting needs.

---

## The Core Problem

**Traditional Asset Management:**
```
Fund A needs to SELL 50 TSLA
Fund B needs to BUY 50 TSLA
↓
Result: 2 separate market transactions
Cost: Broker fees × 2 + market impact × 2
```

**All existing fund holders bear these costs.**

---

## The Genesis Solution

**With Shared Pool + Netting:**
```
Fund A needs to SELL 50 TSLA  
Fund B needs to BUY 50 TSLA
↓
Internal transfer: 50 TSLA from Fund A → Fund B
Result: 0 external transactions
Cost: Only gas fees (negligible)
```

**Key Innovation:** Funds share a central asset pool. Internal transfers between funds are just accounting updates on-chain.

---

## Key Concepts

### 1. Shared Asset Pool
All funds draw from a single pool of tokenized assets. Each fund has an **allocation claim** (not direct ownership).

```
Asset Pool:
├── 1,000 TSLA (physical holding)

Fund Claims:
├── Fund A claims: 400 TSLA
├── Fund B claims: 350 TSLA  
└── Fund C claims: 250 TSLA
    ─────────────────────────
    Total: 1,000 TSLA ✓
```

### 2. Allocation Claims
When a fund "owns" stock, it means:
- The pool tracks: `fundHoldings[FundA][TSLA] = 400`
- Fund A has a **claim** on 400 TSLA from the pool
- Not direct custody - it's a recorded entitlement

### 3. Subscription Flow
```
1. Investor deposits $10K USDC → Fund A
2. Fund A calculates shares to mint (based on NAV)
3. Fund A increases its allocation claims in the pool
   (e.g., claim +4 AAPL, +1 MSFT, etc.)
4. Pool may now have mismatch (claims > physical holdings)
5. Mismatch resolved at next rebalance
```

### 4. Redemption Flow
```
1. Investor burns fund shares
2. Fund A decreases its allocation claims in the pool
   (e.g., release -6 AAPL, -1.5 MSFT, etc.)
3. Fund A withdraws cash from pool → pays investor
4. Pool may now have excess (holdings > claims)
5. Excess resolved at next rebalance
```

### 5. Cross-Fund Netting (The Magic)
```
At end of day rebalance:

Step 1: Aggregate all fund needs
  Fund A: needs +4 AAPL (from subscription)
  Fund C: releasing -6 AAPL (from redemption)

Step 2: Match internally
  Transfer 4 AAPL from Fund C → Fund A (internal)
  
Step 3: Trade residual externally  
  Sell 2 AAPL on market (external)

Result: 1 external trade instead of 2
Savings: 50% reduction in external trades
```

---

## Legal Structure

**Singapore VCC (Variable Capital Company):**
- Single legal entity (umbrella)
- Multiple sub-funds (Fund A, B, C)
- Sub-funds share the asset pool legally
- Internal transfers = accounting movements, not legal transactions

---

## Architecture

### Smart Contracts

| Contract | Purpose | Key Functions |
|----------|---------|---------------|
| **Stablecoin.sol** | Mock USDC (6 decimals) | `mint()` |
| **TokenizedStock.sol** | ERC20 for stocks (18 decimals) | `mint()`, `burn()` |
| **FundToken.sol** | Investor shares per fund | `mint()`, `burn()` (only by Fund) |
| **NAVOracle.sol** | Price feed | `updatePrices()`, `getPrice()` |
| **AssetPool.sol** | Central pool — controlled by digital custodian | `increaseAllocation()`, `decreaseAllocation()`, `internalTransfer()`, `freeze()`, `audit()` |
| **Fund.sol** | Fund logic | `subscribe()`, `redeem()`, `updateTargetWeights()`, `getNavPerShare()`, `calculateRebalanceNeeds()` |
| **RebalanceEngine.sol** | Cross-fund netting engine | `triggerRebalance()`, `executeInternalNetting()`, `queueExternalTrades()` |

**Custodian Role on AssetPool.sol:**
- A designated `custodian` address (representing a regulated digital asset custodian) holds admin/owner privileges on AssetPool.
- The custodian can freeze/unfreeze pool operations, audit holdings, and approve large transfer thresholds.
- Funds interact with the pool normally, but all changes pass through custodian-controlled access gates.
- This satisfies regulatory requirements: assets are held by a regulated third-party custodian, not the fund manager.
- Think of AssetPool as **"a smart contract wallet under custodian control"** — the custodian is the registered owner, the funds are authorised users.

### Data Flow

```
── DURING TRADING HOURS ──────────────────────────────────────
Investor
    ↓ subscribe(USDC) or redeem(shares)
Fund.sol
    ↓ queues order → pendingSubscriptions[] or pendingRedemptions[]
    (orders accumulate all day; no tokens minted/burned yet)

── AT DEALING CUTOFF (EOD) ───────────────────────────────────
Step 1: Order Queue Freeze
    Fund.sol stops accepting new orders

Step 2: EOD Price Update
    NAVOracle.sol
        ↓ admin calls updatePrices() with new market prices

Step 3: NAV Calculation
    Fund.sol
        ↓ getNavPerShare()
           = Σ(holdings[stock] × price[stock]) + cashBalance
           / totalSupply
           = price per fund token

Step 4: Mint & Burn
    Fund.sol
        ↓ For each subscription: mint tokens = usdcAmount / navPerShare
        ↓ For each redemption: burn tokens, release proportional holdings
        → net new tokens = currentSupply + minted - burned

Step 5: Net Needs Calculation
    Fund.sol (each fund independently)
        ↓ calculateRebalanceNeeds()
           target = fundNAV × targetWeight[stock] / price[stock]
           delta = target - currentHoldings[stock]
           delta > 0 → fund needs to BUY
           delta < 0 → fund needs to SELL
    RebalanceEngine.sol
        ↓ aggregates all fund deltas into firm-wide net per stock

Step 6: Internal Netting
    RebalanceEngine.sol
        ↓ match BUY funds vs SELL funds for the same stock
        ↓ executeInternalNetting()
    AssetPool.sol (Custodian-controlled)
        ↓ internalTransfer(fromFund, toFund, stock, amount)
        ↓ updates fundHoldings[] — instant, no fees

Step 7: External Trades (Residual)
    RebalanceEngine.sol
        ↓ queueExternalTrades() — sends residual net to AP/Broker
        ↓ External buy/sell executed at market — T+1 settlement
```

---

## Current Setup

### 5 Tokenized Stocks
AAPL ($100), MSFT ($200), GOOGL ($150), TSLA ($250), NVDA ($500)

### 3 Funds

**Fund A - Tech Balanced**
- **Weights:** AAPL 40%, MSFT 20%, GOOGL 20%, TSLA 20%, NVDA 0%
- **Starting Holdings:** 40 AAPL, 10 MSFT, 13.33 GOOGL, 8 TSLA, 0 NVDA
- **Starting NAV:** $10,000
- **NAV per Share:** $100.00

**Fund B - Tech Growth**
- **Weights:** AAPL 20%, MSFT 20%, GOOGL 20%, TSLA 20%, NVDA 20%
- **Starting Holdings:** 20 AAPL, 10 MSFT, 13.33 GOOGL, 8 TSLA, 4 NVDA
- **Starting NAV:** $10,000
- **NAV per Share:** $100.00

**Fund C - Conservative**
- **Weights:** AAPL 60%, MSFT 30%, GOOGL 10%, TSLA 0%, NVDA 0%
- **Starting Holdings:** 60 AAPL, 15 MSFT, 6.67 GOOGL, 0 TSLA, 0 NVDA
- **Starting NAV:** $10,000
- **NAV per Share:** $100.00

### Demo Accounts
- **Deployer** (0xf39F...): Admin
- **Fund Managers** (0x7099..., 0x3C44..., 0x90F7...): Manage funds A, B, C
- **Investors** (0x15d3..., 0x9965..., 0x976E...): Subscribe/redeem

---

## Key Variables & Calculations

### NAV per Share Calculation
```solidity
totalNav = Σ(holdings[stock] × price[stock]) + cashBalance
navPerShare = totalNav / totalSupply
```

### Subscription
```solidity
sharesToMint = (usdcAmount / navPerShare) × (1e12)  // Convert 6 dec → 18 dec
allocationsNeeded = (usdcAmount × targetWeight[stock]) / price[stock]
```

### Redemption
```solidity
usdcOwed = (sharesToBurn × navPerShare) / (1e12)  // Convert 18 dec → 6 dec
allocationsReleased = currentHoldings × (sharesBurned / totalSupply)
```

### Rebalance Needs
```solidity
For each fund and each stock:
  targetValue = fundNav × targetWeight[stock]
  currentValue = holdings[stock] × price[stock]
  delta = (targetValue - currentValue) / price[stock]
  
  if delta > 0: fund needs to BUY
  if delta < 0: fund needs to SELL
```

---

## Important Assumptions

1. **Jurisdiction:** Singapore VCC structure (single entity, multiple sub-funds)
2. **Settlement:** Internal = instant, External = T+1 (simulated)
3. **Pricing:** Oracle-based (hardcoded by admin for PoC)
4. **Cash Buffer:** 5% minimum required for redemptions
5. **Network:** Private EVM chain (Hardhat local for dev)
6. **Decimal Precision:**
   - Stablecoin (USDC): 6 decimals
   - Stocks: 18 decimals
   - Fund tokens: 18 decimals
   - Prices: 18 decimals (USD)

---

## Tech Stack

### Blockchain
- **Hardhat** 2.22.0 - Local Ethereum environment
- **Solidity** 0.8.24 - Smart contract language
- **OpenZeppelin** 5.0 - Secure token implementations
- **ethers.js** v6 - Web3 interaction library

### Frontend
- **React** 18 + Vite - UI framework
- **Tailwind CSS** - Styling
- **React Context** - State management
- No wallet connection - uses pre-configured demo accounts

---

## File Structure

```
genesis/
├── contracts/
│   ├── tokens/
│   │   ├── Stablecoin.sol          # Mock USDC
│   │   ├── TokenizedStock.sol      # Individual stock tokens
│   │   └── FundToken.sol           # Fund share tokens
│   └── core/
│       ├── NAVOracle.sol           # Price feed
│       ├── AssetPool.sol           # Central pool (THE KEY CONTRACT)
│       ├── Fund.sol                # Fund logic
│       └── RebalanceEngine.sol     # Cross-fund netting
├── scripts/
│   └── deploy.js                   # Deployment script
├── frontend/
│   └── src/
│       ├── context/AppContext.jsx  # Global state
│       ├── components/
│       │   ├── Header.jsx          # Account switcher
│       │   ├── MarketOverview.jsx  # Stock prices
│       │   ├── FundCards.jsx       # Fund summaries
│       │   ├── InvestorView.jsx    # Subscribe/Redeem
│       │   ├── FundManagerView.jsx # Weights/Rebalance
│       │   └── AdminView.jsx       # Prices/Corporate Actions
│       └── App.jsx                 # Main app
├── PROJECT_SPECIFICATION.md        # Detailed design doc (790 lines)
├── README.md                       # Setup instructions
└── CONTEXT.md                      # This file
```

---

## How to Run

```bash
# Terminal 1: Start Hardhat node
npx hardhat node

# Terminal 2: Deploy contracts
npx hardhat run scripts/deploy.js --network localhost

# Terminal 3: Start frontend
cd frontend && npm run dev

# Open browser: http://localhost:5173
```

---

## Common Tasks for AI Agents

### Add a New Stock
1. Update `deploy.js` STOCKS array
2. Deploy new TokenizedStock contract
3. Register in AssetPool
4. Update NAVOracle with price
5. Add to fund target weights

### Add a New Fund
1. Define target weights in `deploy.js` FUNDS array
2. Deploy FundToken
3. Deploy Fund contract
4. Register in AssetPool

### Modify Frontend
- Components are in `frontend/src/components/`
- Mock data is in each component
- To connect to real contracts: Update `AppContext.jsx` to load ABIs and create contract instances

### Fix Smart Contract Logic
- All contracts in `contracts/`
- Recompile: `npx hardhat compile`
- Redeploy: `npx hardhat run scripts/deploy.js --network localhost`

---

## Key Design Patterns

### Access Control
```solidity
// Fund.sol - only fund can call FundToken
modifier onlyFund() { require(msg.sender == fund); _; }

// AssetPool.sol - only fund itself or rebalance engine can modify
require(msg.sender == fund || msg.sender == rebalanceEngine);

// NAVOracle.sol - only admin can update prices
modifier onlyOwner() { ... }
```

### Decimal Conversions
```solidity
// USDC (6 decimals) → USD (18 decimals)
usd18 = usdc6 × 1e12

// USD (18 decimals) → USDC (6 decimals)
usdc6 = usd18 / 1e12

// Shares (18 decimals) × Price (18 decimals) = Value (18 decimals)
value = (shares × price) / 1e18
```

### Basis Points
```solidity
// Weights stored as basis points (10000 = 100%)
uint256 constant TOTAL_WEIGHT_BPS = 10000;
uint256 targetWeight = 2000; // 20%

// Calculate dollar amount
uint256 dollarAmount = (totalNav × targetWeight) / TOTAL_WEIGHT_BPS;
```

---

## Known Limitations (PoC)

- ✗ Mock prices (hardcoded oracle, not a live feed)
- ✗ No real external trade execution (simulated — external trades are queued but not routed to a live broker)
- ✗ No queued redemptions on-chain (if fund has insufficient cash at cutoff, this needs handling)
- ✗ No comprehensive test suite
- ✗ No wallet connection (uses pre-configured demo accounts)
- ✗ Custodian role is simulated (the admin/deployer plays the custodian in the demo — no real regulated custodian integration)
- ✗ Order queue is frontend-only in the demo (orders are accumulated in UI state, not yet persisted on-chain during trading hours)

---

## References

- **Detailed Design:** See `PROJECT_SPECIFICATION.md` for complete flows, sequence diagrams, and design decisions
- **Setup Guide:** See `README.md` for installation and usage instructions
- **Working Example:** See example at end of this file for step-by-step subscription/redemption/netting flow

---

## Quick Reference: Example Numbers

Use these consistent numbers for demos/testing:

**5 Stocks with Prices:**
- AAPL: $100
- MSFT: $200
- GOOGL: $150
- TSLA: $250
- NVDA: $500

**Fund A - Tech Balanced:**
- **Weights:** AAPL 40%, MSFT 20%, GOOGL 20%, TSLA 20%, NVDA 0%
- **Starting Holdings:** 40 AAPL, 10 MSFT, 13.33 GOOGL, 8 TSLA, 0 NVDA
- **Starting NAV:** $10,000
- **Starting Shares:** 100
- **NAV per Share:** $100.00

**Fund B - Tech Growth:**
- **Weights:** AAPL 20%, MSFT 20%, GOOGL 20%, TSLA 20%, NVDA 20%
- **Starting Holdings:** 20 AAPL, 10 MSFT, 13.33 GOOGL, 8 TSLA, 4 NVDA
- **Starting NAV:** $10,000
- **Starting Shares:** 100
- **NAV per Share:** $100.00

**Fund C - Conservative:**
- **Weights:** AAPL 60%, MSFT 30%, GOOGL 10%, TSLA 0%, NVDA 0%
- **Starting Holdings:** 60 AAPL, 15 MSFT, 6.67 GOOGL, 0 TSLA, 0 NVDA
- **Starting NAV:** $10,000
- **Starting Shares:** 100
- **NAV per Share:** $100.00

**Asset Pool Starting State:**
- AAPL: 120 shares (40 + 20 + 60)
- MSFT: 35 shares (10 + 10 + 15)
- GOOGL: 33.33 shares (13.33 + 13.33 + 6.67)
- TSLA: 16 shares (8 + 8 + 0)
- NVDA: 4 shares (0 + 4 + 0)
- Cash: $0

**Hardcoded Demo — 3-Day Scenario:**
See the full section "Demo Simulation: Hardcoded 3-Day Scenario" below for the complete scripted scenario.

---

## Demo Simulation: Hardcoded 3-Day Scenario

The demo runs a scripted 3-day simulation. Each day has a trading window where orders queue up, then a dealing cutoff at EOD where the full calculation flow runs. The scenario is designed to clearly demonstrate both **internal netting** (transfers between funds) and **external netting** (residual trades sent to AP/Broker).

### Prices

| | Start-of-Day 1 | EOD Day 1 | EOD Day 2 | EOD Day 3 |
|---|---|---|---|---|
| AAPL | $100 | $120 | $115 | $125 |
| MSFT | $200 | $200 | $210 | $205 |
| GOOGL | $150 | $155 | $160 | $158 |
| TSLA | $250 | $310 | $295 | $320 |
| NVDA | $500 | $510 | $525 | $520 |

Prices only change at EOD (oracle update). They stay fixed throughout trading hours.

---

### Day 1 — Foundation: Basic Sub + Red, Partial Internal Netting

**Orders received during trading hours:**
- Investor 1: Subscribe **$10,000 USDC** → Fund A
- Investor 3: Redeem **20 tokens** → Fund C

**What this demonstrates:**
- Fund A receives USDC and needs to acquire underlying stocks (AAPL, MSFT, GOOGL, TSLA).
- Fund C has a redemption and releases stocks proportionally (AAPL, MSFT, GOOGL — Fund C holds no TSLA).
- **Internal netting**: Fund C's released AAPL partially offsets Fund A's AAPL need. This is a direct fund-to-fund transfer inside the asset pool — no external trade needed for that portion.
- **External trades**: The residual AAPL gap plus the full MSFT, GOOGL, and TSLA needs are traded externally via AP/Broker.

**EOD Calculation Walkthrough (Day 1):**

```
Step 3: NAV at EOD prices (AAPL $120, MSFT $200, GOOGL $155, TSLA $310, NVDA $510)

  Fund A NAV = (40 × $120) + (10 × $200) + (13.33 × $155) + (8 × $310)
             = $4,800 + $2,000 + $2,066 + $2,480 = $11,346
  Fund A token price = $11,346 / 100 tokens = $113.46

  Fund C NAV = (60 × $120) + (15 × $200) + (6.67 × $155)
             = $7,200 + $3,000 + $1,034 = $11,234
  Fund C token price = $11,234 / 100 tokens = $112.34

Step 4: Mint & Burn

  Investor 1 subscribes $10,000 to Fund A:
    tokensToMint = $10,000 / $113.46 = 88.13 tokens
    Fund A total supply: 100 + 88.13 = 188.13 tokens

  Investor 3 redeems 20 tokens from Fund C:
    usdcOwed = 20 × $112.34 = $2,246.80
    Holdings released (20% of Fund C):
      ─ 12.00 AAPL released
      ─  3.00 MSFT released
      ─  1.33 GOOGL released
    Fund C total supply: 100 − 20 = 80 tokens

Step 5: Net Needs

  Fund A new NAV = $11,346 + $10,000 = $21,346
  Target holdings → current holdings = delta:
    AAPL: ($21,346 × 40%) / $120 = 71.15 → need +31.15 vs current 40
    MSFT: ($21,346 × 20%) / $200 = 21.35 → need +11.35 vs current 10
    GOOGL:($21,346 × 20%) / $155 = 27.54 → need +14.21 vs current 13.33
    TSLA: ($21,346 × 20%) / $310 = 13.77 → need  +5.77 vs current 8

  Fund C new NAV = $11,234 − $2,247 = $8,987
  Current holdings after burn: 48 AAPL, 12 MSFT, 5.34 GOOGL
  Target holdings:
    AAPL: ($8,987 × 60%) / $120 = 44.94 → need −3.06 vs current 48  (SELL)
    MSFT: ($8,987 × 30%) / $200 = 13.48 → need +1.48 vs current 12   (BUY)
    GOOGL:($8,987 × 10%) / $155 =  5.80 → need +0.46 vs current 5.34 (BUY)

Step 6: Internal Netting
  Fund A needs +31.15 AAPL | Fund C has −3.06 AAPL surplus
  → INTERNAL TRANSFER: 3.06 AAPL from Fund C → Fund A
  → Fund A residual AAPL need: 31.15 − 3.06 = 28.09 AAPL

Step 7: External Trades (sent to AP/Broker)
  BUY  28.09 AAPL  @ $120 = ~$3,371
  BUY  12.83 MSFT  @ $200 = ~$2,566  (Fund A need + Fund C need combined)
  BUY  14.67 GOOGL @ $155 = ~$2,274  (Fund A need + Fund C need combined)
  BUY   5.77 TSLA  @ $310 = ~$1,789

Result:
  Traditional approach: 4 fund-level trades × 2 funds = 8 external trades
  With Genesis:         1 internal transfer + 4 external trades = 5 transactions
  Saving: 37.5% reduction in external trades
```

---

### Day 2 — Heavier Activity: Larger Internal Netting

**Orders received during trading hours:**
- Investor 2: Subscribe **$5,000 USDC** → Fund B
- Investor 1: Redeem **15 tokens** → Fund A  *(Investor 1 partially exits the position they opened on Day 1)*
- Investor 3: Subscribe **$3,000 USDC** → Fund C

**What this demonstrates:**
- Fund A is now a **seller** of stocks (redemption releases AAPL, MSFT, GOOGL, TSLA).
- Fund B and Fund C are **buyers** of stocks.
- **Internal netting**: Fund A's released AAPL, MSFT, GOOGL, and TSLA are matched against Fund B's and Fund C's needs. Because Fund B holds TSLA and NVDA (unlike Fund C), the cross-fund offset is larger and more varied.
- **External trades**: Only NVDA and the residual gaps that no fund is releasing need to go to market. Significantly fewer external trades than Day 1.

**Key outcome to highlight:**
```
Internal transfers (Day 2):
  Fund A → Fund B: TSLA (Fund A releasing, Fund B needs it)
  Fund A → Fund C: AAPL (Fund A releasing, Fund C needs it — Fund C's biggest weight)
  Fund A → Fund B: MSFT, GOOGL (partial offsets)

External trades (Day 2):
  BUY NVDA  (no fund holds NVDA to release — only Fund B needs it)
  Small residual BUY/SELL for AAPL, MSFT after netting

Result: ~60% reduction in external trades vs traditional approach
```

---

### Day 3 — Full Complexity: Multi-Way Netting Across All 3 Funds

**Orders received during trading hours:**
- Investor 3: Subscribe **$8,000 USDC** → Fund A
- Investor 2: Subscribe **$6,000 USDC** → Fund C
- Investor 1: Redeem **25 tokens** → Fund B

**What this demonstrates:**
- All three funds have activity simultaneously.
- Fund B is a seller; Fund A and Fund C are buyers.
- **Multi-way internal netting**: The RebalanceEngine aggregates firm-wide needs. Fund B's releases are split between satisfying Fund A and Fund C's overlapping needs. The engine computes the minimum number of external trades needed at the firm level — not at the individual fund level.
- **External trades**: Only the net firm-level excess/deficit that cannot be internally matched goes to market. This is the clearest showcase of the Genesis value proposition.

**Key outcome to highlight:**
```
Three-way netting matrix (illustrative):
  Stock   | Fund A need | Fund B need | Fund C need | Net external
  --------|-------------|-------------|-------------|-------------
  AAPL    |   +30.00    |   −15.00    |   +25.00    |   BUY  40.00
  MSFT    |   +12.00    |   −8.00     |    0.00     |   BUY   4.00
  GOOGL   |   +10.00    |   −5.00     |   +8.00     |   BUY  13.00
  TSLA    |   +8.00     |   −10.00    |    0.00     |   SELL  2.00
  NVDA    |    0.00     |   −3.00     |    0.00     |   SELL  3.00

Internal transfers (no external trade needed for these):
  Fund B → Fund A: 15 AAPL (partial offset within AAPL need)
  Fund B → Fund A:  8 MSFT (fully absorbed internally)
  Fund B → Fund C: 12 GOOGL (partial offset within GOOGL need)

Result: All 3 funds × 5 stocks = up to 15 fund-level trades
  Traditional:  15 external trades
  With Genesis:  5 external trades + 3 internal transfers
  Saving: 67% reduction in external trades
```

---

### Demo Scenario Progression Summary

| Day | Theme | Internal Netting | External Trades | Savings |
|-----|-------|-----------------|-----------------|---------|
| 1 | Partial offset — one stock netted | 1 internal transfer | 4 external trades | ~37% |
| 2 | Moderate — multiple stocks netted across 2 funds | 4 internal transfers | 2 external trades | ~60% |
| 3 | Full complexity — 3-way netting | 3 internal transfers | 5 external trades | ~67% |

The progression across days shows increasing netting efficiency and builds the audience's intuition for why the shared pool architecture matters.

---

## Dealing Cutoff: Step-by-Step Wizard (UI)

At the end of each simulated day, the UI runs a step-by-step wizard that walks through the full calculation flow. Each step has a **"Next Step →"** button. The user sees the intermediate numbers at every stage.

### Step 1: Order Queue Freeze
- Display all pending orders: investor name, order type (sub/red), amount, fund.
- Show a visual "gate closing" — the dealing cutoff time has passed, no new orders accepted.
- This is where the queue is locked for processing.

### Step 2: EOD Price Update
- Oracle publishes new end-of-day prices for all 5 stocks.
- Show the price change for each stock (old → new, with % change and direction arrow).
- This price update is what allows us to calculate today's NAV.

### Step 3: NAV Calculation
- For each fund, compute NAV at new prices:
  ```
  NAV = Σ (holdings[stock] × price[stock]) + cashBalance
  ```
- Show each stock's contribution to the fund's total value.
- Derive the price per token:
  ```
  tokenPrice = NAV / totalSupply
  ```
- Display this per fund — this is the price at which subscriptions/redemptions settle.

### Step 4: Mint & Burn Tokens
- For each **subscription** order: compute tokens to mint.
  ```
  tokensToMint = subscriptionUSDC / tokenPrice
  ```
- For each **redemption** order: compute USDC owed and holdings to release.
  ```
  usdcOwed = tokensBurned × tokenPrice
  holdingsReleased[stock] = currentHoldings[stock] × (tokensBurned / totalSupply)
  ```
- Show net token supply change per fund: `currentSupply + minted − burned = newSupply`.
- This step makes the queued orders final — tokens are now minted or burned on-chain.

### Step 5: Net Needs Calculation
- For each fund, compute the gap between target holdings (at new NAV) and current holdings:
  ```
  targetHoldings[stock] = (fundNAV × targetWeight[stock]) / price[stock]
  delta[stock] = targetHoldings[stock] − currentHoldings[stock]
  ```
- A positive delta means the fund needs to **BUY** that stock.
- A negative delta means the fund needs to **SELL** that stock.
- Show a per-fund table of deltas, then aggregate to a **firm-wide net needs table**.

### Step 6: Internal Netting
- For each stock where one fund needs to BUY and another needs to SELL, compute the match:
  ```
  internalTransferAmount = min(buyerNeed, sellerSurplus)
  ```
- Execute the internal transfer in AssetPool: `internalTransfer(fromFund, toFund, stock, amount)`.
- Show which funds transferred what to whom, and how much this reduces external trade volume.
- Highlight the savings: "X shares of TSLA transferred internally — no external trade needed."

### Step 7: External Trades (Residual)
- After internal netting, any remaining net needs are sent to the AP/Broker as market orders.
- Show the final list of external trades (BUY or SELL, stock, quantity, estimated value).
- Show the **comparison**: trades required today vs what would have been needed without netting.
- This is the money shot — the audience sees the external trade count drop dramatically.

---

## Minimap: Stakeholder Network (Always Visible)

A compact **minimap panel** sits in the **bottom-right corner** of the screen at all times. It shows a real-time top-down view of all stakeholders and their connections. Whenever a stakeholder takes an action, the minimap animates to show the flow.

### Layout (Top-Down)

```
┌─────────────────────────────────────────┐
│  [Inv 1]    [Inv 2]    [Inv 3]          │  ← Investors (top row)
│      ↕          ↕          ↕            │
│  [Fund A]  [Fund B]  [Fund C]           │  ← Funds (middle row)
│       ↘        ↓        ↙              │
│     [Central Asset Pool / Custodian]    │  ← Pool (centre)
│           ↓           ↓                │
│    [Internal Transfer]  [AP / Broker]   │  ← Execution (bottom)
└─────────────────────────────────────────┘
```

### Stakeholder Nodes

| Node | Icon | Description |
|------|------|-------------|
| Investor 1, 2, 3 | Person icon | End investors placing sub/red orders |
| Fund A, B, C | Building/fund icon | Individual sub-fund vehicles |
| Central Asset Pool | Vault icon | Shared pool of tokenised stocks, custodian-controlled |
| Custodian | Lock/shield icon | Regulated digital custodian controlling the pool |
| Internal Transfer Engine | Arrows icon | Handles cross-fund netting movements |
| AP / Broker | Market icon | External authorised participant / market broker |

### Connection Edges

| Connection | Direction | Meaning |
|---|---|---|
| Investor ↔ Fund | Bi-directional | Subscription (USDC in) / Redemption (USDC out) |
| Fund ↔ Asset Pool | Bi-directional | Allocation claims increase/decrease |
| Asset Pool ↔ Internal Transfer | Bi-directional | Cross-fund netting movements |
| Asset Pool ↔ AP/Broker | Bi-directional | External buy/sell trades |

### Animations

**When a stakeholder performs an action:**
- A **pulse/glow ring** expands out from the active stakeholder's icon.
- The glow colour indicates action type: green for inflow (sub / buy), red for outflow (redemption / sell), blue for internal transfer.

**When a transfer occurs along a connection:**
- **Animated particles** travel along the edge from source to destination.
- The direction of particle movement shows direction of value flow.
- Particle colour matches action type (green/red/blue as above).

**At dealing cutoff (EOD wizard):**
- During each step of the wizard, the relevant nodes and edges light up.
- For example, during Step 6 (Internal Netting), the Asset Pool node glows and particles flow between the involved funds.

### Day / Night Mode

| State | Background | Meaning |
|-------|-----------|---------|
| **Trading hours active** | Bright/light background | Market is open; orders are being accepted |
| **After dealing cutoff** | Dim/dark background | Market is closed; EOD processing is underway |

The transition from bright → dark happens at the moment the dealing cutoff triggers (start of the wizard). This gives a clear visual cue to the audience that the day's trading window is now closed.

---

## Glossary

| Term | Definition |
|------|------------|
| **AUM** | Assets Under Management — total fund value |
| **NAV** | Net Asset Value — fund's total holdings value |
| **NAV per Share** | Price per fund token (NAV ÷ total shares) |
| **Basis Points** | 100 bps = 1% (used for weights) |
| **Allocation Claim** | Fund's recorded entitlement to pool holdings |
| **Internal Transfer** | Moving allocation between funds (instant, no fees) |
| **External Trade** | Actual market transaction via AP/Broker (T+1, with fees) |
| **Netting** | Offsetting buy/sell orders to reduce external trades |
| **Internal Netting** | Matching offsetting needs across funds inside the pool — no market trade needed |
| **External Netting** | Aggregating firm-wide residual needs into single market orders — reduces broker round-trips |
| **Dealing Cutoff** | EOD deadline after which no new orders are accepted for that day's NAV calculation |
| **Order Queue** | Pending subscriptions and redemptions held during trading hours; processed at cutoff |
| **Custodian** | Regulated third-party entity that holds admin control over the AssetPool smart contract |
| **Minimap** | Always-visible stakeholder network panel in bottom-right corner of the UI |
| **VCC** | Variable Capital Company (Singapore fund structure) |

---

## When Working on This Project

### Before Making Changes:
1. ✅ Read this file (CONTEXT.md) first
2. ✅ Check PROJECT_SPECIFICATION.md for detailed design decisions
3. ✅ Understand the shared pool concept
4. ✅ Know the difference between "claims" and "physical holdings"

### Common Pitfalls to Avoid:
- ❌ Don't confuse allocation claims with actual token transfers
- ❌ Don't forget decimal conversions (6 vs 18 decimals)
- ❌ Don't bypass the asset pool (funds never hold tokens directly)
- ❌ Don't execute external trades without checking internal matches first
- ❌ Don't modify fund holdings directly (always go through AssetPool)

### Testing Changes:
1. Compile: `npx hardhat compile`
2. Deploy: `npx hardhat run scripts/deploy.js --network localhost`
3. Check frontend: http://localhost:5173
4. Verify calculations match expected NAV/holdings

---

## Quick Win Opportunities

If you need to add features, start here:

### Easy (1-2 hours)
- Add more stocks to the system
- Add 4th fund with new strategy
- Enhance frontend styling
- Add loading states to forms

### Medium (3-5 hours)
- Connect frontend to actual contracts (replace mock data)
- Implement queued redemptions
- Add transaction history from events
- Add allocation visualization charts

### Complex (1-2 days)
- Implement corporate actions contract
- Add governance (multi-sig for fund manager changes)
- Implement swing pricing for large redemptions
- Add comprehensive test suite

---

**Questions?** Refer to PROJECT_SPECIFICATION.md for exhaustive detail on any topic.

**Ready to build?** Read the architecture section above, understand the shared pool concept, and you're good to go!
