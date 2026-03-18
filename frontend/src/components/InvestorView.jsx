import { useState } from 'react';
import { useApp } from '../context/AppContext';
import TransactionLog from './TransactionLog';
import Minimap from './Minimap';
import ExplorerLink from './explorer/ExplorerLink';

// Investor View — Portfolio overview, fund cards, subscribe/redeem, and transaction history
// Layout: 3 outer columns
//   Col 1 (span 2 rows): Portfolio + Subscribe/Redeem
//   Col 2 (row 1):       3 fund cards in inner 3-column sub-grid
//   Col 3 (span 2 rows): Minimap (where GFC used to be)
//   Col 2 (row 2):       Transaction log
export default function InvestorView() {
  const { funds, fundDescriptions, currentAccount, investorHoldings } = useApp();
  const addr = currentAccount?.address;
  const holdings = investorHoldings[addr] || {};

  return (
    <div style={{
      display: 'grid',
      gridTemplateColumns: '1fr 2fr 1.5fr',
      gridTemplateRows: '3fr 2fr',
      gap: '0.5rem',
      height: '100%',
    }}>
      {/* Col 1, both rows: Portfolio + Subscribe/Redeem */}
      <div style={{ gridColumn: 1, gridRow: 'span 2', display: 'flex', flexDirection: 'column', gap: '0.5rem', minHeight: 0 }}>
        <PortfolioPanel holdings={holdings} addr={addr} />
        <SubscribeRedeemPanel />
      </div>

      {/* Col 2, row 1: 3 fund cards squeezed into an inner 3-column grid */}
      <div style={{
        gridColumn: 2, gridRow: 1,
        display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '0.5rem',
        minHeight: 0,
      }}>
        {funds.map(fund => (
          <FundCard key={fund.symbol} fund={fund} description={fundDescriptions[fund.symbol]} />
        ))}
      </div>

      {/* Col 3, both rows: Minimap — sits where GFC used to be */}
      <div style={{ gridColumn: 3, gridRow: 'span 2', minHeight: 0 }}>
        <Minimap />
      </div>

      {/* Col 2, row 2: Transaction log */}
      <div style={{ gridColumn: 2, gridRow: 2, minHeight: 0 }}>
        <TransactionLog filterAddress={addr} />
      </div>
    </div>
  );
}

// Displays the investor's wallet: USDC, fund token holdings, total value, and pending orders
function PortfolioPanel({ holdings, addr }) {
  const { funds, pendingSubscriptions, pendingRedemptions, usdcBalances, getNavPerToken } = useApp();
  const hasHoldings = funds.some(f => (holdings[f.symbol] || 0) > 0);

  // Filter pending orders for this investor
  const mySubs = pendingSubscriptions.filter(s => s.addr === addr);
  const myReds = pendingRedemptions.filter(r => r.addr === addr);
  const hasPending = mySubs.length > 0 || myReds.length > 0;

  // Compute total wallet value: USDC + current market value of all token holdings
  const usdc = usdcBalances[addr] || 0;
  const tokenValue = funds.reduce((sum, f) => {
    const tokens = holdings[f.symbol] || 0;
    return sum + tokens * getNavPerToken(f.symbol);
  }, 0);
  const totalValue = usdc + tokenValue;

  return (
    <div className="terminal-panel overflow-y-auto" style={{ flex: '0 1 auto', minHeight: 0 }}>
      <div style={{ fontSize: '0.75rem', color: '#3152b8', marginBottom: '0.5rem' }}>
        &gt; MY_WALLET
      </div>

      {/* Wallet address — clickable link to explorer */}
      {addr && (
        <div style={{ fontSize: '0.6rem', marginBottom: '0.5rem' }}>
          <ExplorerLink type="address" value={addr} style={{ fontSize: '0.6rem' }} />
        </div>
      )}

      {/* USDC cash balance */}
      <div className="flex justify-between" style={{ fontSize: '0.75rem', marginBottom: '0.25rem' }}>
        <span style={{ color: '#3152b8' }}>USDC</span>
        <span style={{ color: '#4169e1', fontWeight: 'bold' }}>${usdc.toLocaleString()}</span>
      </div>

      {/* Fund token holdings */}
      <div className="space-y-1" style={{ marginBottom: '0.5rem' }}>
        {funds.map(f => {
          const tokens = holdings[f.symbol] || 0;
          if (tokens === 0) return null;
          const value = tokens * getNavPerToken(f.symbol);
          return (
            <div key={f.symbol} className="flex justify-between" style={{ fontSize: '0.75rem' }}>
              <span style={{ color: '#3152b8' }}>{f.symbol}</span>
              <span style={{ color: '#4169e1' }}>
                {tokens.toLocaleString()} tokens
                <span style={{ color: '#3152b8' }}> (${value.toLocaleString(undefined, { maximumFractionDigits: 0 })})</span>
              </span>
            </div>
          );
        })}
        {!hasHoldings && (
          <div style={{ fontSize: '0.75rem', color: '#3152b8' }}>NO_HOLDINGS</div>
        )}
      </div>

      {/* Total wallet value */}
      <div className="flex justify-between pt-1" style={{ borderTop: '1px solid #1a2a4a', fontSize: '0.8rem' }}>
        <span style={{ color: '#3152b8' }}>TOTAL VALUE</span>
        <span style={{ color: '#4169e1', fontWeight: 'bold' }}>
          ${totalValue.toLocaleString(undefined, { maximumFractionDigits: 0 })}
        </span>
      </div>

      {/* Pending orders — awaiting NAV strike for forward pricing settlement */}
      {hasPending && (
        <div style={{ marginTop: '0.75rem', paddingTop: '0.5rem', borderTop: '1px solid #1a2a4a' }}>
          <div style={{ fontSize: '0.75rem', color: '#ffaa00', marginBottom: '0.4rem' }}>
            &gt; PENDING_ORDERS (awaiting NAV strike)
          </div>
          {mySubs.map(s => (
            <div key={s.id} className="flex justify-between" style={{ fontSize: '0.7rem', color: '#ffaa00' }}>
              <span>SUB {s.fund}</span>
              <span>${s.amount.toLocaleString()} → ~{s.indicativeShares.toFixed(2)} tokens</span>
            </div>
          ))}
          {myReds.map(r => (
            <div key={r.id} className="flex justify-between" style={{ fontSize: '0.7rem', color: '#ffaa00' }}>
              <span>RED {r.fund}</span>
              <span>{r.shares.toLocaleString()} tokens → ~${r.indicativeUsdc.toLocaleString(undefined, { maximumFractionDigits: 0 })}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// Subscribe and redeem forms stacked vertically
function SubscribeRedeemPanel() {
  const { funds, subscribeFund, redeemFund, currentAccount, investorHoldings, usdcBalances } = useApp();
  const [subFund, setSubFund] = useState('GFA');
  const [subAmount, setSubAmount] = useState('');
  const [redFund, setRedFund] = useState('GFA');
  const [redShares, setRedShares] = useState('');

  const addr = currentAccount?.address;
  const holdings = investorHoldings[addr] || {};
  const balance = usdcBalances[addr] || 0;

  // Handle subscription — validates amount against USDC balance
  const handleSubscribe = (e) => {
    e.preventDefault();
    const amt = parseFloat(subAmount);
    if (!amt || amt <= 0 || amt > balance) return;
    subscribeFund(subFund, amt);
    setSubAmount('');
  };

  // Handle redemption — validates shares against confirmed holdings
  const handleRedeem = (e) => {
    e.preventDefault();
    const shares = parseFloat(redShares);
    const available = holdings[redFund] || 0;
    if (!shares || shares <= 0 || shares > available) return;
    redeemFund(redFund, shares);
    setRedShares('');
  };

  return (
    <div className="terminal-panel flex-1 overflow-y-auto" style={{ minHeight: 0 }}>
      {/* Subscribe form */}
      <div style={{ fontSize: '0.75rem', color: '#22cc44', marginBottom: '0.25rem' }}>&gt; SUBSCRIBE</div>
      <div style={{ fontSize: '0.65rem', color: '#ffaa00', marginBottom: '0.4rem' }}>
        Forward pricing — tokens minted at NAV strike
      </div>
      <form onSubmit={handleSubscribe} className="space-y-2 mb-4">
        <select value={subFund} onChange={e => setSubFund(e.target.value)}
          className="terminal-input w-full px-2 py-1 rounded" style={{ fontSize: '0.8rem' }}>
          {funds.map(f => (
            <option key={f.symbol} value={f.symbol}>{f.symbol} — {f.subtitle}</option>
          ))}
        </select>
        <input type="number" value={subAmount} onChange={e => setSubAmount(e.target.value)}
          placeholder="USDC amount" min="0" step="100"
          className="terminal-input w-full px-2 py-1 rounded" style={{ fontSize: '0.8rem' }} />
        <button type="submit" disabled={!subAmount}
          className="terminal-button-success w-full py-1.5 rounded" style={{ fontSize: '0.8rem' }}>
          [SUBSCRIBE]
        </button>
      </form>

      {/* Redeem form */}
      <div style={{ fontSize: '0.75rem', color: '#ff3333', marginBottom: '0.25rem' }}>&gt; REDEEM</div>
      <div style={{ fontSize: '0.65rem', color: '#ffaa00', marginBottom: '0.4rem' }}>
        Forward pricing — USDC paid at NAV strike
      </div>
      <form onSubmit={handleRedeem} className="space-y-2">
        <select value={redFund} onChange={e => setRedFund(e.target.value)}
          className="terminal-input w-full px-2 py-1 rounded" style={{ fontSize: '0.8rem' }}>
          {funds.map(f => (
            <option key={f.symbol} value={f.symbol}>
              {f.symbol} ({(holdings[f.symbol] || 0).toFixed(2)} shares)
            </option>
          ))}
        </select>
        <input type="number" value={redShares} onChange={e => setRedShares(e.target.value)}
          placeholder="Shares to redeem" min="0" step="1"
          className="terminal-input w-full px-2 py-1 rounded" style={{ fontSize: '0.8rem' }} />
        <button type="submit" disabled={!redShares}
          className="terminal-button-danger w-full py-1.5 rounded" style={{ fontSize: '0.8rem' }}>
          [REDEEM]
        </button>
      </form>
    </div>
  );
}

// Fund card — shows name, 1-liner description, stock weight bars, AUM, token supply, token price
function FundCard({ fund, description }) {
  const { computeNav, getFundTotalSupply, getNavPerToken, fundHoldings } = useApp();
  const holdings = fundHoldings[fund.symbol] || fund.holdings;
  const aum = computeNav(holdings, fund.cashBalance);
  const supply = getFundTotalSupply(fund.symbol);
  const tokenPrice = getNavPerToken(fund.symbol);

  return (
    <div className="terminal-panel flex flex-col overflow-y-auto" style={{ minHeight: 0 }}>
      {/* Fund name + subtitle */}
      <div style={{ fontSize: '0.9rem', color: '#4169e1', fontWeight: 'bold' }}>
        {fund.symbol} — {fund.subtitle}
      </div>
      {/* 1-liner description */}
      <p style={{ fontSize: '0.7rem', color: '#3152b8', margin: '0.4rem 0 0.75rem' }}>
        {description}
      </p>

      {/* Stock weight bars — visual breakdown of fund allocation */}
      <div className="space-y-1.5 flex-1">
        {Object.entries(fund.weights)
          .filter(([_, w]) => w > 0)
          .map(([stock, weight]) => (
            <div key={stock}>
              <div className="flex justify-between" style={{ fontSize: '0.7rem' }}>
                <span style={{ color: '#3152b8' }}>{stock}</span>
                <span style={{ color: '#4169e1' }}>{weight}%</span>
              </div>
              <div style={{
                height: '0.4rem', backgroundColor: '#0a0a0a',
                borderRadius: '2px', overflow: 'hidden',
              }}>
                <div style={{
                  width: `${weight}%`, height: '100%',
                  backgroundColor: 'rgba(65, 105, 225, 0.5)',
                }} />
              </div>
            </div>
          ))}
      </div>

      {/* Stats footer — AUM, token supply, token price */}
      <div className="mt-3 pt-2 space-y-1" style={{ borderTop: '1px solid #1a2a4a' }}>
        {[
          { label: 'AUM',         value: `$${aum.toLocaleString(undefined, { maximumFractionDigits: 0 })}` },
          { label: 'TOKEN SUPPLY',value: supply.toFixed(2) },
          { label: 'TOKEN PRICE', value: `$${tokenPrice.toFixed(2)}` },
        ].map(({ label, value }) => (
          <div key={label} className="flex justify-between" style={{ fontSize: '0.7rem' }}>
            <span style={{ color: '#3152b8' }}>{label}</span>
            <span style={{ color: '#4169e1', fontWeight: 'bold' }}>{value}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
