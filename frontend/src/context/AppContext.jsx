import { createContext, useContext, useState, useCallback } from 'react';
import * as blockchain from '../services/blockchain.js';

const AppContext = createContext();

export const useApp = () => {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used within AppProvider');
  return ctx;
};

// ---------- Static constants ----------

// Interactive demo investors — shown in the account selector dropdown
const DEMO_ACCOUNTS = {
  investor1: { address: '0x15d34AAf54267DB7D7c367839AAf71A00a2C6A65', name: 'Investor 1' },
  investor2: { address: '0x9965507D1a55bcC2695C58ba16FB37d819B0A4dc', name: 'Investor 2' },
  investor3: { address: '0x976EA74026E726554dB657fA54763abd0C3a0aa9', name: 'Investor 3' },
};

// Background investor entity — represents the broader investor base in the funds.
// Not interactive in the demo; provides the bulk of AUM to reach target fund sizes.
const INV_OTHERS = { address: '0x14dC79964da2C08b23698B3D3cc7Ca32193d9955', name: 'Other Investors' };

const STOCKS = ['AAPL', 'MSFT', 'GOOGL', 'TSLA', 'NVDA'];

// Start-of-demo prices (before Day 1 opens)
const BASE_PRICES = { AAPL: 100, MSFT: 200, GOOGL: 150, TSLA: 250, NVDA: 500 };

// EOD prices applied at each day's dealing cutoff
export const EOD_PRICES = {
  1: { AAPL: 120, MSFT: 200, GOOGL: 155, TSLA: 310, NVDA: 510 },
  2: { AAPL: 115, MSFT: 210, GOOGL: 160, TSLA: 295, NVDA: 525 },
  3: { AAPL: 125, MSFT: 205, GOOGL: 158, TSLA: 320, NVDA: 520 },
};

// Hardcoded scripted orders per day — drives the demo narrative
// Amounts calibrated to fund sizes (~$160K AUM each) and investor wallets (≤$200K each)
const SCRIPTED_ORDERS = {
  // Day 1: basic sub + red; Fund C releases AAPL that Fund A needs → partial internal netting
  1: [
    { type: 'sub', accountKey: 'investor1', fund: 'GFA', amount: 10000 },
    { type: 'red', accountKey: 'investor3', fund: 'GFC', shares: 200 },
  ],
  // Day 2: Fund A redemption offsets Fund B + C subscriptions → larger internal netting
  2: [
    { type: 'sub', accountKey: 'investor2', fund: 'GFB', amount: 8000 },
    { type: 'red', accountKey: 'investor1', fund: 'GFA', shares: 100 },
    { type: 'sub', accountKey: 'investor3', fund: 'GFC', amount: 5000 },
  ],
  // Day 3: all 3 funds active → 3-way netting matrix, max savings
  3: [
    { type: 'sub', accountKey: 'investor3', fund: 'GFA', amount: 8000 },
    { type: 'sub', accountKey: 'investor2', fund: 'GFC', amount: 6000 },
    { type: 'red', accountKey: 'investor1', fund: 'GFB', shares: 80 },
  ],
};

// Fund holdings at full institutional AUM — token prices preserved at GFA=$125, GFB=$200, GFC=$50.
// INV1/2/3 hold small retail-sized slices; INV_OTHERS holds the remainder to reach target AUM.
//   GFA: $50M AUM → 400,000 tokens   (40% AAPL / 20% MSFT / 20% GOOGL / 20% TSLA)
//   GFB: $65M AUM → 325,000 tokens   (20% each across all 5 stocks)
//   GFC: $30M AUM → 600,000 tokens   (60% AAPL / 30% MSFT / 10% GOOGL)
const FUNDS_CONFIG = [
  {
    symbol: 'GFA', name: 'Fund A', subtitle: 'Tech Balanced',
    weights: { AAPL: 40, MSFT: 20, GOOGL: 20, TSLA: 20, NVDA: 0 },
    // 200,000×$100 + 50,000×$200 + 66,667×$150 + 40,000×$250 = $50,000,050
    holdings: { AAPL: 200000, MSFT: 50000, GOOGL: 66667, TSLA: 40000, NVDA: 0 },
    cashBalance: 0,
  },
  {
    symbol: 'GFB', name: 'Fund B', subtitle: 'Tech Growth',
    weights: { AAPL: 20, MSFT: 20, GOOGL: 20, TSLA: 20, NVDA: 20 },
    // 130,000×$100 + 65,000×$200 + 86,667×$150 + 52,000×$250 + 26,000×$500 = $65,000,050
    holdings: { AAPL: 130000, MSFT: 65000, GOOGL: 86667, TSLA: 52000, NVDA: 26000 },
    cashBalance: 0,
  },
  {
    symbol: 'GFC', name: 'Fund C', subtitle: 'Conservative',
    weights: { AAPL: 60, MSFT: 30, GOOGL: 10, TSLA: 0, NVDA: 0 },
    // 180,000×$100 + 45,000×$200 + 20,000×$150 = $30,000,000
    holdings: { AAPL: 180000, MSFT: 45000, GOOGL: 20000, TSLA: 0, NVDA: 0 },
    cashBalance: 0,
  },
];

// ---------- Provider ----------

export const AppProvider = ({ children }) => {
  const [activeTab, setActiveTab] = useState('investor');
  const [currentAccount, setCurrentAccount] = useState(DEMO_ACCOUNTS.investor1);

  // Day simulation: 'trading' = orders open, 'cutoff' = wizard active, 'complete' = all 3 days done
  const [currentDay, setCurrentDay] = useState(1);
  const [dayPhase, setDayPhase] = useState('trading');

  // Reactive stock prices — updated at each EOD cutoff
  const [stockPrices, setStockPrices] = useState({ ...BASE_PRICES });
  // Previous prices — used in wizard Step 2 to show price changes
  const [prevStockPrices, setPrevStockPrices] = useState({ ...BASE_PRICES });

  // Animation event queue for minimap — each event: { id, from, to, type, ts }
  const [animationEvents, setAnimationEvents] = useState([]);

  const [fundDescriptions, setFundDescriptions] = useState({
    GFA: 'Diversified exposure to major tech stocks with balanced risk allocation.',
    GFB: 'High-growth technology portfolio with equal-weight exposure to top innovators.',
    GFC: 'Low-volatility portfolio focused on established large-cap technology leaders.',
  });

  const [fundHoldings, setFundHoldings] = useState(
    FUNDS_CONFIG.reduce((acc, f) => { acc[f.symbol] = { ...f.holdings }; return acc; }, {})
  );

  // USDC balances — remaining cash after initial fund subscriptions
  const [usdcBalances, setUsdcBalances] = useState({
    [DEMO_ACCOUNTS.investor1.address]: 50000,   // $50K
    [DEMO_ACCOUNTS.investor2.address]: 30000,   // $30K
    [DEMO_ACCOUNTS.investor3.address]: 20000,   // $20K
  });

  // Investor token holdings.
  // INV1/2/3 hold retail-sized positions (each ≤$200K total portfolio value).
  // INV_OTHERS holds the institutional remainder, bringing each fund to its target AUM.
  //
  //   GFA total 400,000t @ $125:  INV1=800  INV3=480  INV_OTHERS=398,720
  //   GFB total 325,000t @ $200:  INV1=400  INV2=400  INV_OTHERS=324,200
  //   GFC total 600,000t @ $50:   INV2=1400 INV3=1400 INV_OTHERS=597,200
  const [investorHoldings, setInvestorHoldings] = useState({
    [DEMO_ACCOUNTS.investor1.address]: { GFA: 800,    GFB: 400,    GFC: 0      },
    [DEMO_ACCOUNTS.investor2.address]: { GFA: 0,      GFB: 400,    GFC: 1400   },
    [DEMO_ACCOUNTS.investor3.address]: { GFA: 480,    GFB: 0,      GFC: 1400   },
    [INV_OTHERS.address]:              { GFA: 398720, GFB: 324200, GFC: 597200 },
  });

  const [poolCash, setPoolCash] = useState(0);
  const [pendingSubscriptions, setPendingSubscriptions] = useState([]);
  const [pendingRedemptions, setPendingRedemptions] = useState([]);
  const [pendingCash, setPendingCash] = useState({ GFA: 0, GFB: 0, GFC: 0 });

  // Flash state — shows old value with strikethrough next to the new value in FUND_OVERVIEW
  // tokenPriceFlash:       set when Step 3 (NAV Calc) is advanced → shows price before EOD NAV struck
  // tokenSupplyFlash:      set when Step 3 is advanced → shows supply before mint/burn
  // projectedTokenSupply:  pre-computed new supply shown at Step 3 (before processNavStrike runs)
  const [tokenPriceFlash,      setTokenPriceFlash]      = useState(null);
  const [tokenSupplyFlash,     setTokenSupplyFlash]      = useState(null);
  const [projectedTokenSupply, setProjectedTokenSupply] = useState(null);

  // Rebalance needs — persists after pendingCash is cleared by processNavStrike so
  // AssetPoolPanel can display what's still outstanding. Decremented by applyInternalNetting,
  // cleared entirely by executeExternalTrades.
  // Structure: { GFA: { AAPL: qty, MSFT: qty }, GFB: {...}, GFC: {...} }
  const [rebalanceNeeds, setRebalanceNeeds] = useState(null);

  // Initial transaction log — reflects inception onramps and subscriptions
  // Token prices: GFA=$125, GFB=$200, GFC=$50
  const [transactions, setTransactions] = useState([
    { id: 12, ts: '08:41', type: 'SUBSCRIBE', actor: 'Other Investors', addr: INV_OTHERS.address, fund: 'GFC', amount: 29860000, details: 'CONFIRMED — +597,200 tokens @ $50/token' },
    { id: 11, ts: '08:40', type: 'SUBSCRIBE', actor: 'Other Investors', addr: INV_OTHERS.address, fund: 'GFB', amount: 64840000, details: 'CONFIRMED — +324,200 tokens @ $200/token' },
    { id: 10, ts: '08:39', type: 'SUBSCRIBE', actor: 'Other Investors', addr: INV_OTHERS.address, fund: 'GFA', amount: 49840000, details: 'CONFIRMED — +398,720 tokens @ $125/token' },
    { id: 9,  ts: '08:38', type: 'SUBSCRIBE', actor: 'Investor 3', addr: DEMO_ACCOUNTS.investor3.address, fund: 'GFC', amount: 70000,  details: 'CONFIRMED — +1,400 tokens @ $50/token' },
    { id: 8,  ts: '08:37', type: 'SUBSCRIBE', actor: 'Investor 3', addr: DEMO_ACCOUNTS.investor3.address, fund: 'GFA', amount: 60000,  details: 'CONFIRMED — +480 tokens @ $125/token' },
    { id: 7,  ts: '08:36', type: 'ONRAMP',    actor: 'Investor 3', addr: DEMO_ACCOUNTS.investor3.address, fund: '',   amount: 150000, details: 'Onramped 150,000 USDC' },
    { id: 6,  ts: '08:35', type: 'SUBSCRIBE', actor: 'Investor 2', addr: DEMO_ACCOUNTS.investor2.address, fund: 'GFC', amount: 70000,  details: 'CONFIRMED — +1,400 tokens @ $50/token' },
    { id: 5,  ts: '08:34', type: 'SUBSCRIBE', actor: 'Investor 2', addr: DEMO_ACCOUNTS.investor2.address, fund: 'GFB', amount: 80000,  details: 'CONFIRMED — +400 tokens @ $200/token' },
    { id: 4,  ts: '08:33', type: 'ONRAMP',    actor: 'Investor 2', addr: DEMO_ACCOUNTS.investor2.address, fund: '',   amount: 180000, details: 'Onramped 180,000 USDC' },
    { id: 3,  ts: '08:32', type: 'SUBSCRIBE', actor: 'Investor 1', addr: DEMO_ACCOUNTS.investor1.address, fund: 'GFB', amount: 80000,  details: 'CONFIRMED — +400 tokens @ $200/token' },
    { id: 2,  ts: '08:31', type: 'SUBSCRIBE', actor: 'Investor 1', addr: DEMO_ACCOUNTS.investor1.address, fund: 'GFA', amount: 100000, details: 'CONFIRMED — +800 tokens @ $125/token' },
    { id: 1,  ts: '08:30', type: 'ONRAMP',    actor: 'Investor 1', addr: DEMO_ACCOUNTS.investor1.address, fund: '',   amount: 230000, details: 'Onramped 230,000 USDC' },
  ]);

  // ---------- Helpers ----------

  // Compute a fund's NAV — optionally supply custom prices (for wizard comparisons)
  const computeNav = useCallback((holdings, cashBalance = 0, prices = null) => {
    const p = prices || stockPrices;
    return Object.entries(holdings).reduce((total, [stock, qty]) => total + qty * (p[stock] || 0), cashBalance);
  }, [stockPrices]);

  // Sum all investor token holdings for a given fund
  const getFundTotalSupply = useCallback((fundSymbol) =>
    Object.values(investorHoldings).reduce((sum, h) => sum + (h[fundSymbol] || 0), 0),
  [investorHoldings]);

  // NAV per token for a fund at given prices
  const getNavPerToken = useCallback((fundSymbol, prices = null) => {
    const p = prices || stockPrices;
    const nav = Object.entries(fundHoldings[fundSymbol] || {})
      .reduce((sum, [stock, qty]) => sum + qty * (p[stock] || 0), 0);
    const supply = getFundTotalSupply(fundSymbol);
    return supply > 0 ? nav / supply : 100;
  }, [stockPrices, fundHoldings, getFundTotalSupply]);

  const switchAccount = (key) => {
    const acc = DEMO_ACCOUNTS[key];
    if (acc) setCurrentAccount(acc);
  };

  const updateFundDescription = (symbol, desc) =>
    setFundDescriptions(prev => ({ ...prev, [symbol]: desc }));

  const addTransaction = (tx) => {
    const txId = tx.id || Date.now();
    setTransactions(prev => [{ id: txId, ts: new Date().toLocaleTimeString(), ...tx }, ...prev]);
    return txId;
  };

  // Patch a transaction hash onto an existing transaction entry (used by dual-write blockchain calls)
  const updateTransactionHash = useCallback((txId, txHash) => {
    setTransactions(prev => prev.map(tx => tx.id === txId ? { ...tx, txHash } : tx));
  }, []);

  // Push an animation event to the queue — minimap reads this to trigger glows/particles
  const triggerAnimation = useCallback((from, to, type) => {
    setAnimationEvents(prev => [
      ...prev.slice(-30), // keep last 30 events max
      { id: Date.now() + Math.random(), from, to, type, ts: Date.now() },
    ]);
  }, []);

  // ---------- Day lifecycle ----------

  // Load the scripted orders for a given day — staggered with 700ms delay between orders
  const loadScriptedDay = (day) => {
    const orders = SCRIPTED_ORDERS[day] || [];
    addTransaction({ type: 'DAY_START', actor: 'System', addr: '', fund: 'ALL', amount: 0,
      details: `Day ${day} trading session opened — loading ${orders.length} scripted orders` });

    orders.forEach((order, idx) => {
      const account = DEMO_ACCOUNTS[order.accountKey];
      if (!account) return;

      setTimeout(() => {
        // Use live token price so indicative share/USDC figures are correct per-fund
        const tokenPrice = getNavPerToken(order.fund);

        if (order.type === 'sub') {
          const indicativeShares = order.amount / tokenPrice;
          setUsdcBalances(p => ({ ...p, [account.address]: (p[account.address] || 0) - order.amount }));
          setPoolCash(p => p + order.amount);
          setPendingCash(p => ({ ...p, [order.fund]: (p[order.fund] || 0) + order.amount }));
          setPendingSubscriptions(p => [...p, {
            id: Date.now() + idx, addr: account.address, actor: account.name,
            fund: order.fund, amount: order.amount, indicativeNav: tokenPrice, indicativeShares,
            accountKey: order.accountKey,
          }]);
          setTransactions(p => [{ id: Date.now() + idx, ts: new Date().toLocaleTimeString(),
            type: 'PENDING_SUB', actor: account.name, addr: account.address,
            fund: order.fund, amount: order.amount,
            details: `PENDING — $${order.amount.toLocaleString()} deposited (indicative: ~${indicativeShares.toFixed(2)} tokens @ $${tokenPrice.toFixed(2)}/token)`,
          }, ...p]);
          triggerAnimation(order.accountKey, order.fund.toLowerCase(), 'subscribe');

        } else {
          const indicativeUsdc = order.shares * tokenPrice;
          // Tokens stay in holdings until processNavStrike — same forward-pricing logic as manual redeem
          setPendingRedemptions(p => [...p, {
            id: Date.now() + idx + 500, addr: account.address, actor: account.name,
            fund: order.fund, shares: order.shares, indicativeNav: tokenPrice, indicativeUsdc,
            accountKey: order.accountKey,
          }]);
          setTransactions(p => [{ id: Date.now() + idx + 500, ts: new Date().toLocaleTimeString(),
            type: 'PENDING_RED', actor: account.name, addr: account.address,
            fund: order.fund, amount: indicativeUsdc,
            details: `PENDING — ${order.shares.toLocaleString()} tokens tendered (indicative: ~$${indicativeUsdc.toLocaleString(undefined, { maximumFractionDigits: 0 })})`,
          }, ...p]);
          triggerAnimation(order.accountKey, order.fund.toLowerCase(), 'redeem');
        }
      }, idx * 700);
    });
  };

  // Trigger dealing cutoff: freeze new orders and apply EOD prices
  const triggerCutoff = (day) => {
    const newPrices = EOD_PRICES[day] || stockPrices;
    setPrevStockPrices({ ...stockPrices });
    setStockPrices(newPrices);
    setDayPhase('cutoff');
    const txId = addTransaction({ type: 'CUTOFF', actor: 'System', addr: '', fund: 'ALL', amount: 0,
      details: `Day ${day} dealing cutoff — EOD prices applied, no new orders accepted` });
    // No animation fired here — the Minimap handles the wall animation directly on dayPhase change.

    // Dual-write: update oracle prices on-chain
    blockchain.updatePrices(newPrices)
      .then(({ txHash }) => updateTransactionHash(txId, txHash))
      .catch(err => console.warn('[blockchain] updatePrices failed:', err.message));
  };

  // Advance to next day after wizard completes
  const completeDay = (day) => {
    if (day < 3) {
      setCurrentDay(day + 1);
      setDayPhase('trading');
    } else {
      setDayPhase('complete');
    }
    // Clear EOD flash highlights and rebalance needs so next day starts clean
    setTokenPriceFlash(null);
    setTokenSupplyFlash(null);
    setProjectedTokenSupply(null);
    setRebalanceNeeds(null);
    addTransaction({ type: 'DAY_END', actor: 'System', addr: '', fund: 'ALL', amount: 0,
      details: `Day ${day} complete — all orders settled and trades executed` });
  };

  // ---------- Manual subscribe / redeem (investor tab) ----------

  const subscribeFund = (fundSymbol, usdcAmount) => {
    // Use live token price so indicative share count is accurate for this fund
    const tokenPrice = getNavPerToken(fundSymbol);
    const indicativeShares = usdcAmount / tokenPrice;
    const addr = currentAccount.address;
    const accountKey = Object.keys(DEMO_ACCOUNTS).find(k => DEMO_ACCOUNTS[k].address === addr);

    setUsdcBalances(prev => ({ ...prev, [addr]: (prev[addr] || 0) - usdcAmount }));
    setPoolCash(prev => prev + usdcAmount);
    setPendingCash(prev => ({ ...prev, [fundSymbol]: (prev[fundSymbol] || 0) + usdcAmount }));
    setPendingSubscriptions(prev => [...prev, {
      id: Date.now(), addr, actor: currentAccount.name,
      fund: fundSymbol, amount: usdcAmount, indicativeNav: tokenPrice, indicativeShares,
    }]);
    const txId = addTransaction({ type: 'PENDING_SUB', actor: currentAccount.name, addr,
      fund: fundSymbol, amount: usdcAmount,
      details: `PENDING — $${usdcAmount.toLocaleString()} deposited (indicative: ~${indicativeShares.toFixed(2)} tokens @ $${tokenPrice.toFixed(2)}/token)`,
    });
    if (accountKey) triggerAnimation(accountKey, fundSymbol.toLowerCase(), 'subscribe');

    // Dual-write: fire real blockchain transaction in background
    blockchain.subscribe(addr, fundSymbol, usdcAmount)
      .then(({ txHash }) => updateTransactionHash(txId, txHash))
      .catch(err => console.warn('[blockchain] subscribe failed:', err.message));
  };

  const redeemFund = (fundSymbol, sharesToRedeem) => {
    // Use live token price so indicative USDC redemption value is accurate for this fund
    const tokenPrice = getNavPerToken(fundSymbol);
    const indicativeUsdc = sharesToRedeem * tokenPrice;
    const addr = currentAccount.address;
    const accountKey = Object.keys(DEMO_ACCOUNTS).find(k => DEMO_ACCOUNTS[k].address === addr);

    // Tokens are NOT burned here — they remain in investor holdings until processNavStrike.
    // This matches forward pricing: the investor keeps economic exposure until the EOD NAV is struck.
    // pendingCash is also NOT pre-deducted; redemption cash impact is computed at netting time.
    setPendingRedemptions(prev => [...prev, {
      id: Date.now(), addr, actor: currentAccount.name,
      fund: fundSymbol, shares: sharesToRedeem, indicativeNav: tokenPrice, indicativeUsdc,
    }]);
    const txId = addTransaction({ type: 'PENDING_RED', actor: currentAccount.name, addr,
      fund: fundSymbol, amount: indicativeUsdc,
      details: `PENDING — ${sharesToRedeem.toLocaleString()} tokens tendered (indicative: ~$${indicativeUsdc.toLocaleString(undefined, { maximumFractionDigits: 0 })} @ $${tokenPrice.toFixed(2)}/token)`,
    });
    if (accountKey) triggerAnimation(accountKey, fundSymbol.toLowerCase(), 'redeem');

    // Dual-write: fire real blockchain transaction in background
    blockchain.redeem(addr, fundSymbol, sharesToRedeem)
      .then(({ txHash }) => updateTransactionHash(txId, txHash))
      .catch(err => console.warn('[blockchain] redeem failed:', err.message));
  };

  // ---------- NAV Strike — called from wizard step 4 ----------

  // Settles all pending orders at the struck EOD NAV price
  const processNavStrike = (nettingResult) => {
    const newTxs = [];
    const holdingsUpdates = {};
    const balanceUpdates = {};
    let poolDelta = 0;
    const ts = new Date().toLocaleTimeString();

    pendingSubscriptions.forEach((sub, i) => {
      const navPerToken = getNavPerToken(sub.fund);
      const shares = sub.amount / navPerToken;
      if (!holdingsUpdates[sub.addr]) holdingsUpdates[sub.addr] = {};
      holdingsUpdates[sub.addr][sub.fund] = (holdingsUpdates[sub.addr][sub.fund] || 0) + shares;
      newTxs.push({ id: Date.now() + i, ts, type: 'SUBSCRIBE', actor: sub.actor, addr: sub.addr,
        fund: sub.fund, amount: sub.amount,
        details: `CONFIRMED — +${shares.toFixed(2)} shares minted @ $${navPerToken.toFixed(2)}/share` });
    });

    pendingRedemptions.forEach((red, i) => {
      const navPerToken = getNavPerToken(red.fund);
      const usdc = red.shares * navPerToken;
      // Burn the tokens now (they were held in investor account until this EOD settlement)
      if (!holdingsUpdates[red.addr]) holdingsUpdates[red.addr] = {};
      holdingsUpdates[red.addr][red.fund] = (holdingsUpdates[red.addr][red.fund] || 0) - red.shares;
      // Return USDC to investor at EOD NAV price
      balanceUpdates[red.addr] = (balanceUpdates[red.addr] || 0) + usdc;
      poolDelta -= usdc;
      newTxs.push({ id: Date.now() + 1000 + i, ts, type: 'REDEEM', actor: red.actor, addr: red.addr,
        fund: red.fund, amount: usdc,
        details: `CONFIRMED — ${red.shares.toLocaleString()} tokens burned → $${usdc.toLocaleString(undefined, { maximumFractionDigits: 0 })} USDC @ $${navPerToken.toFixed(2)}/token` });
    });

    newTxs.push({ id: Date.now() + 2000, ts, type: 'NAV_STRIKE', actor: 'System', addr: '', fund: 'ALL', amount: 0,
      details: `${nettingResult?.internalTransfers?.length ?? 0} internal, ${nettingResult?.externalTrades?.length ?? 0} external | ${pendingSubscriptions.length} subs, ${pendingRedemptions.length} reds settled` });

    setInvestorHoldings(prev => {
      const next = { ...prev };
      for (const [addr, funds] of Object.entries(holdingsUpdates)) {
        next[addr] = { ...(next[addr] || {}) };
        for (const [fund, shares] of Object.entries(funds)) next[addr][fund] = (next[addr][fund] || 0) + shares;
      }
      return next;
    });
    setUsdcBalances(prev => {
      const next = { ...prev };
      for (const [addr, amount] of Object.entries(balanceUpdates)) next[addr] = (next[addr] || 0) + amount;
      return next;
    });
    setPoolCash(prev => prev + poolDelta);
    setTransactions(prev => [...newTxs, ...prev]);

    // Fire fund → investor animations for every settled order (tokens flowing out to investors).
    // Built before clearing pending arrays so the values are still available.
    // All events are set at once so the Minimap processes them in a single effect run.
    const mintBurnEvents = [
      ...pendingSubscriptions.map(sub => ({
        from: sub.fund.toLowerCase(), to: sub.accountKey, type: 'subscribe',
      })),
      ...pendingRedemptions.map(red => ({
        from: red.fund.toLowerCase(), to: red.accountKey, type: 'redeem',
      })),
    ].filter(e => e.to); // guard against orders without an accountKey
    if (mintBurnEvents.length > 0) setAnimationEvents(mintBurnEvents);

    setPendingSubscriptions([]);
    setPendingRedemptions([]);
    setPendingCash({ GFA: 0, GFB: 0, GFC: 0 });
  };

  // ---------- Apply internal netting — called from wizard INTERNAL NETTING button ----------
  // Transfers stocks between fund holdings and decrements rebalanceNeeds accordingly.
  // Must be called BEFORE executeExternalTrades so holdings are correct when ext trades run.

  const applyInternalNetting = useCallback((internalTransfers) => {
    setFundHoldings(prev => {
      const next = {};
      Object.keys(prev).forEach(f => { next[f] = { ...prev[f] }; });
      internalTransfers.forEach(t => {
        // Move stock from the selling fund to the buying fund
        next[t.from][t.stock] = (next[t.from][t.stock] || 0) - t.qty;
        next[t.to][t.stock]   = (next[t.to][t.stock]   || 0) + t.qty;
      });
      return next;
    });

    // Reduce displayed rebalance needs by the internally transferred amounts
    setRebalanceNeeds(prev => {
      if (!prev) return prev;
      const next = {};
      Object.entries(prev).forEach(([fund, stocks]) => {
        next[fund] = { ...stocks };
      });
      internalTransfers.forEach(t => {
        // FROM fund had a negative need (release stocks) — transfer satisfies part of it
        if (next[t.from]?.[t.stock] !== undefined)
          next[t.from][t.stock] = parseFloat((next[t.from][t.stock] + t.qty).toFixed(4));
        // TO fund had a positive need (acquire stocks) — transfer satisfies part of it
        if (next[t.to]?.[t.stock] !== undefined)
          next[t.to][t.stock] = parseFloat((next[t.to][t.stock] - t.qty).toFixed(4));
      });
      return next;
    });

    // Replace the entire animationEvents array with just the pool event so previous
    // fund→investor glows from MINT & BURN are wiped before the Minimap re-renders.
    // (triggerAnimation appends, which would re-activate old events — direct set avoids that.)
    setAnimationEvents([{ id: Date.now(), from: 'pool', to: 'pool', type: 'internalTransfer', ts: Date.now() }]);
  }, []);

  // ---------- Execute external trades — called from wizard EXECUTE EXTERNAL TRADES button ----------
  // Internal netting is already applied; this only handles external broker trades.

  const executeExternalTrades = (nettingResult) => {
    const { externalTrades, fundBreakdown } = nettingResult;

    const purchasesByStock = {};
    const salesByStock = {};
    externalTrades.forEach(t => {
      if (t.action === 'BUY')  purchasesByStock[t.stock] = (purchasesByStock[t.stock] || 0) + t.qty;
      else if (t.action === 'SELL') salesByStock[t.stock]  = (salesByStock[t.stock] || 0)  + t.qty;
    });

    const purchaseDetails = {};
    let totalUsdcSpent = 0;
    Object.entries(purchasesByStock).forEach(([stock, qty]) => {
      const price = stockPrices[stock];
      const cost = qty * price;
      totalUsdcSpent += cost;
      purchaseDetails[stock] = { qty, price, cost };
    });

    const saleDetails = {};
    let totalUsdcReceived = 0;
    Object.entries(salesByStock).forEach(([stock, qty]) => {
      const price = stockPrices[stock];
      const revenue = qty * price;
      totalUsdcReceived += revenue;
      saleDetails[stock] = { qty, price, revenue };
    });

    setPoolCash(0);

    // Apply external trade stock movements per fund (internal transfers already done)
    const newHoldings = {};
    Object.keys(fundHoldings).forEach(f => { newHoldings[f] = { ...fundHoldings[f] }; });

    const fundAssignments = {};
    if (fundBreakdown) {
      fundBreakdown.forEach(fb => {
        fundAssignments[fb.symbol] = {};
        Object.entries(fb.externalNeeded || {}).forEach(([stock, qty]) => {
          if (Math.abs(qty) > 0.001) {
            newHoldings[fb.symbol][stock] = (newHoldings[fb.symbol][stock] || 0) + qty;
            fundAssignments[fb.symbol][stock] = qty;
          }
        });
      });
    }

    setFundHoldings(newHoldings);

    // Only animate POOL ↔ AP/BKR — internal transfers already animated in applyInternalNetting
    triggerAnimation('pool', 'broker', 'externalTrade');

    // All rebalancing done — clear the pending needs display
    setRebalanceNeeds(null);

    return { purchaseDetails, saleDetails, totalUsdcSpent, totalUsdcReceived, fundAssignments, finalAllocations: newHoldings };
  };

  // ---------- Expose to consumers ----------

  const value = {
    activeTab, setActiveTab,
    currentAccount, switchAccount,
    demoAccounts: DEMO_ACCOUNTS,
    funds: FUNDS_CONFIG,
    stocks: STOCKS,
    stockPrices, prevStockPrices, eodPrices: EOD_PRICES,
    fundDescriptions, updateFundDescription,
    usdcBalances, investorHoldings,
    poolCash, fundHoldings,
    pendingSubscriptions, pendingRedemptions, pendingCash,
    transactions, addTransaction, updateTransactionHash,
    subscribeFund, redeemFund,
    processNavStrike, applyInternalNetting, executeExternalTrades,
    rebalanceNeeds, setRebalanceNeeds,
    currentDay, dayPhase,
    loadScriptedDay, triggerCutoff, completeDay,
    animationEvents, triggerAnimation, setAnimationEvents,
    computeNav, getNavPerToken, getFundTotalSupply,
    tokenPriceFlash,      setTokenPriceFlash,
    tokenSupplyFlash,     setTokenSupplyFlash,
    projectedTokenSupply, setProjectedTokenSupply,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
};
