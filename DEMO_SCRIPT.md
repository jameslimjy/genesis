# Genesis Demo Script

## Talking Points & Click-Through Guide

---

## BEFORE YOU START

**Run:** `./start.sh` from the project root → open `http://localhost:5173`

**The one-line pitch:**

> "Genesis is a DLT-based fund management platform that eliminates unnecessary broker trades by netting across funds internally — before anything goes to market."

**The problem in one sentence:**

> "Today, if Fund A needs to sell TSLA and Fund B needs to buy TSLA, they each place separate market orders. That's two broker fees, two market impact events, borne by all investors. Genesis removes that entirely."

---

## OPENING — SCREEN OVERVIEW (30 seconds)

*Point to the screen layout before clicking anything.*

- "What you're looking at is the Genesis terminal — a unified view of a tokenised fund management platform running on a private EVM chain."
- "On the right is the Network Map — always visible, always live. It shows every stakeholder: four investors at the top, three funds in the middle, the central asset pool as a rectangle below them, and the authorised participant / broker at the bottom. As money and tokens move through the system, you'll see the map animate in real time."
- "The green TRADING indicator tells us the market is open and orders are being accepted."
- "We'll run through three simulated days, each showing progressively more complex netting. By Day 3, we'll be routing two-thirds of all trade value through internal transfers — zero broker involvement."

---

## INVESTOR TAB — DAY 1

### Step 1 — Orient the audience to the Investor view

*You are on the INVESTOR tab. Point to the three fund cards.*

- "These three fund cards represent our sub-funds under a Singapore VCC structure — a single legal umbrella, multiple ring-fenced sub-funds."
- "GFA is a tech-balanced fund. GFB is growth-oriented with NVDA exposure. GFC is conservative — heavy AAPL and MSFT, no TSLA."
- "Each fund has a live AUM figure calculated from the current stock prices and their holdings in the shared asset pool."
- "The important thing: all three funds draw from a single central asset pool. No fund directly holds tokens — they hold **allocation claims** on the pool."

### Step 2 — Point to the Subscribe/Redeem panel

- "Any of our three investors can subscribe to or redeem from any fund. USDC goes in, fund tokens come out — but not immediately."
- "This is **forward pricing**. Orders placed today settle at tonight's NAV. The investor doesn't know the exact token price when they place the order — that's determined at end of day."
- "This is how real funds work. You can't front-run the NAV."

### Step 3 — Click [LOAD DAY 1 ORDERS]

*Click the green button in the header.*

- "I'm now loading the scripted Day 1 orders. Watch the Network Map on the right."
- *(Watch the orders stagger in)* "Investor 1 is subscribing $10,000 to GFA, and Investor 3 is redeeming 200 GFC tokens."
- "Both orders are in a **pending** state — flagged yellow. The USDC has moved from the investor's wallet into the pool, but no tokens have been minted or burned yet. We're waiting for the dealing cutoff."
- "Notice the Network Map: green particles flow from INV1 down toward GFA, red particles from INV3 toward GFC. These are live on-chain order events."

---

## FUND MANAGER TAB — DAY 1 DEALING CUTOFF

*Click [FUND MANAGER] tab.*

### Step 4 — Orient to Fund Manager view

- "The fund manager sees a different layout. Top-left is the fund overview — GFA, GFB, and GFC each showing live AUM, token supply, and token price. Top-right is the central asset pool — every stock position, each fund's allocation split, and the pending rebalance needs section at the bottom. The dealing cutoff engine sits bottom-left."
- "Look at the Pending Rebalance Needs table in the asset pool. Right now it already shows that GFA needs to acquire stocks — because of the subscription we just loaded — and GFC needs to release some — because of the redemption. The Net column shows the combined direction across all three funds."
- "This is the single-pool architecture making the netting opportunity visible before we've even triggered the cutoff."

---

### Step 5 — Trigger the Dealing Cutoff

*Click [TRIGGER DAY 1 DEALING CUTOFF] in the dealing cutoff engine.*

- "End of day. The dealing window is now closed."
- "Watch the Network Map — it dims to a darker palette and a red barrier sweeps across between the investor row and the fund row. That's the ORDER CUTOFF wall. It's a visual lock — no new subscriptions or redemptions can cross that line."
- "The TRADING indicator in the map header switches to CLOSED. The wizard activates. Four sequential actions from here — each one auditable on-chain."

---

### Step 6 — Walk through the wizard

---

**Wizard Step 1 — Freeze Orders**

*The wizard shows the frozen order queue.*

- "Step one is a hard freeze on the order book. No new subscriptions or redemptions can enter. We're locked in to exactly what we're settling."
- "You can see: one pending subscription from INV1 into GFA for $10,000, and one pending redemption from INV3 for 200 GFC tokens."
- "The FUND_OVERVIEW cards on the left are unchanged — AUM, token supply, and token price are all still at their pre-cutoff values. Nothing has been calculated yet."

*Click [FETCH PRICES FROM ORACLE →]*

---

**Wizard Step 2 — EOD Price Update**

*The wizard shows end-of-day oracle prices with percentage changes highlighted.*

- "Step two: the oracle publishes closing prices. AAPL is up 20%, TSLA is up 24%, GOOGL is up 3%. These are the prices that will determine tonight's NAV."
- "Watch the FUND_OVERVIEW on the left — the AUM figures are already updating in real time as the new prices flow in. The market value of the portfolio has moved."
- "Critically, the token price shown here is still the old price. We haven't struck the NAV yet. That's next."

*Click [CALCULATE FUND NAV →]*

---

**nWizard Step 3 — NAV Calculation**

*The wizard shows each fund's holdings, closing prices, and calculated NAV per token.*

- "Step three: we calculate the NAV for each fund at tonight's closing prices. For each fund: sum of all stock holdings multiplied by their closing price, divided by the total tokens in circulation."
- "Read across GFA: it holds AAPL, MSFT, GOOGL, and TSLA. At tonight's prices, the total pool value works out to this NAV. Divided by the token supply gives us the **price per token** — the forward price the investors locked in when they placed their orders this morning."
- "This is what forward pricing means in practice. The investor didn't know this number when they submitted. The price is only known now, at end of day. That's fair — neither the investor nor the fund manager could game it."

*Click [MINT & BURN TOKENS]*

---

**Wizard Step 4 — Mint & Burn** *(one combined on-chain action)*

*Watch the FUND_OVERVIEW panel on the left — all three metrics update simultaneously with a fade animation.*

- "One click — three things happen at once on-chain."
- "**TOKEN PRICE**: old price struck through, new NAV-based price beside it. GFA's token price has risen because its holdings appreciated with the market."
- "**AUM**: same treatment — struck-through old value, new value. The AUM reflects both the price appreciation and the new subscription cash."
- "**TOKEN SUPPLY**: Investor 1's $10,000 divided by the new GFA price gives the exact tokens to mint. Investor 3's 200 GFC tokens are burned at tonight's GFC NAV — USDC returned to their wallet. Old supply struck through, new supply appears."
- "Watch the Network Map — particles now flow **upward** from the fund nodes back to the investor nodes. That's the tokens being delivered: GFA → INV1 (mint), GFC → INV3 (burn/redemption settled)."
- "The Pending Rebalance Needs table on the right now shows the full picture. GFA has grown and needs to acquire stocks. GFC has shrunk and needs to release some. This is the netting opportunity laid bare."

*Click [INTERNAL NETTING]*

---

**Wizard Step 5 — Internal Netting**

*The wizard shows per-fund rebalance needs and the internal transfers to be executed.*

- "Step five. Before anything goes to the market, the netting engine scans for offsetting positions across all three funds."
- "Read down the needs list: GFA needs to **acquire** AAPL, MSFT, GOOGL, and TSLA. GFC needs to **release** a small amount of AAPL. Those two positions directly offset."
- "The engine matches them: GFC's excess AAPL is transferred directly to GFA's allocation inside the pool. No broker involved. No bid-ask spread. No settlement delay. Just a ledger update."
- "The savings figure tells you what percentage of total rebalance value was handled internally."

*Click [INTERNAL NETTING]. Watch the Pending Rebalance Needs table and the Network Map.*

- "Look at the Pending Rebalance Needs table — it just decreased. The AAPL row has shrunk or disappeared entirely. The internal stock transfer has been applied directly inside the pool — no external trade required."
- "On the Network Map, the POOL rectangle pulses purple. That's the signal: the pool just rebalanced itself internally. No broker touched this."
- "What remains in the Pending Rebalance Needs table is the residual — the positions that have no internal offset and genuinely need to go to market."

*Click [EXECUTE EXTERNAL TRADES]*

---

**Wizard Step 6 — Execute External Trades**

*The wizard shows the remaining external trades to be placed with the AP/Broker.*

- "This is the irreducible minimum. The positions with no internal offset — these go to the authorised participant or broker."
- "For Day 1 it's a short list. Most of the rebalancing was handled inside the pool."

*Click [EXECUTE EXTERNAL TRADES].*

- "Done. External trades executed. Holdings updated."
- "Watch the Network Map — only the POOL rectangle and the AP/BKR node light up. Nothing else. The investor flows already happened at order load. The fund-to-fund transfers already happened at internal netting. This final animation is purely the external market-facing leg."
- "The Pending Rebalance Needs table is now empty. Fully settled."

*Click [COMPLETE DAY 1 → START DAY 2]*

- "Day 1 complete. Clean and fully reconciled."

---

## DAY 2 — LARGER INTERNAL NETTING

*Click [LOAD DAY 2 ORDERS] in the header. Switch to Investor tab to show orders arriving.*

- "Day 2 has three orders: Investor 2 subscribes to GFB, Investor 1 redeems from GFA, Investor 3 subscribes to GFC."
- "The interesting dynamic here: Investor 1 is partially exiting GFA. That means GFA needs to **release** stocks — AAPL, MSFT, GOOGL, TSLA all come available internally."
- "Meanwhile GFB and GFC both need stocks. So we have a natural offset."

*Switch to Fund Manager, trigger cutoff, walk through wizard.*

- At **MINT & BURN TOKENS**: "Same as Day 1 — watch all three FUND_OVERVIEW metrics update simultaneously. Token price, AUM, and supply all settle in one action."
- At **INTERNAL NETTING**: "Multiple stocks moving between funds in one step. GFA's released AAPL goes to GFC. GFA's released TSLA goes to GFB. Watch the POOL pulse purple — that's the pool rebalancing itself. Then watch the Pending Rebalance Needs table shrink significantly."
- "We're saving roughly 60% of trade value from going to market. In a real fund with hundreds of millions in AUM, that's a meaningful cost reduction compounding daily."

---

## DAY 3 — FULL COMPLEXITY, THREE-WAY NETTING

*Click [LOAD DAY 3 ORDERS]. All three funds have activity.*

- "Day 3 is the full picture. Investor 3 subscribes to GFA, Investor 2 subscribes to GFC, Investor 1 redeems from GFB. All three funds are active simultaneously."
- "GFB is releasing. GFA and GFC are acquiring. The netting engine has to solve a three-way matrix — which fund's surplus goes to which fund's deficit, for each of five stocks."

*Trigger cutoff, walk through wizard.*

- At **NAV Calculation**: "Three funds, five stocks each. The NAV engine prices them all simultaneously at tonight's closing prices."
- At **MINT & BURN TOKENS**: "All three funds settle at once — subscriptions minted, redemptions burned. Watch all the FUND_OVERVIEW cards update together."
- At **INTERNAL NETTING**: "Three funds, five stocks. In traditional infrastructure that could be up to 15 separate market orders. The engine collapses it into a handful of internal pool transfers. Watch the POOL pulse purple, then watch the Pending Rebalance Needs table drop sharply — that's the savings materialising in real time."
- At **EXECUTE EXTERNAL TRADES**: "Only the residual goes to the AP/BKR — the irreducible minimum. Watch the Network Map: only POOL and AP/BKR light up. Everything else stayed inside."
- "That's Genesis. Same investment outcome. Fraction of the transaction cost."

---

## CLOSING — KEY MESSAGES

**On cost savings:**

> "Every internal transfer is a broker round-trip that didn't happen. No bid-ask spread, no settlement cost, no T+1 wait. At scale across a large fund family, this is material."

**On transparency:**

> "Every step of tonight's calculation — NAV, mint, burn, netting logic, external trades — is on-chain and auditable. The fund manager didn't decide which trades happened; the algorithm did, transparently."

**On the custodian model:**

> "The central asset pool is a smart contract under the control of a designated digital custodian address. The custodian can freeze, audit, and approve large transfers. The fund managers are authorised users but they don't own the pool. This is the regulatory architecture that makes the VCC structure work in Singapore."

**On scalability:**

> "We've shown three funds and three investors. The same logic scales to any number of sub-funds. The more funds share the pool, the more netting opportunities exist — it's a network effect."

**On what's next:**

> "This is a proof of concept on a local EVM chain. The production path is: live oracle price feeds, connection to a regulated digital custodian, real AP integration, and compliance layering for KYC/AML. The smart contract architecture is already structured for that."

---

## QUICK REFERENCE — KEY NUMBERS


| Day | Orders                                                             | Internal Netting              | Savings |
| --- | ------------------------------------------------------------------ | ----------------------------- | ------- |
| 1   | INV1 subs GFA $10k · INV3 redeems GFC 20 tokens                    | AAPL transfer GFC → GFA       | ~37%    |
| 2   | INV2 subs GFB $5k · INV1 redeems GFA 15 tokens · INV3 subs GFC $3k | Multi-stock GFA → GFB, GFC    | ~60%    |
| 3   | INV3 subs GFA $8k · INV2 subs GFC $6k · INV1 redeems GFB 25 tokens | 3-way matrix across all funds | ~67%    |


**EOD Prices Day 1:** AAPL $120 (+20%) · TSLA $310 (+24%) · GOOGL $155 (+3%)

---

*Demo runtime: approximately 12–15 minutes for full walkthrough. Allow 5 minutes for questions after Day 3.*