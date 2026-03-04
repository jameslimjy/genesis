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
- "On the right you'll notice the Network Map — this is always visible. It shows every stakeholder in the system: the three investors, the three funds, the central asset pool under custodian control, and the settlement layer. As orders flow through the system, you'll see it light up in real time."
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

- "I'm now loading the scripted Day 1 orders. Watch the network map on the right."
- *(Watch the orders stagger in)* "You can see Investor 1 is subscribing $10,000 to GFA, and Investor 3 is redeeming 20 tokens from GFC."
- "Both orders are in a **pending** state — flagged yellow. The USDC has moved from the investor's wallet into the pool, but no tokens have been minted or burned yet. We're waiting for the dealing cutoff."
- "Notice the network map: green particles flowing from INV1 toward GFA, red from INV3 toward GFC. The map is live."

---

## FUND MANAGER TAB — DAY 1 DEALING CUTOFF

*Click [FUND MANAGER] tab.*

### Step 4 — Orient to Fund Manager view

- "The fund manager sees a different view. Top-left: the fund overview. Top-right: the central asset pool — every stock, every fund's allocation claim, and any pending rebalance needs. Bottom: the dealing cutoff engine."
- "Look at the asset pool. You can see how each stock is split across the three funds. This is the shared pool in action — one pool, three claim sets."

### Step 5 — Trigger the Dealing Cutoff

*Click [TRIGGER DAY 1 DEALING CUTOFF].*

- "End of day. The dealing window is now closed. Watch the network map go dark — that's the day/night transition. Trading hours are over."
- "We now run through the EOD calculation in seven steps. This is the full transparency piece — every number is auditable on-chain."

### Step 6 — Walk through the wizard steps

**Step 1 — Freeze:**
- "The order queue is frozen. No new orders accepted. We can see exactly what we're settling: one subscription, one redemption."

**Step 2 — EOD Prices:**
- "The oracle publishes end-of-day prices. AAPL moves from $100 to $120 — up 20%. TSLA jumps from $250 to $310 — up 24%. These price changes are what make the NAV calculation interesting."

**Step 3 — NAV Calculation:**
- "We now calculate the NAV of each fund at today's closing prices. This is straightforward: sum of holdings times price, divided by total tokens in circulation."
- "The key output is the **price per token**. This is the forward price that was unknown when the orders were placed this morning. The investors get this price — fair and deterministic."

**Step 4 — Mint & Burn:**
- "Now we settle. Investor 1's $10,000 is divided by GFA's token price to determine exactly how many tokens to mint. Investor 3's 20 tokens are burned and they receive USDC back at GFC's token price."
- *Click [SETTLE ORDERS ON-CHAIN]*
- "Tokens minted and burned on-chain. Confirmed."

**Step 5 — Net Needs:**
- "With the new token supply, we calculate what each fund needs to hold to match its target weights. GFA has grown — it needs more AAPL, MSFT, GOOGL, and TSLA. GFC has shrunk — it's slightly overweight AAPL."
- "This is the rebalancing delta per fund. Notice GFC actually needs to **release** a small amount of AAPL."

**Step 6 — Internal Netting:**
- "Here's the key moment. GFC has excess AAPL. GFA needs AAPL. Instead of GFA buying AAPL on the market and GFC selling AAPL on the market — we just move the claim inside the pool."
- "That purple transfer line on the network map — that's a direct fund-to-fund transfer. No broker. No settlement delay. No fee."
- "The savings percentage tells you what proportion of total trade value was handled internally."

**Step 7 — External Trades:**
- "Only the residual goes to market. The stocks where no fund has an offsetting position — that's what the AP/Broker handles."
- *Click [EXECUTE EXTERNAL TRADES]*
- "Done. External trades executed. Holdings updated. Day 1 complete."
- *Click [COMPLETE DAY 1 → START DAY 2]*

---

## DAY 2 — LARGER INTERNAL NETTING

*Click [LOAD DAY 2 ORDERS] in the header. Switch to Investor tab to show orders arriving.*

- "Day 2 has three orders: Investor 2 subscribes to GFB, Investor 1 redeems from GFA, Investor 3 subscribes to GFC."
- "The interesting dynamic here: Investor 1 is partially exiting GFA. That means GFA needs to **release** stocks — AAPL, MSFT, GOOGL, TSLA all come available internally."
- "Meanwhile GFB and GFC both need stocks. So we have a natural offset."

*Switch to Fund Manager, trigger cutoff, walk through wizard.*

- At Step 6: "Look at the internal transfers now — multiple stocks moving between funds. GFA's released AAPL goes to GFC. GFA's released TSLA goes to GFB. This is multi-stock, multi-fund netting happening simultaneously."
- "We're saving roughly 60% of trade value from going to market. In a real fund with hundreds of millions in AUM, that's a meaningful cost reduction compounding daily."

---

## DAY 3 — FULL COMPLEXITY, THREE-WAY NETTING

*Click [LOAD DAY 3 ORDERS]. All three funds have activity.*

- "Day 3 is the full picture. Investor 3 subscribes to GFA, Investor 2 subscribes to GFC, Investor 1 redeems from GFB. All three funds are active simultaneously."
- "GFB is releasing. GFA and GFC are acquiring. The netting engine has to solve a three-way matrix — which fund's surplus goes to which fund's deficit, for each of five stocks."

*Trigger cutoff, walk through wizard.*

- At Step 5: "Look at the needs table. Three funds, five stocks. In traditional infrastructure, this could be up to 15 separate market orders — three funds each needing to adjust five positions."
- At Step 6: "The engine collapses that into a handful of internal transfers. We're routing around two-thirds of total trade value internally."
- At Step 7: "The external trades are just the residual. The irreducible minimum that genuinely has to go to market."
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

| Day | Orders | Internal Netting | Savings |
|-----|--------|-----------------|---------|
| 1   | INV1 subs GFA $10k · INV3 redeems GFC 20 tokens | AAPL transfer GFC → GFA | ~37% |
| 2   | INV2 subs GFB $5k · INV1 redeems GFA 15 tokens · INV3 subs GFC $3k | Multi-stock GFA → GFB, GFC | ~60% |
| 3   | INV3 subs GFA $8k · INV2 subs GFC $6k · INV1 redeems GFB 25 tokens | 3-way matrix across all funds | ~67% |

**EOD Prices Day 1:** AAPL $120 (+20%) · TSLA $310 (+24%) · GOOGL $155 (+3%)

---

*Demo runtime: approximately 12–15 minutes for full walkthrough. Allow 5 minutes for questions after Day 3.*
