import { useState, useMemo } from 'react';
import { useApp } from '../context/AppContext';

// DealingCutoffWizard — replaces NavStrikePanel.
// When dayPhase === 'trading': shows pending orders + "Trigger Cutoff" button.
// When dayPhase === 'cutoff':  runs the 7-step EOD calculation wizard.
// When dayPhase === 'complete': shows completion message.
export default function DealingCutoffWizard() {
  const {
    funds, stocks, stockPrices, prevStockPrices,
    pendingSubscriptions, pendingRedemptions, pendingCash,
    processNavStrike, applyInternalNetting, executeExternalTrades,
    rebalanceNeeds, setRebalanceNeeds,
    currentDay, dayPhase, triggerCutoff, completeDay,
    fundHoldings, getNavPerToken, getFundTotalSupply,
    triggerAnimation,
    setTokenPriceFlash, setTokenSupplyFlash, setProjectedTokenSupply,
    setAnimationEvents,
  } = useApp();

  const [step, setStep]               = useState(0); // 0 = not started, 1–7 = wizard steps
  const [ordersSettled, setOrdersSettled] = useState(false);
  const [tradesExecuted, setTradesExecuted] = useState(false);
  const [executionDetails, setExecutionDetails] = useState(null);
  const [savedNetting, setSavedNetting]     = useState(null); // computed at step 5, used at 6+7

  // Snapshot of prices taken BEFORE triggerCutoff updates stockPrices.
  // We store this locally so step 2 always shows the correct "before → after" delta,
  // regardless of React's batched state update timing.
  const [preCutoffPrices, setPreCutoffPrices] = useState({});

  const hasPending = pendingSubscriptions.length > 0 || pendingRedemptions.length > 0;

  // Reset wizard state when a new day starts
  const startWizard = () => {
    // Capture current prices before triggerCutoff overwrites stockPrices
    setPreCutoffPrices({ ...stockPrices });
    triggerCutoff(currentDay);
    setStep(1);
    setOrdersSettled(false);
    setTradesExecuted(false);
    setExecutionDetails(null);
    setSavedNetting(null);
  };

  // Pre-compute netting at step 5 — must happen BEFORE processNavStrike clears pendingCash.
  // Net cash per fund = subscription USDC (in pendingCash) minus EOD-priced redemption cash.
  // Redemptions are NOT pre-deducted from pendingCash at order time (forward pricing), so we
  // compute their cash impact here using the live EOD navPerToken.
  const computeNetting = () => {
    const needs = {};
    stocks.forEach(stock => {
      needs[stock] = {};
      funds.forEach(fund => {
        // Subscription cash already sitting in pool for this fund
        let cash = pendingCash[fund.symbol] || 0;
        // Subtract redemption cash: shares × EOD token price = cash the fund must raise
        pendingRedemptions
          .filter(r => r.fund === fund.symbol)
          .forEach(r => { cash -= r.shares * getNavPerToken(fund.symbol); });
        const delta = (cash * (fund.weights[stock] || 0) / 100) / (stockPrices[stock] || 1);
        needs[stock][fund.symbol] = parseFloat(delta.toFixed(4));
      });
    });

    const internalTransfers = [];
    const externalTrades = [];

    stocks.forEach(stock => {
      const buyers  = Object.entries(needs[stock]).filter(([, d]) => d >  0.001).map(([fund, qty]) => ({ fund, qty }));
      const sellers = Object.entries(needs[stock]).filter(([, d]) => d < -0.001).map(([fund, qty]) => ({ fund, qty: Math.abs(qty) }));

      let bi = 0, si = 0;
      while (bi < buyers.length && si < sellers.length) {
        const matchQty = Math.min(buyers[bi].qty, sellers[si].qty);
        if (matchQty > 0.001) internalTransfers.push({ stock, from: sellers[si].fund, to: buyers[bi].fund, qty: parseFloat(matchQty.toFixed(4)) });
        buyers[bi].qty  -= matchQty;
        sellers[si].qty -= matchQty;
        if (buyers[bi].qty  < 0.001) bi++;
        if (sellers[si].qty < 0.001) si++;
      }
      buyers.forEach(b  => { if (b.qty  > 0.001) externalTrades.push({ stock, action: 'BUY',  qty: parseFloat(b.qty.toFixed(4)) }); });
      sellers.forEach(s => { if (s.qty  > 0.001) externalTrades.push({ stock, action: 'SELL', qty: parseFloat(s.qty.toFixed(4)) }); });
    });

    // Build per-fund breakdown for executeExternalTrades
    const fundBreakdown = funds.map(fund => {
      const fNeeds = {};
      stocks.forEach(stock => { if (Math.abs(needs[stock][fund.symbol] || 0) > 0.001) fNeeds[stock] = needs[stock][fund.symbol]; });
      const internalFilled = {};
      internalTransfers.forEach(t => {
        if (t.to   === fund.symbol) internalFilled[t.stock] = (internalFilled[t.stock] || 0) + t.qty;
        if (t.from === fund.symbol) internalFilled[t.stock] = (internalFilled[t.stock] || 0) - t.qty;
      });
      const externalNeeded = {};
      Object.entries(fNeeds).forEach(([stock, qty]) => {
        const remaining = qty - (internalFilled[stock] || 0);
        if (Math.abs(remaining) > 0.001) externalNeeded[stock] = parseFloat(remaining.toFixed(4));
      });
      return { symbol: fund.symbol, needs: fNeeds, internalFilled, externalNeeded };
    });

    // Use share counts (not $ values) for the netting summary display
    const intShares = internalTransfers.reduce((s, t) => s + t.qty, 0);
    const extShares = externalTrades.reduce((s, t)    => s + t.qty, 0);
    const totalShares = intShares + extShares;

    return { internalTransfers, externalTrades, fundBreakdown, intShares, extShares,
      savings: totalShares > 0 ? ((intShares / totalShares) * 100).toFixed(1) : '0.0' };
  };

  // ---- Render: pre-cutoff (trading phase) ----
  if (dayPhase === 'trading' || step === 0) {
    return (
      <div className="terminal-panel flex flex-col h-full overflow-y-auto" style={{ minHeight: 0 }}>
        <div style={{ fontSize: '0.75rem', color: '#3152b8', marginBottom: '0.5rem' }}>
          &gt; DEALING_CUTOFF_ENGINE — DAY {currentDay}
        </div>
        {hasPending ? (
          <div style={{ fontSize: '0.7rem', color: '#ffaa00', marginBottom: '0.75rem' }}>
            {pendingSubscriptions.length} pending subscriptions · {pendingRedemptions.length} pending redemptions
          </div>
        ) : (
          <div style={{ fontSize: '0.7rem', color: '#3152b8', marginBottom: '0.75rem' }}>
            No pending orders — load Day {currentDay} orders from the header first
          </div>
        )}
        <button onClick={startWizard} disabled={!hasPending}
          className="terminal-button-warning w-full py-2 rounded" style={{ fontSize: '0.8rem', fontWeight: 'bold' }}>
          {hasPending ? `[TRIGGER DAY ${currentDay} DEALING CUTOFF]` : '[AWAITING ORDERS]'}
        </button>
      </div>
    );
  }

  // ---- Render: all done ----
  if (dayPhase === 'complete') {
    return (
      <div className="terminal-panel flex flex-col h-full overflow-y-auto" style={{ minHeight: 0 }}>
        <div style={{ fontSize: '0.75rem', color: '#22cc44', marginBottom: '0.5rem' }}>&gt; DEMO COMPLETE</div>
        <div style={{ fontSize: '0.7rem', color: '#4169e1' }}>All 3 days settled. Genesis netting demonstrated.</div>
      </div>
    );
  }

  // ---- Render: 7-step wizard ----
  return (
    <div className="terminal-panel flex flex-col h-full overflow-y-auto" style={{ minHeight: 0 }}>
      {/* Progress bar */}
      <div style={{ fontSize: '0.65rem', color: '#3152b8', marginBottom: '0.5rem', display: 'flex', gap: '0.3rem', flexWrap: 'wrap' }}>
        {['FREEZE', 'PRICES', 'NAV', 'MINT/BURN', 'NEEDS', 'NETTING', 'EXECUTE'].map((label, i) => (
          <span key={label} style={{ color: step > i ? '#22cc44' : step === i + 1 ? '#ffaa00' : '#1a2a4a', fontWeight: step === i + 1 ? 'bold' : 'normal' }}>
            {step > i ? '✓' : `${i + 1}`}.{label}
          </span>
        ))}
      </div>

      <div className="step-panel flex-1 overflow-y-auto space-y-2" style={{ fontSize: '0.65rem', minHeight: 0 }}>
        <WizardContent
          step={step} setStep={setStep}
          funds={funds} stocks={stocks} stockPrices={stockPrices} prevStockPrices={preCutoffPrices}
          pendingSubscriptions={pendingSubscriptions} pendingRedemptions={pendingRedemptions}
          pendingCash={pendingCash} fundHoldings={fundHoldings}
          getNavPerToken={getNavPerToken} getFundTotalSupply={getFundTotalSupply}
          computeNetting={computeNetting} savedNetting={savedNetting} setSavedNetting={setSavedNetting}
          ordersSettled={ordersSettled} setOrdersSettled={setOrdersSettled}
          tradesExecuted={tradesExecuted} setTradesExecuted={setTradesExecuted}
          executionDetails={executionDetails} setExecutionDetails={setExecutionDetails}
          processNavStrike={processNavStrike}
          applyInternalNetting={applyInternalNetting} executeExternalTrades={executeExternalTrades}
          setRebalanceNeeds={setRebalanceNeeds}
          currentDay={currentDay} completeDay={completeDay}
          setTokenPriceFlash={setTokenPriceFlash} setTokenSupplyFlash={setTokenSupplyFlash}
          setProjectedTokenSupply={setProjectedTokenSupply}
          setAnimationEvents={setAnimationEvents}
        />
      </div>
    </div>
  );
}

// ---- Individual wizard step content ----
function WizardContent({ step, setStep, funds, stocks, stockPrices, prevStockPrices,
  pendingSubscriptions, pendingRedemptions, pendingCash, fundHoldings,
  getNavPerToken, getFundTotalSupply, computeNetting,
  savedNetting, setSavedNetting, ordersSettled, setOrdersSettled,
  tradesExecuted, setTradesExecuted, executionDetails, setExecutionDetails,
  processNavStrike, applyInternalNetting, executeExternalTrades,
  setRebalanceNeeds, currentDay, completeDay,
  setTokenPriceFlash, setTokenSupplyFlash, setProjectedTokenSupply,
  setAnimationEvents }) {

  const Next = ({ label = 'NEXT STEP →', disabled = false, onClick }) => (
    <button onClick={onClick || (() => setStep(s => s + 1))} disabled={disabled}
      className="terminal-button-warning w-full py-1.5 rounded mt-2" style={{ fontSize: '0.7rem', fontWeight: 'bold' }}>
      [{label}]
    </button>
  );

  // STEP 1 — Freeze order queue
  if (step === 1) return (
    <div>
      <div style={{ color: '#ffaa00', fontWeight: 'bold', marginBottom: '0.4rem' }}>STEP 1: ORDER QUEUE FROZEN</div>
      <div style={{ color: '#3152b8', marginBottom: '0.5rem' }}>No new orders accepted. Settling:</div>
      {pendingSubscriptions.map(s => (
        <div key={s.id} style={{ color: '#22cc44' }}>SUB  {s.actor} → {s.fund}  ${s.amount.toLocaleString()}</div>
      ))}
      {pendingRedemptions.map(r => (
        <div key={r.id} style={{ color: '#ff3333' }}>RED  {r.actor} ← {r.fund}  {r.shares} shares</div>
      ))}
      <Next label="FETCH PRICES FROM ORACLE →" onClick={() => {
        // Animate oracle → pool to show price data flowing into the pool
        const now = Date.now();
        setAnimationEvents([{ id: now, from: 'oracle', to: 'pool', type: 'priceUpdate', ts: now }]);
        setStep(s => s + 1);
      }} />
    </div>
  );

  // STEP 2 — EOD price update
  if (step === 2) return (
    <div>
      <div style={{ color: '#ffaa00', fontWeight: 'bold', marginBottom: '0.4rem' }}>STEP 2: EOD PRICE UPDATE</div>
      <div style={{ color: '#3152b8', marginBottom: '0.4rem' }}>Oracle publishes end-of-day prices:</div>
      {stocks.map(stock => {
        const prev = prevStockPrices[stock] || 0;
        const curr = stockPrices[stock] || 0;
        const delta = curr - prev;
        const pct = prev > 0 ? ((delta / prev) * 100).toFixed(1) : '0.0';
        return (
          <div key={stock} className="flex justify-between" style={{ color: '#4169e1', marginBottom: '0.15rem' }}>
            <span>{stock}</span>
            <span style={{ color: '#3152b8' }}>${prev} →</span>
            <span style={{ color: delta > 0 ? '#22cc44' : delta < 0 ? '#ff3333' : '#4169e1', fontWeight: 'bold' }}>
              ${curr} ({delta >= 0 ? '+' : ''}{pct}%)
            </span>
          </div>
        );
      })}
      <Next label="CALCULATE FUND NAV →" onClick={() => {
        // Glow all three fund nodes to signal NAV is being struck across the pool
        const now = Date.now();
        setAnimationEvents([
          { id: now,     from: 'gfa', to: 'gfa', type: 'navStrike', ts: now },
          { id: now + 1, from: 'gfb', to: 'gfb', type: 'navStrike', ts: now },
          { id: now + 2, from: 'gfc', to: 'gfc', type: 'navStrike', ts: now },
        ]);
        setStep(s => s + 1);
      }} />
    </div>
  );

  // STEP 3 — NAV calculation
  if (step === 3) return (
    <div>
      <div style={{ color: '#ffaa00', fontWeight: 'bold', marginBottom: '0.4rem' }}>STEP 3: NAV CALCULATION</div>
      {funds.map(fund => {
        const holdings = fundHoldings[fund.symbol] || {};
        const nav = Object.entries(holdings).reduce((s, [st, qty]) => s + qty * (stockPrices[st] || 0), 0);
        const supply = getFundTotalSupply(fund.symbol);
        const navPerToken = supply > 0 ? nav / supply : 100;
        return (
          <div key={fund.symbol} className="border p-1.5 rounded mb-1.5" style={{ borderColor: '#1a2a4a' }}>
            <div style={{ color: '#4169e1', fontWeight: 'bold' }}>{fund.symbol}</div>
            {Object.entries(holdings).filter(([, q]) => q > 0.001).map(([stock, qty]) => (
              <div key={stock} style={{ color: '#3152b8', paddingLeft: '0.5rem' }}>
                {qty.toFixed(2)} {stock} × ${stockPrices[stock]} = ${(qty * stockPrices[stock]).toLocaleString(undefined, { maximumFractionDigits: 0 })}
              </div>
            ))}
            <div style={{ color: '#22cc44', borderTop: '1px solid #1a2a4a', marginTop: '0.25rem', paddingTop: '0.25rem' }}>
              NAV ${nav.toLocaleString(undefined, { maximumFractionDigits: 0 })} ÷ {supply.toFixed(1)} tokens = <strong>${navPerToken.toFixed(2)}/token</strong>
            </div>
          </div>
        );
      })}
      <Next label="MINT & BURN TOKENS" onClick={() => {
        // 1. Snapshot old prices for AUM + TOKEN PRICE strikethrough in FUND_OVERVIEW
        const oldPrices = {};
        funds.forEach(f => {
          const holdings = fundHoldings[f.symbol] || {};
          const oldNav   = Object.entries(holdings)
            .reduce((sum, [st, qty]) => sum + qty * (prevStockPrices[st] || 0), 0);
          const supply   = getFundTotalSupply(f.symbol);
          oldPrices[f.symbol] = supply > 0 ? oldNav / supply : 0;
        });
        setTokenPriceFlash(oldPrices);

        // 2. Snapshot old supplies + pre-compute projected new supplies for TOKEN SUPPLY strikethrough
        const oldSupplies = {};
        const newSupplies = {};
        funds.forEach(f => {
          const currentSupply = getFundTotalSupply(f.symbol);
          const navPerToken   = getNavPerToken(f.symbol);
          const minted = pendingSubscriptions
            .filter(s => s.fund === f.symbol)
            .reduce((sum, s) => sum + s.amount / navPerToken, 0);
          const burned = pendingRedemptions
            .filter(r => r.fund === f.symbol)
            .reduce((sum, r) => sum + r.shares, 0);
          oldSupplies[f.symbol] = currentSupply;
          newSupplies[f.symbol] = currentSupply + minted - burned;
        });
        setTokenSupplyFlash(oldSupplies);
        setProjectedTokenSupply(newSupplies);

        // 3. Compute netting BEFORE processNavStrike clears pendingCash
        const netting = computeNetting();
        setSavedNetting(netting);

        // 4. Settle on-chain (mints/burns, clears pending orders)
        processNavStrike(netting);
        setOrdersSettled(true);

        // 5. Store rebalance needs so AssetPoolPanel can display them after pendingCash is cleared
        const needs = {};
        netting.fundBreakdown.forEach(fb => { needs[fb.symbol] = { ...fb.needs }; });
        setRebalanceNeeds(needs);

        // Skip the old separate step 4 and go directly to INTERNAL NETTING
        setStep(5);
      }} />
    </div>
  );

  // STEP 4 — skipped (logic merged into MINT & BURN TOKENS button at step 3)

  // STEP 5 — Internal netting: show which stock transfers happen between funds,
  // then execute them with one button so AssetPoolPanel shows the residual needs.
  if (step === 5 && savedNetting) return (
    <div>
      <div style={{ color: '#ffaa00', fontWeight: 'bold', marginBottom: '0.4rem' }}>STEP 5: INTERNAL NETTING</div>

      {/* Per-fund breakdown of total rebalance needs */}
      {savedNetting.fundBreakdown.map(fb => (
        <div key={fb.symbol} className="border p-1.5 rounded mb-1.5" style={{ borderColor: '#1a2a4a' }}>
          <div style={{ color: '#4169e1', fontWeight: 'bold' }}>{fb.symbol}</div>
          {Object.keys(fb.needs).length === 0
            ? <div style={{ color: '#3152b8', paddingLeft: '0.5rem' }}>No rebalancing needed</div>
            : Object.entries(fb.needs).map(([stock, qty]) => (
              <div key={stock} style={{ color: qty > 0 ? '#22cc44' : '#ff3333', paddingLeft: '0.5rem' }}>
                {qty > 0 ? 'NEED +' : 'RELEASE '}{Math.abs(qty).toFixed(4)} {stock}
              </div>
            ))}
        </div>
      ))}

      {/* Internal transfers that can be matched without going to a broker */}
      {savedNetting.internalTransfers.length === 0
        ? <div style={{ color: '#3152b8', marginBottom: '0.5rem' }}>No internal transfers — all needs go to market</div>
        : savedNetting.internalTransfers.map((t, i) => (
          <div key={i} style={{ color: '#aa44ff', marginBottom: '0.2rem' }}>
            {t.from} → {t.to}: {t.qty.toFixed(4)} {t.stock}
            <span style={{ color: '#3152b8' }}> (${(t.qty * stockPrices[t.stock]).toFixed(0)} — no broker fee)</span>
          </div>
        ))}

      <div style={{ borderTop: '1px solid #1a2a4a', marginTop: '0.5rem', paddingTop: '0.4rem', marginBottom: '0.4rem' }}>
        <div style={{ color: '#22cc44' }}>Internal netting possible: {savedNetting.intShares.toFixed(2)} shares</div>
        <div style={{ color: '#ffaa00' }}>External netting required: {savedNetting.extShares.toFixed(2)} shares</div>
        <div style={{ color: '#4169e1', fontWeight: 'bold' }}>Savings: {savedNetting.savings}% routed internally</div>
      </div>

      {/* Single INTERNAL NETTING action — applies transfers to fundHoldings and
          decrements rebalanceNeeds so AssetPoolPanel shows what's still outstanding */}
      <Next label="INTERNAL NETTING" onClick={() => {
        applyInternalNetting(savedNetting.internalTransfers);
        setStep(7);
      }} />
    </div>
  );

  // STEP 7 — Execute external trades (step 6 merged above; step numbers kept for state compat)
  if (step === 7 && savedNetting) return (
    <div>
      <div style={{ color: '#ffaa00', fontWeight: 'bold', marginBottom: '0.4rem' }}>STEP 7: EXECUTE EXTERNAL TRADES</div>
      {savedNetting.externalTrades.length === 0
        ? <div style={{ color: '#22cc44', marginBottom: '0.5rem' }}>All needs met internally — no external trades needed!</div>
        : savedNetting.externalTrades.map((t, i) => (
          <div key={i} style={{ color: t.action === 'BUY' ? '#ffcc00' : '#ff3333', marginBottom: '0.2rem' }}>
            {t.action} {t.qty.toFixed(4)} {t.stock} @ ${stockPrices[t.stock]} = ${(t.qty * stockPrices[t.stock]).toFixed(0)}
          </div>
        ))}
      {!tradesExecuted ? (
        <Next label="EXECUTE EXTERNAL TRADES" onClick={() => {
          const details = executeExternalTrades(savedNetting);
          setExecutionDetails(details);
          setTradesExecuted(true);
        }} />
      ) : (
        <div>
          <div style={{ color: '#22cc44', margin: '0.4rem 0' }}>✓ External trades executed — holdings updated</div>
          <button onClick={() => completeDay(currentDay)}
            className="terminal-button-success w-full py-1.5 rounded" style={{ fontSize: '0.7rem', fontWeight: 'bold' }}>
            {currentDay < 3 ? `[COMPLETE DAY ${currentDay} → START DAY ${currentDay + 1}]` : '[COMPLETE DEMO]'}
          </button>
        </div>
      )}
    </div>
  );

  // Fallback while state catches up
  return <div style={{ color: '#3152b8' }}>Loading step {step}...</div>;
}
