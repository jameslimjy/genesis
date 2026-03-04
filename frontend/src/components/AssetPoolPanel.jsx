import { useApp } from '../context/AppContext';

// AssetPoolPanel — Central asset pool overview for the fund manager
// Shows: total pool holdings, per-fund allocation split, and pending rebalance needs
export default function AssetPoolPanel() {
  const {
    funds, stocks, stockPrices, pendingCash, pendingRedemptions, poolCash,
    fundHoldings, getNavPerToken, rebalanceNeeds,
  } = useApp();

  // Compute total pool holdings by summing each stock across all funds
  const poolTotals = {};
  stocks.forEach(stock => {
    poolTotals[stock] = funds.reduce((sum, f) => sum + ((fundHoldings[f.symbol] || {})[stock] || 0), 0);
  });

  // pendingNeeds is derived from two sources:
  //   (a) BEFORE mint/burn: computed live from pendingCash + pendingRedemptions
  //   (b) AFTER mint/burn:  read from rebalanceNeeds context state (set by wizard, decremented
  //       by applyInternalNetting, cleared by executeExternalTrades)
  // Using (b) when available ensures the display survives pendingCash being cleared.
  const pendingNeeds = {};
  if (rebalanceNeeds) {
    // Use the stored rebalance needs (already reflects any internal netting applied)
    funds.forEach(fund => {
      pendingNeeds[fund.symbol] = { ...(rebalanceNeeds[fund.symbol] || {}) };
    });
  } else {
    // Compute live from pending orders (trading phase, before mint/burn)
    funds.forEach(fund => {
      const subCash    = pendingCash[fund.symbol] || 0;
      const navPerToken = getNavPerToken(fund.symbol);
      const redShares  = pendingRedemptions
        .filter(r => r.fund === fund.symbol)
        .reduce((sum, r) => sum + r.shares, 0);
      const redCash = redShares * navPerToken;

      pendingNeeds[fund.symbol] = {};
      stocks.forEach(stock => {
        const need = ((subCash - redCash) * ((fund.weights[stock] || 0) / 100)) / (stockPrices[stock] || 1);
        pendingNeeds[fund.symbol][stock] = parseFloat(need.toFixed(4));
      });
    });
  }

  // Total pool value across all stocks
  const totalPoolValue = stocks.reduce(
    (sum, s) => sum + (poolTotals[s] || 0) * stockPrices[s], 0
  );

  // Check if any pending needs exist
  const hasPendingNeeds = stocks.some(stock =>
    funds.some(f => Math.abs(pendingNeeds[f.symbol]?.[stock] || 0) > 0.001)
  );

  return (
    <div className="terminal-panel flex flex-col h-full overflow-y-auto" style={{ minHeight: 0 }}>
      <div style={{ fontSize: '0.75rem', color: '#3152b8', marginBottom: '0.5rem' }}>
        &gt; CENTRAL_ASSET_POOL
      </div>

      {/* Pool summary: USDC + total value */}
      <div style={{ fontSize: '0.65rem', marginBottom: '0.5rem' }}>
        <span style={{ color: '#3152b8' }}>POOL_USDC: </span>
        <span style={{ color: '#4169e1' }}>${poolCash.toLocaleString()}</span>
        <span style={{ color: '#3152b8', marginLeft: '1rem' }}>TOTAL_VALUE: </span>
        <span style={{ color: '#4169e1', fontWeight: 'bold' }}>
          ${totalPoolValue.toLocaleString()}
        </span>
      </div>

      {/* Stock holdings table — shows pool totals and per-fund allocation split */}
      <div style={{ fontSize: '0.65rem' }}>
        <div style={{ fontWeight: 'bold', color: '#3152b8', marginBottom: '0.25rem' }}>
          HOLDINGS &amp; FUND SPLIT
        </div>
        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
          <thead>
            <tr style={{ borderBottom: '1px solid #1a2a4a' }}>
              <th style={{ color: '#3152b8', textAlign: 'left', padding: '0.25rem 0' }}>Stock</th>
              <th style={{ color: '#3152b8', textAlign: 'right' }}>Pool</th>
              {funds.map(f => (
                <th key={f.symbol} style={{ color: '#3152b8', textAlign: 'right' }}>{f.symbol}</th>
              ))}
              <th style={{ color: '#3152b8', textAlign: 'right' }}>Value</th>
            </tr>
          </thead>
          <tbody>
            {stocks.map(stock => (
              <tr key={stock} style={{ borderBottom: '1px solid rgba(26,42,74,0.3)' }}>
                <td style={{ color: '#4169e1', padding: '0.2rem 0' }}>{stock}</td>
                <td style={{ color: '#4169e1', textAlign: 'right' }}>
                  {poolTotals[stock]?.toFixed(2)}
                </td>
                {funds.map(f => (
                  <td key={f.symbol} style={{ color: '#3152b8', textAlign: 'right' }}>
                    {((fundHoldings[f.symbol] || {})[stock] || 0).toFixed(2)}
                  </td>
                ))}
                <td style={{ color: '#4169e1', textAlign: 'right' }}>
                  ${((poolTotals[stock] || 0) * stockPrices[stock]).toLocaleString()}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Pending rebalance needs — additional stocks to buy/sell per fund */}
      <div style={{ fontSize: '0.65rem', marginTop: '0.75rem' }}>
        <div style={{ fontWeight: 'bold', color: '#3152b8', marginBottom: '0.25rem' }}>
          PENDING REBALANCE NEEDS (from subs/redemptions)
        </div>
        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
          <thead>
            <tr style={{ borderBottom: '1px solid #1a2a4a' }}>
              <th style={{ color: '#3152b8', textAlign: 'left', padding: '0.25rem 0' }}>Stock</th>
              {funds.map(f => (
                <th key={f.symbol} style={{ color: '#3152b8', textAlign: 'right' }}>{f.symbol}</th>
              ))}
              <th style={{ color: '#3152b8', textAlign: 'right' }}>Net</th>
            </tr>
          </thead>
          <tbody>
            {stocks.map(stock => {
              const netNeed = funds.reduce(
                (sum, f) => sum + (pendingNeeds[f.symbol]?.[stock] || 0), 0
              );
              const hasNeed = funds.some(
                f => Math.abs(pendingNeeds[f.symbol]?.[stock] || 0) > 0.001
              );
              if (!hasNeed) return null;
              return (
                <tr key={stock} style={{ borderBottom: '1px solid rgba(26,42,74,0.3)' }}>
                  <td style={{ color: '#4169e1', padding: '0.2rem 0' }}>{stock}</td>
                  {funds.map(f => {
                    const need = pendingNeeds[f.symbol]?.[stock] || 0;
                    return (
                      <td key={f.symbol} style={{
                        textAlign: 'right',
                        color: need > 0 ? '#22cc44' : need < 0 ? '#ff3333' : '#3152b8',
                      }}>
                        {need > 0 ? '+' : ''}{need.toFixed(2)}
                      </td>
                    );
                  })}
                  <td style={{
                    textAlign: 'right', fontWeight: 'bold',
                    color: netNeed > 0 ? '#22cc44' : netNeed < 0 ? '#ff3333' : '#3152b8',
                  }}>
                    {netNeed > 0 ? '+' : ''}{netNeed.toFixed(2)}
                  </td>
                </tr>
              );
            })}

            {/* Show message when no pending needs exist */}
            {!hasPendingNeeds && (
              <tr>
                <td
                  colSpan={funds.length + 2}
                  style={{ color: '#3152b8', padding: '0.25rem 0', textAlign: 'center' }}
                >
                  NO_PENDING_NEEDS — All settled
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
