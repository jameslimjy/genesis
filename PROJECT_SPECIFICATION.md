# Genesis: Tokenized Fund Management Platform

## Executive Summary

Genesis is a proof-of-concept platform that reimagines asset management infrastructure using Distributed Ledger Technology (DLT). The platform addresses key inefficiencies in traditional fund operations—specifically siloed fund structures, high transaction costs, limited customization for smaller investors, and slow settlement times.

By tokenizing underlying assets and enabling cross-fund netting, Genesis demonstrates how an asset management firm can significantly reduce trading costs, enable instant internal settlement, and lower the barriers to creating bespoke investment products.

---

## Table of Contents

1. [Problem Statement](#problem-statement)
2. [Proposed Solution](#proposed-solution)
3. [Key Benefits](#key-benefits)
4. [Points of Consideration](#points-of-consideration)
5. [Technical Architecture](#technical-architecture)
6. [Smart Contract Design](#smart-contract-design)
7. [Stakeholder Actions & Flows](#stakeholder-actions--flows)
8. [PoC Scope](#poc-scope)
9. [Demonstration Scenarios](#demonstration-scenarios)
10. [Frontend Design](#frontend-design)

---

## Problem Statement

### 1. Fund Silos Create Unnecessary Trading

In traditional asset management, each fund operates independently. Even when multiple funds within the same firm hold overlapping positions, they cannot share or transfer assets between each other.

**Example:** At the daily NAV strike:
- Fund A needs to **sell 50 shares** of TSLA
- Fund B needs to **buy 50 shares** of TSLA

In the traditional model, this results in **two separate market transactions**:
1. Fund A sells 50 TSLA on the exchange
2. Fund B buys 50 TSLA on the exchange

Each transaction incurs:
- Broker commissions
- Custodian fees
- Market impact costs
- Bid-ask spread

These costs are ultimately borne by the fund's investors (existing unitholders).

**The inefficiency:** The firm could have simply transferred 50 TSLA from Fund A to Fund B internally, resulting in **zero market transactions** and **zero fees**.

### 2. Limited Customization for Smaller Investors

Creating a bespoke portfolio for a client requires:
- Setting up a new fund structure
- Ongoing trading and rebalancing costs
- Administrative overhead

This is only economically viable for clients with large Assets Under Management (AUM), such as family offices or institutional investors. Retail investors or smaller clients are forced into standardized fund products that may not match their specific preferences or values.

### 3. Slow Settlement Times

Traditional securities settle on T+1 or T+2 cycles (one or two business days after the trade). This creates:
- Capital inefficiency (funds tied up during settlement)
- Reconciliation complexity
- Counterparty risk during the settlement window

---

## Proposed Solution

Genesis proposes a DLT-based architecture where:

### Tokenized Building Blocks

Instead of traditional securities, funds hold **tokenized representations** of stocks. Each stock (e.g., TSLA, AAPL) is represented as an ERC-20 token on a private blockchain.

### Shared Asset Pool

All funds within the firm draw from a **single central pool** of tokenized assets. Each fund has a recorded allocation (claim) on this pool, but the assets are not physically segregated.

### Cross-Fund Netting

At rebalancing time, the system:
1. Calculates what each fund needs to buy or sell
2. Matches buyers and sellers across funds internally
3. Executes only the **net residual** as external market trades

**Example with netting:**
- Fund A needs to sell 100 TSLA
- Fund B needs to buy 40 TSLA
- Fund C needs to buy 30 TSLA

**Traditional approach:** 3 transactions (sell 100, buy 40, buy 30)

**Genesis approach:** 
- Internal transfer: 40 TSLA from Fund A → Fund B
- Internal transfer: 30 TSLA from Fund A → Fund C
- External trade: Sell 30 TSLA (the net residual)

**Result:** 1 external transaction instead of 3.

### Instant Internal Settlement

Internal transfers between funds settle instantly on-chain. Only external trades (the net residual) require traditional settlement rails.

### Digital Cash Settlement

Subscriptions and redemptions use stablecoins (e.g., USDC), enabling faster settlement compared to traditional fiat transfers.

---

## Key Benefits

| Benefit | Description |
|---------|-------------|
| **Reduced Transaction Costs** | Cross-fund netting minimizes external trades, reducing broker fees, custodian charges, and market impact |
| **Lower Minimum Fund Viability** | With reduced per-trade costs, it becomes economical to create bespoke portfolios for smaller AUM clients |
| **Instant Internal Settlement** | Transfers between funds settle immediately on-chain, improving capital efficiency |
| **Transparency** | All holdings and transactions are recorded on an immutable ledger |
| **Programmable Operations** | Smart contracts automate NAV calculations, rebalancing, and corporate actions |

---

## Points of Consideration

These are important factors that would need to be addressed in a production implementation:

### 1. Shared Pool Ownership Model

The VCC (Variable Capital Company) umbrella structure in Singapore allows sub-funds to operate under a single legal entity. This enables internal transfers to be treated as accounting movements rather than transactions between separate legal counterparties.

**Implication:** This architecture is jurisdiction-dependent. Other jurisdictions may require different legal structures.

### 2. External Trade Requirements

Netting **reduces** but does not **eliminate** external trades. The net residual after internal matching still requires execution on traditional market rails (exchanges, brokers) with standard T+1/T+2 settlement.

**Implication:** The system operates in a hybrid model—instant settlement internally, traditional settlement externally.

### 3. Netting Benefit Allocation

When Fund A transfers to Fund B internally, both avoid broker fees. The question of **at what price** this internal transfer occurs is important for fairness.

**Approach:** Internal transfers execute at the NAV oracle price at the time of rebalance, ensuring neither fund is advantaged or disadvantaged compared to external execution.

### 4. Redemption Liquidity

If a fund faces large redemptions and has insufficient cash reserves, it may need to liquidate holdings. This could impact other funds if assets are "locked" in allocation.

**Approach:** Each fund maintains a cash buffer. If insufficient, redemption requests are rejected (in a production system, these would be queued or partially filled).

### 5. Corporate Actions

Dividends, stock splits, and other corporate actions must be processed and distributed correctly to each fund based on their holdings.

**Approach:** An admin/oracle role handles corporate actions, with logic to calculate and distribute proceeds proportionally.

### 6. Privacy and Confidentiality

Fund positions are often confidential. A public blockchain would expose holdings to competitors.

**Approach:** Genesis uses a **private EVM-compatible blockchain**, ensuring only authorized parties can view transactions and holdings.

### 7. NAV Calculation and Pricing

Accurate NAV calculation requires reliable price data. This introduces a dependency on an oracle.

**Approach:** For the PoC, prices are hardcoded and updated by an admin role. A production system would integrate with trusted price feeds.

---

## Technical Architecture

### Legal Structure Mapping

```
Singapore VCC Umbrella (single legal entity)
│
├── Sub-Fund A (Tech Growth)
│   └── Investor holdings represented by: FundToken A
│
├── Sub-Fund B (Balanced)
│   └── Investor holdings represented by: FundToken B
│
└── Sub-Fund C (Blue Chip)
    └── Investor holdings represented by: FundToken C

All sub-funds share from: Central Asset Pool
                          (10 tokenized stocks)
```

### System Architecture Diagram

```
┌─────────────────────────────────────────────────────────────────┐
│                         INVESTORS                                │
│         Investor 1      Investor 2      Investor 3              │
│              │               │               │                   │
│              └───────────────┼───────────────┘                   │
│                              │                                   │
│                    subscribe / redeem                            │
│                              ▼                                   │
├─────────────────────────────────────────────────────────────────┤
│                      VCC UMBRELLA                                │
│  ┌─────────────┐  ┌─────────────┐  ┌─────────────┐              │
│  │   Fund A    │  │   Fund B    │  │   Fund C    │              │
│  │ Tech Growth │  │  Balanced   │  │ Blue Chip   │              │
│  │             │  │             │  │             │              │
│  │ FundToken A │  │ FundToken B │  │ FundToken C │              │
│  └──────┬──────┘  └──────┬──────┘  └──────┬──────┘              │
│         │                │                │                      │
│         └────────────────┼────────────────┘                      │
│                          │                                       │
│                 allocation claims                                │
│                          ▼                                       │
│  ┌───────────────────────────────────────────────────────────┐  │
│  │                   CENTRAL ASSET POOL                       │  │
│  │                                                            │  │
│  │   TSLA   AAPL   MSFT   GOOGL   AMZN   NVDA   META   ...   │  │
│  │                                                            │  │
│  │   Fund A holdings: { TSLA: 400, AAPL: 300, ... }          │  │
│  │   Fund B holdings: { TSLA: 100, AAPL: 200, ... }          │  │
│  │   Fund C holdings: { TSLA: 0, AAPL: 450, ... }            │  │
│  └───────────────────────────────────────────────────────────┘  │
│                          │                                       │
├──────────────────────────┼──────────────────────────────────────┤
│                          ▼                                       │
│  ┌─────────────────────────────────────────────────────────┐    │
│  │               REBALANCE ENGINE                           │    │
│  │                                                          │    │
│  │  1. Calculate each fund's buy/sell needs                 │    │
│  │  2. Match internal transfers across funds                │    │
│  │  3. Execute net residual as external trades              │    │
│  └─────────────────────────────────────────────────────────┘    │
│                          │                                       │
│              ┌───────────┴───────────┐                          │
│              ▼                       ▼                          │
│     Internal Transfers        External Trades                    │
│     (instant, no fees)        (T+1, with fees)                  │
│                                      │                          │
│                                      ▼                          │
│                            Traditional Rails                     │
│                              (simulated)                         │
└─────────────────────────────────────────────────────────────────┘

External Dependencies:
┌─────────────┐  ┌─────────────┐
│ NAV Oracle  │  │ Stablecoin  │
│  (prices)   │  │   (USDC)    │
└─────────────┘  └─────────────┘
```

---

## Smart Contract Design

### Contract Overview

| Contract | Purpose |
|----------|---------|
| `TokenizedStock.sol` | ERC-20 token representing a single stock (e.g., TSLA). One contract deployed per stock. |
| `Stablecoin.sol` | ERC-20 token representing USD-pegged stablecoin for subscriptions/redemptions. |
| `FundToken.sol` | ERC-20 token representing investor shares in a specific fund. One contract per fund. |
| `AssetPool.sol` | Central pool holding all tokenized stocks. Tracks each fund's allocation. |
| `Fund.sol` | Fund logic including target weights, NAV calculation, subscribe/redeem. One contract per fund. |
| `RebalanceEngine.sol` | Cross-fund netting calculation and execution of internal transfers + external trades. |
| `NAVOracle.sol` | Provides stock prices for NAV calculation. Hardcoded for PoC. |

### Key Data Structures

**AssetPool:**
```solidity
// Tracks how many of each tokenized stock each fund "owns"
mapping(address fund => mapping(address stock => uint256 amount)) public fundHoldings;

// Total holdings in the pool across all funds
mapping(address stock => uint256 amount) public totalPoolHoldings;

// Cash (stablecoin) balance per fund
mapping(address fund => uint256 amount) public fundCashBalance;
```

**Fund:**
```solidity
// Target allocation weights in basis points (1% = 100 bps, total = 10000)
mapping(address stock => uint256 weightBps) public targetWeights;

// Fund manager address
address public fundManager;

// Reference to shared pool
IAssetPool public assetPool;
```

### Tokenized Stocks (10 total)

| Symbol | Name | Mock Starting Price (USD) |
|--------|------|---------------------------|
| TSLA | Tesla Inc | $250 |
| AAPL | Apple Inc | $180 |
| MSFT | Microsoft Corp | $400 |
| GOOGL | Alphabet Inc | $140 |
| AMZN | Amazon.com Inc | $185 |
| NVDA | NVIDIA Corp | $500 |
| META | Meta Platforms | $350 |
| JPM | JPMorgan Chase | $200 |
| V | Visa Inc | $280 |
| JNJ | Johnson & Johnson | $160 |

### Fund Allocations

**Fund A - Tech Growth** (aggressive tech exposure)

| Stock | Weight |
|-------|--------|
| TSLA | 20% |
| AAPL | 15% |
| MSFT | 15% |
| GOOGL | 15% |
| AMZN | 15% |
| NVDA | 20% |
| META | 0% |
| JPM | 0% |
| V | 0% |
| JNJ | 0% |

**Fund B - Balanced** (diversified across sectors)

| Stock | Weight |
|-------|--------|
| TSLA | 5% |
| AAPL | 10% |
| MSFT | 10% |
| GOOGL | 10% |
| AMZN | 5% |
| NVDA | 5% |
| META | 10% |
| JPM | 15% |
| V | 15% |
| JNJ | 15% |

**Fund C - Blue Chip** (conservative, established companies)

| Stock | Weight |
|-------|--------|
| TSLA | 0% |
| AAPL | 15% |
| MSFT | 15% |
| GOOGL | 5% |
| AMZN | 5% |
| NVDA | 0% |
| META | 5% |
| JPM | 20% |
| V | 20% |
| JNJ | 20% |

---

## Stakeholder Actions & Flows

### Stakeholder Roles

| Role | Description | Permissions |
|------|-------------|-------------|
| **Investor** | End user who subscribes/redeems from funds | Subscribe, redeem, view holdings |
| **Fund Manager** | Manages a specific fund's strategy | Update target weights, trigger rebalance |
| **Admin** | System administrator | Update prices, process corporate actions, settle external trades |

---

### Investor Actions

#### Action 1: Subscribe to Fund

**Description:** Investor deposits stablecoins (USDC) into a fund and receives fund tokens representing their ownership.

**Input:** USDC amount to invest

**Flow:**
1. Investor approves fund contract to spend their USDC
2. Investor calls `subscribe(usdcAmount)` on the fund
3. Fund queries NAV oracle for current NAV per share
4. Fund calculates shares to mint: `shares = usdcAmount / navPerShare`
5. Fund transfers USDC from investor to fund's cash balance
6. Fund increases its allocation claim in the asset pool (proportional to target weights)
7. Fund mints fund tokens to investor
8. Event emitted: `Subscribed(investor, usdcAmount, sharesMinted)`

**Effects:**
- Investor's USDC balance decreases
- Investor receives fund tokens
- Fund's AUM increases
- Fund's allocation in pool increases

---

#### Action 2: Redeem from Fund

**Description:** Investor burns fund tokens and receives USDC in return.

**Input:** Number of shares to redeem

**Flow:**
1. Investor calls `redeem(shareAmount)` on the fund
2. Fund verifies investor has sufficient fund tokens
3. Fund queries NAV oracle for current NAV per share
4. Fund calculates USDC owed: `usdcOwed = shares * navPerShare`
5. Fund checks if cash buffer is sufficient
6. If sufficient:
   - Fund burns investor's fund tokens
   - Fund decreases its allocation claim in the asset pool
   - Fund transfers USDC to investor
   - Event emitted: `Redeemed(investor, shares, usdcAmount)`
7. If insufficient: Transaction reverts with `InsufficientLiquidity`

**Effects:**
- Investor's fund tokens burned
- Investor receives USDC
- Fund's AUM decreases
- Fund's allocation in pool decreases

---

#### Action 3: View Portfolio / NAV

**Description:** Investor checks their holdings and current value.

**Input:** None (read-only)

**Flow:**
1. Query fund token balance: `fundToken.balanceOf(investor)`
2. Query current NAV per share: `fund.getNavPerShare()`
3. Calculate portfolio value: `value = balance * navPerShare`

**Effects:** None (read-only operation)

---

### Fund Manager Actions

#### Action 4: Update Target Weights

**Description:** Fund manager changes the target allocation percentages for the fund.

**Input:** Array of stock addresses and their new weights (in basis points)

**Flow:**
1. Fund manager calls `updateTargetWeights(stocks[], weights[])`
2. Contract validates caller is the fund manager
3. Contract validates weights sum to 10,000 basis points (100%)
4. Contract stores new target weights
5. Event emitted: `WeightsUpdated(stocks[], weights[])`

**Effects:**
- Fund's target weights updated
- Fund is now "out of balance" (current holdings don't match new targets)
- Rebalance required to align holdings with new targets

---

#### Action 5: Trigger Rebalance

**Description:** Initiates the cross-fund netting and rebalancing process.

**Input:** None

**Flow:**

**Step 1 - Calculate Needs:**
For each fund, calculate the difference between current holdings and target holdings:
- `targetValue = fundNAV * targetWeight[stock]`
- `currentValue = holdings[stock] * price[stock]`
- `delta = targetValue - currentValue`
- If delta > 0: fund needs to BUY
- If delta < 0: fund needs to SELL

**Step 2 - Aggregate and Net:**
For each stock, aggregate all buy and sell needs across funds:
- `totalBuys = sum of all positive deltas`
- `totalSells = sum of all negative deltas`
- `netExternal = totalBuys - totalSells`

**Step 3 - Execute Internal Transfers:**
Match buyers with sellers within the firm:
- Funds selling transfer to funds buying
- Transfers happen at NAV oracle price
- No fees, instant settlement

**Step 4 - Execute External Trades:**
For the net residual:
- If netExternal > 0: buy from market
- If netExternal < 0: sell to market
- Simulated in PoC (marked as pending settlement)

**Step 5 - Update Holdings:**
- Asset pool updated to reflect new fund holdings
- All funds now at target weights

**Effects:**
- Internal transfers executed instantly
- External trades queued for settlement
- All funds aligned to target weights
- Rebalance report generated showing trades saved

---

### Admin Actions

#### Action 6: Update Asset Prices

**Description:** Admin updates the oracle prices for all stocks.

**Input:** Array of stock addresses and their new prices

**Flow:**
1. Admin calls `updatePrices(stocks[], prices[])`
2. Oracle validates caller is admin
3. Oracle stores new prices with timestamp
4. Event emitted: `PricesUpdated(stocks[], prices[], timestamp)`

**Effects:**
- All NAV calculations now use new prices
- Investor portfolio values change accordingly

---

#### Action 7: Process Corporate Action (Dividend)

**Description:** Admin processes a dividend distribution for a stock.

**Input:** Stock address, dividend amount per share

**Flow:**
1. Admin calls `processDividend(stock, amountPerShare)`
2. For each fund, calculate dividend: `dividend = holdings[stock] * amountPerShare`
3. Credit USDC to each fund's cash balance
4. Event emitted: `DividendProcessed(stock, amountPerShare, totalDistributed)`

**Effects:**
- Fund cash balances increase
- NAV per share increases (more assets, same shares)

---

#### Action 8: Settle External Trade

**Description:** Admin marks an external trade as settled (simulates T+1 completion).

**Input:** Trade ID

**Flow:**
1. Admin calls `settleExternalTrade(tradeId)`
2. System updates pool holdings based on trade
3. Event emitted: `TradeSettled(tradeId)`

**Effects:**
- Pool holdings updated to reflect completed trade
- Pending trade removed from queue

---

## PoC Scope

### In Scope

| Component | Details |
|-----------|---------|
| **Smart Contracts** | All 7 contracts listed above, deployed on local Hardhat network |
| **Tokenized Stocks** | 10 ERC-20 tokens with mock prices |
| **Funds** | 3 funds with different allocation strategies |
| **Investor Flows** | Subscribe and redeem with USDC |
| **Fund Manager Flows** | Update weights and trigger rebalance |
| **Admin Flows** | Update prices, process dividends |
| **Cross-Fund Netting** | Full implementation showing trade reduction |
| **Frontend** | React + Vite dashboard with all stakeholder views |
| **Demo Accounts** | Pre-configured accounts (no wallet connection required) |

### Out of Scope (for PoC)

- Real wallet connection (MetaMask)
- Actual tokenized securities integration
- Real stablecoin integration
- Production oracle integration
- Comprehensive error handling
- Audit-ready code
- Gas optimization
- Upgrade patterns (proxies)

---

## Demonstration Scenarios

The following scenarios exercise all system functionality:

### Scene 1: Initial Setup
- System deployed with all contracts
- 10 tokenized stocks created with initial prices
- 3 funds created with target weights
- Demo accounts funded with USDC

### Scene 2: Investors Subscribe
- **Investor A** subscribes $100,000 to Fund A (Tech Growth)
- **Investor B** subscribes $50,000 to Fund B (Balanced)
- **Investor C** subscribes $75,000 to Fund C (Blue Chip)
- Observe: Fund tokens minted, pool allocations updated

### Scene 3: Price Movement
- **Admin** updates prices:
  - TSLA: $250 → $275 (+10%)
  - NVDA: $500 → $575 (+15%)
  - JPM: $200 → $190 (-5%)
- Observe: NAV per share changes for each fund

### Scene 4: Fund Manager Rebalances
- **Fund Manager A** updates weights:
  - NVDA: 20% → 25%
  - TSLA: 20% → 15%
- **Fund Manager** triggers rebalance
- Observe: Internal transfers executed, minimal external trades

### Scene 5: More Investor Activity
- **Investor D** subscribes $200,000 to Fund A
- **Investor A** redeems 50% of holdings
- Observe: Fund tokens minted/burned, pool adjusted

### Scene 6: Corporate Action
- **Admin** processes AAPL dividend: $0.25 per share
- Observe: Cash distributed to funds based on holdings

### Scene 7: Final Rebalance
- **Fund Manager** triggers final rebalance
- Observe: Summary showing total trades saved via netting

---

## Frontend Design

### Technology Stack

- **Framework:** React 18 + Vite
- **Styling:** Tailwind CSS
- **Web3:** ethers.js v6
- **State:** React Context (simple state management)
- **Charts:** Recharts (for allocation visualization)

### User Experience

- **No wallet required:** Pre-configured demo accounts
- **Role switching:** Dropdown to switch between Investor/Fund Manager/Admin views
- **Real-time updates:** UI reflects blockchain state changes

### Page Structure

```
┌─────────────────────────────────────────────────────────────────┐
│  GENESIS - Tokenized Fund Management                            │
│  [Role: Investor ▼]  [Account: Demo Investor A ▼]              │
├─────────────────────────────────────────────────────────────────┤
│                                                                 │
│  ┌─────────────────────────────────────────────────────────┐   │
│  │ MARKET OVERVIEW                                          │   │
│  │                                                          │   │
│  │ Stock    Price      Change     Stock    Price    Change │   │
│  │ TSLA     $275.00    +10.0%     META     $350.00   0.0%  │   │
│  │ AAPL     $180.00     0.0%      JPM      $190.00  -5.0%  │   │
│  │ MSFT     $400.00     0.0%      V        $280.00   0.0%  │   │
│  │ GOOGL    $140.00     0.0%      JNJ      $160.00   0.0%  │   │
│  │ AMZN     $185.00     0.0%      NVDA     $575.00 +15.0%  │   │
│  └─────────────────────────────────────────────────────────┘   │
│                                                                 │
│  ┌─────────────────────────────────────────────────────────┐   │
│  │ FUND OVERVIEW                                            │   │
│  │                                                          │   │
│  │ ┌───────────────┐ ┌───────────────┐ ┌───────────────┐   │   │
│  │ │ Fund A        │ │ Fund B        │ │ Fund C        │   │   │
│  │ │ Tech Growth   │ │ Balanced      │ │ Blue Chip     │   │   │
│  │ │               │ │               │ │               │   │   │
│  │ │ AUM: $1.25M   │ │ AUM: $52K     │ │ AUM: $74K     │   │   │
│  │ │ NAV: $105.20  │ │ NAV: $100.50  │ │ NAV: $99.10   │   │   │
│  │ │ [Subscribe]   │ │ [Subscribe]   │ │ [Subscribe]   │   │   │
│  │ └───────────────┘ └───────────────┘ └───────────────┘   │   │
│  └─────────────────────────────────────────────────────────┘   │
│                                                                 │
│  [Additional panels based on selected role...]                  │
│                                                                 │
└─────────────────────────────────────────────────────────────────┘
```

### Role-Specific Views

**Investor View:**
- Portfolio summary (holdings across funds)
- Subscribe form (select fund, enter amount)
- Redeem form (select fund, enter shares)
- Transaction history

**Fund Manager View:**
- Fund selector dropdown
- Current vs target allocation chart
- Weight adjustment sliders
- Rebalance trigger button
- Rebalance history with netting reports

**Admin View:**
- Price update table
- Corporate action form
- Pending external trades
- System metrics

---

## Appendix: Glossary

| Term | Definition |
|------|------------|
| **AUM** | Assets Under Management - total value of assets in a fund |
| **NAV** | Net Asset Value - total value of fund's holdings |
| **NAV per Share** | NAV divided by total shares outstanding |
| **Basis Points (bps)** | 1/100th of a percent (100 bps = 1%) |
| **VCC** | Variable Capital Company - Singapore fund structure |
| **DLT** | Distributed Ledger Technology |
| **Netting** | Offsetting buy and sell orders to reduce total trades |
| **Rebalance** | Adjusting holdings to match target allocation |
| **Tokenized Asset** | Traditional asset represented as a blockchain token |
| **Stablecoin** | Cryptocurrency pegged to fiat currency (e.g., USDC to USD) |

---

## Appendix: Flow Diagrams

### Subscribe Flow

```
Investor                    Fund                      AssetPool              FundToken
    │                         │                           │                      │
    │  1. approve(fund, amt)  │                           │                      │
    │ ───────────────────────>│                           │                      │
    │                         │                           │                      │
    │  2. subscribe(amt)      │                           │                      │
    │ ───────────────────────>│                           │                      │
    │                         │                           │                      │
    │                         │  3. get NAV price         │                      │
    │                         │ ────────────────────────> │                      │
    │                         │ <──────────────────────── │                      │
    │                         │                           │                      │
    │                         │  4. transferFrom(USDC)    │                      │
    │ <───────────────────────│                           │                      │
    │                         │                           │                      │
    │                         │  5. increaseAllocation()  │                      │
    │                         │ ─────────────────────────>│                      │
    │                         │                           │                      │
    │                         │  6. mint(investor,shares) │                      │
    │                         │ ──────────────────────────────────────────────>  │
    │                         │                           │                      │
    │  7. Subscribed event    │                           │                      │
    │ <───────────────────────│                           │                      │
```

### Rebalance Flow

```
FundManager          RebalanceEngine         Fund A/B/C           AssetPool         External
    │                      │                     │                    │                │
    │  1. rebalance()      │                     │                    │                │
    │ ────────────────────>│                     │                    │                │
    │                      │                     │                    │                │
    │                      │  2. getNeeds()      │                    │                │
    │                      │ ───────────────────>│                    │                │
    │                      │ <───────────────────│                    │                │
    │                      │                     │                    │                │
    │                      │  3. calculate net   │                    │                │
    │                      │     across funds    │                    │                │
    │                      │                     │                    │                │
    │                      │  4. internalTransfer(A→B, stock, amt)   │                │
    │                      │ ───────────────────────────────────────>│                │
    │                      │                     │                    │                │
    │                      │  5. internalTransfer(A→C, stock, amt)   │                │
    │                      │ ───────────────────────────────────────>│                │
    │                      │                     │                    │                │
    │                      │  6. executeExternal(sell, stock, amt)   │                │
    │                      │ ───────────────────────────────────────────────────────>│
    │                      │                     │                    │                │
    │  7. RebalanceComplete│                     │                    │                │
    │ <────────────────────│                     │                    │                │
```

---

*Document Version: 1.0*
*Last Updated: January 2026*
