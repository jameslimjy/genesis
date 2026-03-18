import { useRef, useEffect } from 'react';
import { useApp } from '../context/AppContext';
import ExplorerLink from './explorer/ExplorerLink';

// TransactionLog — Displays transaction history with optional address filtering
// Pass filterAddress to show only that user's transactions; null shows all fund activity
export default function TransactionLog({ filterAddress }) {
  const { transactions } = useApp();
  const scrollContainerRef = useRef(null);

  // Filter: by user address (investor view) or show everything (fund manager view)
  const filtered = filterAddress
    ? transactions.filter(tx => tx.addr === filterAddress)
    : transactions;

  // Scroll to top when new transactions are added (newest are at the top)
  useEffect(() => {
    if (scrollContainerRef.current) {
      scrollContainerRef.current.scrollTop = 0;
    }
  }, [filtered.length]);

  // Color coding for different transaction types
  const typeColor = (type) => {
    switch (type) {
      case 'SUBSCRIBE': return '#22cc44';
      case 'REDEEM': return '#ff3333';
      case 'ONRAMP': return '#22cc44';
      case 'NAV_STRIKE': return '#ffcc00';
      case 'PENDING_SUB': return '#22cc44';
      case 'PENDING_RED': return '#ff3333';
      default: return '#4169e1';
    }
  };

  return (
    <div className="terminal-panel flex flex-col h-full overflow-hidden" style={{ minHeight: 0 }}>
      {/* Header changes based on filter mode */}
      <div style={{ fontSize: '0.75rem', color: '#3152b8', marginBottom: '0.5rem' }}>
        &gt; {filterAddress ? 'MY_TRANSACTIONS' : 'ALL_FUND_TRANSACTIONS'}
      </div>

      <div ref={scrollContainerRef} className="flex-1 overflow-y-auto space-y-1.5 pr-1" style={{ minHeight: 0 }}>
        {/* Empty state */}
        {filtered.length === 0 && (
          <div style={{ fontSize: '0.7rem', color: '#3152b8' }}>NO_TRANSACTIONS</div>
        )}

        {/* Transaction entries */}
        {filtered.map(tx => (
          <div
            key={tx.id}
            className="border p-2 rounded"
            style={{ borderColor: 'rgba(26,42,74,0.5)', fontSize: '0.7rem' }}
          >
            {/* Timestamp and type badge */}
            <div className="flex justify-between mb-0.5">
              <span style={{ color: '#3152b8' }}>{tx.ts}</span>
              <span style={{ color: typeColor(tx.type), fontWeight: 'bold' }}>
                [{tx.type}]
              </span>
            </div>
            {/* Transaction details */}
            {tx.actor && <div style={{ color: '#4169e1' }}>ACTOR: {tx.actor}</div>}
            {tx.fund && <div style={{ color: '#4169e1' }}>FUND: {tx.fund}</div>}
            {tx.amount > 0 && (
              <div style={{ color: '#4169e1' }}>AMOUNT: ${tx.amount.toLocaleString()}</div>
            )}
            {tx.details && <div style={{ color: '#3152b8' }}>{tx.details}</div>}
            {tx.txHash && (
              <div style={{ fontSize: '0.58rem', color: '#3a5a8a', marginTop: '0.2rem' }}>
                TX: <ExplorerLink type="tx" value={tx.txHash} style={{ fontSize: '0.58rem' }} />
              </div>
            )}
          </div>
        ))}

        {/* Blinking cursor at the end — terminal aesthetic */}
        <div style={{ color: '#4169e1', opacity: 0.7 }}>
          <span className="animate-cursor-blink">█</span>
        </div>
      </div>
    </div>
  );
}
