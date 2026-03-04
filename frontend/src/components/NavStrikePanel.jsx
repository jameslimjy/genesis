import { useState } from 'react';
import { useApp } from '../context/AppContext';

// NavStrikePanel — End-of-day NAV strike engine with cross-fund netting calculation.
// 1. Calculates internal netting (stock transfers between funds).
// 2. Determines residual external trades.
// 3. Settles all pending subscriptions/redemptions at forward price.
export default function NavStrikePanel() {
  const {
    funds, stocks, stockPrices, pendingCash,
    pendingSubscriptions, pendingRedemptions,
    processNavStrike, executeExternalTrades,
  } = useApp();
  const [loading, setLoading] = useState(false);
  const [report, setReport] = useState(null);
  const [executionDetails, setExecutionDetails] = useState(null);

  // Enable the button if there are any pending orders to settle
  const hasPendingOrders = pendingSubscriptions.length > 0 || pendingRedemptions.length > 0;

  // Core netting algorithm: match buy/sell needs across funds for each stock
  const calculateNetting = () => {
    // Step 1: Compute each fund's pending stock needs from unresolved cash
    const needs = {};
    stocks.forEach(stock => {
      needs[stock] = {};
      funds.forEach(fund => {
        const cash = pendingCash[fund.symbol] || 0;
        const delta = (cash * (fund.weights[stock] || 0) / 100) / (stockPrices[stock] || 1);
        needs[stock][fund.symbol] = parseFloat(delta.toFixed(4));
      });
    });

    // Step 2: For each stock, greedily match buyers with sellers internally
    const internalTransfers = [];
    const externalTrades = [];

    stocks.forEach(stock => {
      const buyers = [];
      const sellers = [];

      Object.entries(needs[stock]).forEach(([fund, delta]) => {
        if (delta > 0.001) buyers.push({ fund, qty: delta });
        else if (delta < -0.001) sellers.push({ fund, qty: Math.abs(delta) });
      });

      // Greedy internal matching — pair buyers with sellers
      let bi = 0, si = 0;
      while (bi < buyers.length && si < sellers.length) {
        const matchQty = Math.min(buyers[bi].qty, sellers[si].qty);
        if (matchQty > 0.001) {
          internalTransfers.push({
            stock, from: sellers[si].fund, to: buyers[bi].fund,
            qty: parseFloat(matchQty.toFixed(4)),
          });
        }
        buyers[bi].qty -= matchQty;
        sellers[si].qty -= matchQty;
        if (buyers[bi].qty < 0.001) bi++;
        if (sellers[si].qty < 0.001) si++;
      }

      // Remaining unmatched needs → external market trades
      buyers.forEach(b => {
        if (b.qty > 0.001) externalTrades.push({ stock, action: 'BUY', qty: parseFloat(b.qty.toFixed(4)) });
      });
      sellers.forEach(s => {
        if (s.qty > 0.001) externalTrades.push({ stock, action: 'SELL', qty: parseFloat(s.qty.toFixed(4)) });
      });
    });

    return { internalTransfers, externalTrades };
  };

  // Trigger NAV strike: calculate netting, settle pending orders, show report
  const handleNavStrike = () => {
    setLoading(true);
    setTimeout(() => {
      // 1. Calculate netting BEFORE clearing pending cash
      const nettingResult = calculateNetting();
      const intValue = nettingResult.internalTransfers.reduce(
        (s, t) => s + t.qty * (stockPrices[t.stock] || 0), 0
      );
      const extValue = nettingResult.externalTrades.reduce(
        (s, t) => s + t.qty * (stockPrices[t.stock] || 0), 0
      );
      const total = intValue + extValue;

      // 2. Settle all pending orders at forward price (mints tokens, pays USDC)
      const subsCount = pendingSubscriptions.length;
      const redsCount = pendingRedemptions.length;
      processNavStrike(nettingResult);

      // 3. Calculate fund-by-fund breakdown
      const fundBreakdown = funds.map(fund => {
        const needs = {};
        stocks.forEach(stock => {
          const cash = pendingCash[fund.symbol] || 0;
          const delta = (cash * (fund.weights[stock] || 0) / 100) / (stockPrices[stock] || 1);
          if (Math.abs(delta) > 0.001) {
            needs[stock] = parseFloat(delta.toFixed(4));
          }
        });

        // Calculate what was fulfilled by internal netting
        const internalFilled = {};
        nettingResult.internalTransfers.forEach(t => {
          if (t.to === fund.symbol) {
            internalFilled[t.stock] = (internalFilled[t.stock] || 0) + t.qty;
          }
          if (t.from === fund.symbol) {
            internalFilled[t.stock] = (internalFilled[t.stock] || 0) - t.qty;
          }
        });

        // Calculate what still needs external trades
        const externalNeeded = {};
        Object.entries(needs).forEach(([stock, qty]) => {
          const filled = internalFilled[stock] || 0;
          const remaining = qty - filled;
          if (Math.abs(remaining) > 0.001) {
            externalNeeded[stock] = parseFloat(remaining.toFixed(4));
          }
        });

        return {
          symbol: fund.symbol,
          needs,
          internalFilled,
          externalNeeded,
        };
      });

      // 4. Build report for display
      setReport({
        ...nettingResult,
        internalValue: intValue,
        externalValue: extValue,
        savings: total > 0 ? ((intValue / total) * 100).toFixed(1) : '0.0',
        subsSettled: subsCount,
        redsSettled: redsCount,
        fundBreakdown,
        tradesExecuted: false,
      });

      setLoading(false);
    }, 1500);
  };

  // Execute external trades - simulates traders purchasing required stocks
  const handleExecuteTrades = () => {
    setLoading(true);
    setTimeout(() => {
      // Execute trades and get detailed results
      const details = executeExternalTrades(report);
      setExecutionDetails(details);
      
      // Update the report to show trades were executed
      setReport({ ...report, tradesExecuted: true });
      setLoading(false);
    }, 2000);
  };

  return (
    <div className="terminal-panel flex flex-col h-full overflow-y-auto" style={{ minHeight: 0 }}>
      <div style={{ fontSize: '0.75rem', color: '#3152b8', marginBottom: '0.5rem' }}>
        &gt; NAV_STRIKE_ENGINE
      </div>

      {/* Pending orders summary */}
      {hasPendingOrders && (
        <div style={{ fontSize: '0.7rem', color: '#ffaa00', marginBottom: '0.5rem' }}>
          {pendingSubscriptions.length} pending subs, {pendingRedemptions.length} pending reds
        </div>
      )}

      {/* Strike trigger button */}
      <button
        onClick={handleNavStrike}
        disabled={loading || !hasPendingOrders}
        className="terminal-button-warning w-full py-2 rounded mb-3"
        style={{ fontSize: '0.85rem', fontWeight: 'bold' }}
      >
        {loading ? '[CALCULATING...]' : hasPendingOrders ? '[TRIGGER NAV STRIKE]' : '[NO PENDING ORDERS]'}
      </button>

      {/* Netting report — shown after a successful strike */}
      {report && (
        <div className="space-y-2" style={{ fontSize: '0.65rem' }}>
          {/* Settlement summary */}
          <div style={{ color: '#4169e1', marginBottom: '0.5rem' }}>
            Settled: {report.subsSettled} subscriptions, {report.redsSettled} redemptions (forward price)
          </div>

          {/* Fund-by-fund breakdown */}
          {report.fundBreakdown.map(fundReport => (
            <div key={fundReport.symbol} className="border p-2 rounded space-y-1" style={{ borderColor: '#1a2a4a' }}>
              <div style={{ color: '#4169e1', fontWeight: 'bold', marginBottom: '0.25rem' }}>
                {fundReport.symbol}
              </div>

              {/* What this fund needs */}
              {Object.keys(fundReport.needs).length > 0 && (
                <div>
                  <div style={{ color: '#3152b8', fontSize: '0.6rem' }}>NEEDS:</div>
                  {Object.entries(fundReport.needs).map(([stock, qty]) => (
                    <div key={stock} style={{ color: '#4169e1', paddingLeft: '0.5rem' }}>
                      {qty > 0 ? '+' : ''}{qty} {stock}
                    </div>
                  ))}
                </div>
              )}

              {/* What was filled by internal netting */}
              {Object.keys(fundReport.internalFilled).length > 0 && (
                <div>
                  <div style={{ color: '#3152b8', fontSize: '0.6rem' }}>INTERNAL_NETTING:</div>
                  {Object.entries(fundReport.internalFilled).map(([stock, qty]) => (
                    <div key={stock} style={{ color: '#22cc44', paddingLeft: '0.5rem' }}>
                      {qty > 0 ? '+' : ''}{qty} {stock} (matched internally)
                    </div>
                  ))}
                </div>
              )}

              {/* What still needs external trades */}
              {Object.keys(fundReport.externalNeeded).length > 0 && (
                <div>
                  <div style={{ color: '#3152b8', fontSize: '0.6rem' }}>EXTERNAL_REQUIRED:</div>
                  {Object.entries(fundReport.externalNeeded).map(([stock, qty]) => (
                    <div key={stock} style={{ color: qty > 0 ? '#ffcc00' : '#ff3333', paddingLeft: '0.5rem' }}>
                      {qty > 0 ? 'BUY' : 'SELL'} {Math.abs(qty)} {stock}
                    </div>
                  ))}
                </div>
              )}

              {/* If no needs at all */}
              {Object.keys(fundReport.needs).length === 0 && (
                <div style={{ color: '#3152b8', paddingLeft: '0.5rem' }}>No rebalancing needed</div>
              )}
            </div>
          ))}

          {/* Execute trades button */}
          {!report.tradesExecuted && report.externalTrades.length > 0 && (
            <button
              onClick={handleExecuteTrades}
              disabled={loading}
              className="terminal-button-warning w-full py-2 rounded mt-2"
              style={{ fontSize: '0.8rem', fontWeight: 'bold' }}
            >
              {loading ? '[EXECUTING...]' : '[EXECUTE EXTERNAL TRADES]'}
            </button>
          )}

          {/* Success message after execution */}
          {report.tradesExecuted && executionDetails && (
            <div className="border p-2 rounded space-y-2" style={{ borderColor: '#22cc44' }}>
              <div style={{ color: '#22cc44', fontWeight: 'bold' }}>
                ✓ EXTERNAL TRADES EXECUTED SUCCESSFULLY
              </div>

              {/* Section 1: Oracle price feed (simulated) */}
              <div>
                <div style={{ color: '#3152b8', fontSize: '0.6rem', marginBottom: '0.25rem' }}>
                  ORACLE_PRICE_FEED:
                </div>
                {Object.entries(stockPrices).map(([stock, price]) => (
                  <div key={stock} style={{ color: '#4169e1', fontSize: '0.65rem', paddingLeft: '0.5rem' }}>
                    {stock}: ${price.toLocaleString()} / share
                  </div>
                ))}
              </div>

              {/* Section 2: Stocks purchased — USDC spent + quantity received */}
              {Object.keys(executionDetails.purchaseDetails).length > 0 && (
                <div>
                  <div style={{ color: '#3152b8', fontSize: '0.6rem', marginBottom: '0.25rem' }}>
                    STOCKS_PURCHASED:
                  </div>
                  {Object.entries(executionDetails.purchaseDetails).map(([stock, details]) => (
                    <div key={stock} style={{ fontSize: '0.65rem', paddingLeft: '0.5rem' }}>
                      <span style={{ color: '#22cc44' }}>
                        {details.qty.toFixed(4)} {stock}
                      </span>
                      <span style={{ color: '#3152b8' }}> @ </span>
                      <span style={{ color: '#4169e1' }}>${details.price}/share</span>
                      <span style={{ color: '#3152b8' }}> = </span>
                      <span style={{ color: '#ffcc00' }}>${details.cost.toLocaleString()} USDC</span>
                    </div>
                  ))}
                  <div style={{
                    color: '#ffcc00', fontSize: '0.65rem', paddingLeft: '0.5rem',
                    marginTop: '0.25rem', fontWeight: 'bold',
                  }}>
                    Total USDC spent: ${executionDetails.totalUsdcSpent.toLocaleString()}
                  </div>
                  <div style={{ color: '#22cc44', fontSize: '0.6rem', paddingLeft: '0.5rem' }}>
                    Pool USDC → $0 (all cash invested)
                  </div>
                </div>
              )}

              {/* Section 3: Stocks sold (if any) */}
              {executionDetails.saleDetails && Object.keys(executionDetails.saleDetails).length > 0 && (
                <div>
                  <div style={{ color: '#3152b8', fontSize: '0.6rem', marginBottom: '0.25rem' }}>
                    STOCKS_SOLD:
                  </div>
                  {Object.entries(executionDetails.saleDetails).map(([stock, details]) => (
                    <div key={stock} style={{ fontSize: '0.65rem', paddingLeft: '0.5rem' }}>
                      <span style={{ color: '#ff3333' }}>
                        {details.qty.toFixed(4)} {stock}
                      </span>
                      <span style={{ color: '#3152b8' }}> @ </span>
                      <span style={{ color: '#4169e1' }}>${details.price}/share</span>
                      <span style={{ color: '#3152b8' }}> = </span>
                      <span style={{ color: '#22cc44' }}>+${details.revenue.toLocaleString()} USDC</span>
                    </div>
                  ))}
                  <div style={{ color: '#22cc44', fontSize: '0.65rem', paddingLeft: '0.5rem', marginTop: '0.25rem' }}>
                    Total USDC received: ${executionDetails.totalUsdcReceived.toLocaleString()}
                  </div>
                </div>
              )}

              {/* Section 4: Per-fund stock assignments — how purchased stocks were distributed */}
              {executionDetails.fundAssignments && Object.keys(executionDetails.fundAssignments).length > 0 && (
                <div>
                  <div style={{ color: '#3152b8', fontSize: '0.6rem', marginBottom: '0.25rem' }}>
                    STOCK_ASSIGNMENTS_TO_FUNDS:
                  </div>
                  {Object.entries(executionDetails.purchaseDetails).map(([stock, details]) => {
                    // Show which funds received portions of this stock purchase
                    const assignments = Object.entries(executionDetails.fundAssignments)
                      .filter(([_, stocks]) => stocks[stock] && stocks[stock] > 0.001)
                      .map(([fund, stocks]) => ({ fund, qty: stocks[stock] }));
                    if (assignments.length === 0) return null;
                    return (
                      <div key={stock} style={{ paddingLeft: '0.5rem', marginBottom: '0.35rem' }}>
                        <div style={{ color: '#4169e1', fontSize: '0.65rem', fontWeight: 'bold' }}>
                          {stock} ({details.qty.toFixed(4)} purchased):
                        </div>
                        {assignments.map(a => (
                          <div key={a.fund} style={{ color: '#22cc44', fontSize: '0.6rem', paddingLeft: '0.75rem' }}>
                            → {a.fund}: {a.qty.toFixed(4)} shares (${(a.qty * details.price).toLocaleString()} USDC)
                          </div>
                        ))}
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Section 5: Final fund allocations (updated totals) */}
              <div>
                <div style={{ color: '#3152b8', fontSize: '0.6rem', marginBottom: '0.25rem' }}>
                  UPDATED_FUND_HOLDINGS:
                </div>
                {Object.entries(executionDetails.finalAllocations).map(([fundSymbol, holdings]) => (
                  <div key={fundSymbol} style={{ paddingLeft: '0.5rem', marginBottom: '0.25rem' }}>
                    <div style={{ color: '#4169e1', fontSize: '0.65rem', fontWeight: 'bold' }}>
                      {fundSymbol}:
                    </div>
                    <div style={{ color: '#4169e1', fontSize: '0.6rem', paddingLeft: '0.5rem' }}>
                      {Object.entries(holdings)
                        .filter(([_, qty]) => qty > 0.001)
                        .map(([stock, qty]) => (
                          <span key={stock}>{stock}: {qty.toFixed(2)}  </span>
                        ))}
                    </div>
                  </div>
                ))}
              </div>

              {/* Final success message */}
              <div style={{ color: '#22cc44', marginTop: '0.5rem', borderTop: '1px solid #1a2a4a', paddingTop: '0.5rem' }}>
                All required stocks purchased. Funds fully rebalanced.
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
