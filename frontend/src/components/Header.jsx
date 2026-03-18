import { useApp } from '../context/AppContext';

// Blockscout explorer URL (runs locally via Docker Compose)
const BLOCKSCOUT_URL = 'http://localhost';

// Header — Genesis branding, tab switcher, investor selector, and day simulation controls
export default function Header() {
  const {
    activeTab, setActiveTab,
    currentAccount, demoAccounts, switchAccount,
    currentDay, dayPhase, loadScriptedDay,
    pendingSubscriptions, pendingRedemptions,
  } = useApp();

  const totalPending = pendingSubscriptions.length + pendingRedemptions.length;
  const isTrading = dayPhase === 'trading';
  const isCutoff  = dayPhase === 'cutoff';
  const isDone    = dayPhase === 'complete';

  // Only show the load button during trading hours when there are no pending orders yet
  const canLoadOrders = isTrading && totalPending === 0 && !isDone;

  return (
    <header className="terminal-panel">
      {/*
        3-column grid: left branding (1fr) | centre tabs (auto) | right controls (1fr)
        The auto centre column is always exactly the width of the two buttons,
        so the tabs never shift when the right panel changes between tabs.
      */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr auto 1fr', alignItems: 'center' }}>

        {/* Left: branding */}
        <div>
          <h1 style={{ fontSize: '1.4rem', fontWeight: 'bold', color: '#4169e1' }}>
            &gt; GENESIS_TERMINAL
          </h1>
          <p style={{ fontSize: '0.7rem', color: '#3152b8', marginTop: '0.15rem' }}>
            Tokenized Fund Management Platform v1.0.0
          </p>
        </div>

        {/* Centre: tab navigation — always centred regardless of right-panel width */}
        <div className="flex" style={{ gap: '0.5rem' }}>
          <TabButton label="INVESTOR"     active={activeTab === 'investor'}     onClick={() => setActiveTab('investor')} />
          <TabButton label="FUND MANAGER" active={activeTab === 'fundManager'}  onClick={() => setActiveTab('fundManager')} />
          <TabButton label="EXPLORER"     active={false} onClick={() => window.open(BLOCKSCOUT_URL, '_blank')} />
        </div>

        {/* Right: context info + day controls — right-aligned inside its 1fr column */}
        <div className="flex items-center justify-end" style={{ gap: '0.75rem' }}>

          {/* Investor-only: account selector */}
          {activeTab === 'investor' && (
            <>
              <div>
                <label className="block" style={{ fontSize: '0.6rem', color: '#3152b8', marginBottom: '0.15rem' }}>
                  INVESTOR:
                </label>
                <select
                  value={currentAccount?.address || ''}
                  onChange={(e) => {
                    const key = Object.entries(demoAccounts).find(([, a]) => a.address === e.target.value)?.[0];
                    if (key) switchAccount(key);
                  }}
                  className="terminal-input px-2 py-1 rounded"
                  style={{ fontSize: '0.8rem', width: '14rem' }}
                >
                  {Object.entries(demoAccounts).map(([key, acc]) => (
                    <option key={key} value={acc.address}>
                      {acc.name} ({acc.address.slice(0, 6)}...{acc.address.slice(-4)})
                    </option>
                  ))}
                </select>
              </div>
            </>
          )}

          {/* Fund Manager only: role badge */}
          {activeTab === 'fundManager' && (
            <div className="border px-3 py-1.5 rounded" style={{ borderColor: '#1a2a4a' }}>
              <div style={{ fontSize: '0.6rem', color: '#3152b8' }}>ROLE</div>
              <div style={{ fontSize: '0.9rem', color: '#4169e1', fontWeight: 'bold' }}>FUND_MANAGER</div>
            </div>
          )}

          {/* Day phase badge */}
          {!isDone && (
            <div className="border px-3 py-1.5 rounded" style={{
              borderColor: isTrading ? '#22cc44' : isCutoff ? '#ffaa00' : '#1a2a4a',
              animation: isTrading ? 'badge-glow 2.5s ease-in-out infinite' : 'none',
            }}>
              <div style={{ fontSize: '0.6rem', color: '#3152b8' }}>DAY</div>
              <div style={{ fontSize: '0.9rem', fontWeight: 'bold', color: isTrading ? '#22cc44' : '#ffaa00' }}>
                {currentDay} · {isTrading ? 'TRADING' : 'CUTOFF'}
              </div>
            </div>
          )}

          {/* Load scripted orders button — only during trading, before any orders are queued */}
          {canLoadOrders && (
            <button
              onClick={() => loadScriptedDay(currentDay)}
              className="px-3 py-2 rounded"
              style={{
                fontSize: '0.75rem', fontWeight: 'bold', fontFamily: 'inherit', cursor: 'pointer',
                backgroundColor: '#0a0a0a', color: '#22cc44', border: '1px solid #22cc44',
              }}
            >
              [LOAD DAY {currentDay} ORDERS]
            </button>
          )}

          {/* Pending orders count badge — visible after orders are loaded */}
          {isTrading && totalPending > 0 && (
            <div className="border px-3 py-1.5 rounded" style={{ borderColor: '#ffaa00' }}>
              <div style={{ fontSize: '0.6rem', color: '#3152b8' }}>PENDING</div>
              <div style={{ fontSize: '0.9rem', color: '#ffaa00', fontWeight: 'bold' }}>
                {totalPending} orders
              </div>
            </div>
          )}

          {/* Demo complete badge */}
          {isDone && (
            <div className="border px-3 py-1.5 rounded" style={{ borderColor: '#22cc44' }}>
              <div style={{ fontSize: '0.6rem', color: '#3152b8' }}>STATUS</div>
              <div style={{ fontSize: '0.9rem', color: '#22cc44', fontWeight: 'bold' }}>DEMO COMPLETE</div>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}

// Tab button — highlighted when active, muted when inactive
function TabButton({ label, active, onClick }) {
  return (
    <button onClick={onClick} className="px-4 py-2 rounded" style={{
      fontSize: '0.85rem', fontWeight: 'bold', fontFamily: 'inherit', cursor: 'pointer',
      backgroundColor: active ? '#4169e1' : '#0a0a0a',
      color: active ? '#0a0a0a' : '#4169e1',
      border: '1px solid #4169e1',
    }}>
      [{label}]
    </button>
  );
}
