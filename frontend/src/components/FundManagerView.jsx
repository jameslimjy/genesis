import { useState, useEffect, useRef } from 'react';
import { useApp } from '../context/AppContext';
import TransactionLog from './TransactionLog';
import AssetPoolPanel from './AssetPoolPanel';
import DealingCutoffWizard from './DealingCutoffWizard';
import Minimap from './Minimap';

// Fund Manager View — Editable fund overview, asset pool, minimap, wizard, and transaction log
// Layout: 3-column grid — mirrors InvestorView proportions so the minimap aligns
//   Col 1 (1fr)  — Fund overview (row 1) + Dealing cutoff wizard (row 2)  [same width as MY_FUND_TOKENS]
//   Col 2 (2fr)  — Central asset pool (row 1) + Transaction log (row 2)   [expanded middle]
//   Col 3 (1.5fr)— Minimap spanning both rows                              [identical to investor tab]
export default function FundManagerView() {
  const { funds, tokenPriceFlash, tokenSupplyFlash } = useApp();

  // Trigger the nav-refresh animation when either:
  //   - tokenPriceFlash  transitions null → value  (Step 3: CALCULATE FUND NAV pressed)
  //   - tokenSupplyFlash transitions null → value  (Step 3: CALCULATE FUND NAV pressed)
  const [refreshing, setRefreshing] = useState(false);
  const prevPriceFlashRef  = useRef(null);
  const prevSupplyFlashRef = useRef(null);
  const triggerRefresh = () => {
    setRefreshing(true);
    const t = setTimeout(() => setRefreshing(false), 750);
    return t;
  };
  useEffect(() => {
    if (tokenPriceFlash !== null && prevPriceFlashRef.current === null) {
      const t = triggerRefresh();
      prevPriceFlashRef.current = tokenPriceFlash;
      return () => clearTimeout(t);
    }
    prevPriceFlashRef.current = tokenPriceFlash;
  }, [tokenPriceFlash]);
  useEffect(() => {
    if (tokenSupplyFlash !== null && prevSupplyFlashRef.current === null) {
      const t = triggerRefresh();
      prevSupplyFlashRef.current = tokenSupplyFlash;
      return () => clearTimeout(t);
    }
    prevSupplyFlashRef.current = tokenSupplyFlash;
  }, [tokenSupplyFlash]);

  return (
    <div style={{
      display: 'grid',
      gridTemplateColumns: '1fr 2fr 1.5fr',
      gridTemplateRows: '1fr 1fr',
      gap: '0.5rem',
      height: '100%',
    }}>
      {/* Col 1, row 1: Editable fund cards — nav-refresh animation fires after NAV calc */}
      <div className={`terminal-panel overflow-y-auto${refreshing ? ' nav-refresh' : ''}`}
           style={{ minHeight: 0 }}>
        <div style={{ fontSize: '0.75rem', color: '#3152b8', marginBottom: '0.75rem' }}>
          &gt; FUND_OVERVIEW
        </div>
        <div className="space-y-3">
          {funds.map(fund => (
            <EditableFundCard key={fund.symbol} fund={fund} />
          ))}
        </div>
      </div>

      {/* Col 2, row 1: Central asset pool (reduced from 2/3 to 1/3 width) */}
      <div style={{ minHeight: 0 }}>
        <AssetPoolPanel />
      </div>

      {/* Col 3, both rows: Minimap — matches position in investor tab */}
      <div style={{ gridColumn: 3, gridRow: 'span 2', minHeight: 0 }}>
        <Minimap />
      </div>

      {/* Col 1, row 2: Dealing cutoff wizard */}
      <div style={{ minHeight: 0 }}>
        <DealingCutoffWizard />
      </div>

      {/* Col 2, row 2: Transaction log */}
      <div style={{ minHeight: 0 }}>
        <TransactionLog filterAddress={null} />
      </div>
    </div>
  );
}

// Editable fund card — fund manager can click the pencil to edit the 1-liner description
function EditableFundCard({ fund }) {
  const {
    fundDescriptions, updateFundDescription, computeNav, fundHoldings,
    getFundTotalSupply, getNavPerToken,
    tokenPriceFlash, tokenSupplyFlash, projectedTokenSupply,
    dayPhase, prevStockPrices,  // prevStockPrices used for displayPrices freeze
  } = useApp();
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(fundDescriptions[fund.symbol]);

  // During the cutoff wizard, freeze displayed prices to pre-EOD values until the user
  // explicitly advances past Step 3 (CALCULATE FUND NAV).
  // tokenPriceFlash being set means Step 3 has been completed → reveal new prices.
  const displayPrices = (dayPhase === 'cutoff' && tokenPriceFlash === null)
    ? prevStockPrices
    : null;

  // Use dynamic fundHoldings (updated after trades) instead of static fund.holdings
  const aum        = computeNav(fundHoldings[fund.symbol] || fund.holdings, fund.cashBalance, displayPrices);
  const tokenPrice = getNavPerToken(fund.symbol, displayPrices);

  // After Step 3 ("CALCULATE FUND NAV →"), projectedTokenSupply holds the pre-computed
  // new supply (minted – burned). Use it immediately so the display updates at Step 3
  // before processNavStrike actually runs at Step 4.
  const liveSupply = getFundTotalSupply(fund.symbol);
  const supply     = projectedTokenSupply?.[fund.symbol] ?? liveSupply;

  // Old values shown with a strikethrough beside the new value during the wizard.
  // oldTokenPrice is the pre-cutoff price captured in tokenPriceFlash at the moment
  // the Step 3 button was clicked (computed from the wizard's local preCutoffPrices snapshot).
  // oldAum = oldTokenPrice × supply because at this point supply is still unchanged,
  // so oldTokenPrice × currentSupply = (oldNav / oldSupply) × oldSupply = oldNav exactly.
  const oldTokenPrice  = tokenPriceFlash?.[fund.symbol] ?? null;
  const oldTokenSupply = tokenSupplyFlash?.[fund.symbol] ?? null;
  // Use liveSupply (pre-mint/burn) for the oldAum calculation when oldTokenPrice is set
  const oldAum         = oldTokenPrice != null ? oldTokenPrice * liveSupply : null;

  // Save edited description and exit edit mode
  const saveDescription = () => {
    updateFundDescription(fund.symbol, draft);
    setEditing(false);
  };

  return (
    <div className="border p-3 rounded" style={{ borderColor: '#1a2a4a' }}>
      {/* Fund name header */}
      <div className="mb-1">
        <span style={{ fontSize: '0.85rem', color: '#4169e1', fontWeight: 'bold' }}>
          {fund.symbol} — {fund.subtitle}
        </span>
      </div>

      {/* Editable description — click pencil icon to enter edit mode */}
      {editing ? (
        <div className="flex gap-2 mb-2">
          <input
            value={draft}
            onChange={e => setDraft(e.target.value)}
            className="terminal-input flex-1 px-2 py-1 rounded"
            style={{ fontSize: '0.7rem' }}
          />
          <button onClick={saveDescription} className="terminal-button px-2 py-1 rounded"
            style={{ fontSize: '0.65rem' }}>[SAVE]</button>
          <button onClick={() => setEditing(false)}
            style={{ fontSize: '0.65rem', color: '#ff3333', cursor: 'pointer', background: 'none', border: 'none', fontFamily: 'inherit' }}>
            [X]
          </button>
        </div>
      ) : (
        <p
          onClick={() => { setDraft(fundDescriptions[fund.symbol]); setEditing(true); }}
          style={{ fontSize: '0.7rem', color: '#3152b8', cursor: 'pointer', marginBottom: '0.5rem' }}
          title="Click to edit description"
        >
          {fundDescriptions[fund.symbol]} <span style={{ color: '#4169e1' }}>✎</span>
        </p>
      )}

      {/* Weight bars — visual breakdown of target stock allocation */}
      <div className="space-y-1">
        {Object.entries(fund.weights)
          .filter(([_, w]) => w > 0)
          .map(([stock, weight]) => (
            <div key={stock} className="flex items-center gap-2" style={{ fontSize: '0.7rem' }}>
              <span style={{ color: '#3152b8', width: '3rem' }}>{stock}</span>
              <div style={{
                flex: 1, height: '0.35rem', backgroundColor: '#0a0a0a',
                borderRadius: '2px', overflow: 'hidden',
              }}>
                <div style={{
                  width: `${weight}%`, height: '100%',
                  backgroundColor: 'rgba(65, 105, 225, 0.5)',
                }} />
              </div>
              <span style={{ color: '#4169e1', width: '2rem', textAlign: 'right' }}>{weight}%</span>
            </div>
          ))}
      </div>

      {/* Stats footer — AUM, token supply, token price.
          When wizard Steps 3/4 have fired, show old value struck-through beside the new one. */}
      <div className="mt-2 pt-2 space-y-0.5" style={{ borderTop: '1px solid #1a2a4a' }}>
        {/* AUM — flash set by Step 3 (NAV Calculation) */}
        <div className="flex justify-between" style={{ fontSize: '0.65rem' }}>
          <span style={{ color: '#3152b8' }}>AUM</span>
          <span style={{ display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
            {oldAum != null && (
              <span style={{ color: '#ff6644', textDecoration: 'line-through', opacity: 0.75 }}>
                ${oldAum.toLocaleString(undefined, { maximumFractionDigits: 0 })}
              </span>
            )}
            <span style={{ color: oldAum != null ? '#22cc44' : '#4169e1', fontWeight: 'bold' }}>
              ${aum.toLocaleString(undefined, { maximumFractionDigits: 0 })}
            </span>
          </span>
        </div>

        {/* TOKEN SUPPLY — flash set by Step 4 (Mint & Burn) */}
        <div className="flex justify-between" style={{ fontSize: '0.65rem' }}>
          <span style={{ color: '#3152b8' }}>TOKEN SUPPLY</span>
          <span style={{ display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
            {oldTokenSupply != null && oldTokenSupply !== supply && (
              <span style={{ color: '#ff6644', textDecoration: 'line-through', opacity: 0.75 }}>
                {oldTokenSupply.toLocaleString(undefined, { maximumFractionDigits: 0 })}
              </span>
            )}
            <span style={{ color: oldTokenSupply != null ? '#22cc44' : '#4169e1', fontWeight: 'bold' }}>
              {supply.toLocaleString(undefined, { maximumFractionDigits: 0 })}
            </span>
          </span>
        </div>

        {/* TOKEN PRICE — flash set by Step 3 (NAV Calculation) */}
        <div className="flex justify-between" style={{ fontSize: '0.65rem' }}>
          <span style={{ color: '#3152b8' }}>TOKEN PRICE</span>
          <span style={{ display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
            {oldTokenPrice != null && (
              <span style={{ color: '#ff6644', textDecoration: 'line-through', opacity: 0.75 }}>
                ${oldTokenPrice.toFixed(2)}
              </span>
            )}
            <span style={{ color: oldTokenPrice != null ? '#22cc44' : '#4169e1', fontWeight: 'bold' }}>
              ${tokenPrice.toFixed(2)}
            </span>
          </span>
        </div>
      </div>
    </div>
  );
}
