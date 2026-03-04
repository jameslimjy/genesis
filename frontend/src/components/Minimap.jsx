import { useEffect, useState } from 'react';
import { useApp } from '../context/AppContext';

// Node positions (cx, cy) within a 200 × 360 SVG viewport — tall to match column layout.
// 4 investor nodes are spaced evenly across the top row.
const NODES = {
  investor1:  { x: 22,  y: 55,  label: 'INV1',   color: '#22cc44' },
  investor2:  { x: 74,  y: 55,  label: 'INV2',   color: '#22cc44' },
  investor3:  { x: 126, y: 55,  label: 'INV3',   color: '#22cc44' },
  inv_others: { x: 178, y: 55,  label: 'OTHERS', color: '#22cc44' },
  gfa:        { x: 22,  y: 148, label: 'GFA',    color: '#4169e1' },
  gfb:        { x: 100, y: 148, label: 'GFB',    color: '#4169e1' },
  gfc:        { x: 178, y: 148, label: 'GFC',    color: '#4169e1' },
  pool:       { x: 100, y: 232, label: 'POOL',   color: '#ffaa00' },
  internal:   { x: 32,  y: 323, label: 'INT',    color: '#aa44ff' },
  broker:     { x: 168, y: 323, label: 'AP/BKR', color: '#ff6633' },
  // virtual oracle node — used only as animation source, not rendered
  oracle:     { x: 100, y: 232, label: '',        color: '#ffcc00' },
};

// Static edges — always drawn as dim dashed lines
const EDGES = [
  // Investors → funds (primary connections)
  { from: 'investor1', to: 'gfa' }, { from: 'investor2', to: 'gfb' }, { from: 'investor3', to: 'gfc' },
  // Cross connections (any investor can use any fund)
  { from: 'investor1', to: 'gfb' }, { from: 'investor2', to: 'gfa' },
  { from: 'investor2', to: 'gfc' }, { from: 'investor3', to: 'gfa' },
  // INV_OTHERS holds tokens in all three funds
  { from: 'inv_others', to: 'gfa' }, { from: 'inv_others', to: 'gfb' }, { from: 'inv_others', to: 'gfc' },
  // Funds → central asset pool
  { from: 'gfa', to: 'pool' }, { from: 'gfb', to: 'pool' }, { from: 'gfc', to: 'pool' },
  // Pool → settlement layer
  { from: 'pool', to: 'internal' }, { from: 'pool', to: 'broker' },
];

// Map animation event type → highlight colour
const typeColor = (type) => ({
  subscribe:        '#22cc44',
  redeem:           '#ff3333',
  internalTransfer: '#aa44ff',
  externalTrade:    '#ff6633',
  navStrike:        '#ffaa00',
  priceUpdate:      '#ffcc00',
}[type] || '#4169e1');

export default function Minimap() {
  const { dayPhase, animationEvents } = useApp();
  const isTrading = dayPhase === 'trading';

  // Active glow state for nodes and edges — { id: { color, expires } }
  const [activeNodes, setActiveNodes] = useState({});
  const [activeEdges, setActiveEdges] = useState({});

  // When new animation events arrive, light up the relevant nodes and edges
  useEffect(() => {
    if (!animationEvents.length) return;
    const now = Date.now();
    const expires = now + 1600;
    const newNodes = {};
    const newEdges = {};

    animationEvents.forEach(evt => {
      const color = typeColor(evt.type);
      if (NODES[evt.from]) newNodes[evt.from] = { color, expires };
      if (NODES[evt.to])   newNodes[evt.to]   = { color, expires };

      // Check both directions for the edge key
      const key = `${evt.from}-${evt.to}`;
      const rev = `${evt.to}-${evt.from}`;
      const edgeExists = EDGES.some(e => `${e.from}-${e.to}` === key || `${e.from}-${e.to}` === rev);
      if (edgeExists) newEdges[key] = { color, expires };
    });

    setActiveNodes(prev => ({ ...prev, ...newNodes }));
    setActiveEdges(prev => ({ ...prev, ...newEdges }));
  }, [animationEvents]);

  // Sweep expired glows every 400ms
  useEffect(() => {
    const timer = setInterval(() => {
      const now = Date.now();
      setActiveNodes(prev => Object.fromEntries(Object.entries(prev).filter(([, v]) => v.expires > now)));
      setActiveEdges(prev => Object.fromEntries(Object.entries(prev).filter(([, v]) => v.expires > now)));
    }, 400);
    return () => clearInterval(timer);
  }, []);

  return (
    <div style={{
      height: '100%',
      borderRadius: '4px',
      overflow: 'hidden',
      border: `1px solid ${isTrading ? 'rgba(65,105,225,0.45)' : 'rgba(65,105,225,0.15)'}`,
      backgroundColor: isTrading ? 'rgba(8,12,26,0.93)' : 'rgba(4,6,12,0.96)',
      boxShadow: isTrading
        ? '0 0 20px rgba(65,105,225,0.15), inset 0 0 40px rgba(65,105,225,0.03)'
        : '0 0 8px rgba(0,0,0,0.6)',
      transition: 'background-color 1.2s ease, border-color 1.2s ease, box-shadow 1.2s ease',
      display: 'flex',
      flexDirection: 'column',
    }}>

      {/* Header bar */}
      <div style={{
        padding: '0.28rem 0.6rem',
        fontSize: '0.58rem',
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        borderBottom: '1px solid rgba(65,105,225,0.12)',
        backgroundColor: 'rgba(0,0,0,0.35)',
        letterSpacing: '0.06em',
      }}>
        <span style={{ color: '#2a3f7a' }}>NETWORK_MAP</span>
        <span style={{
          color: isTrading ? '#22cc44' : '#ff6633',
          fontWeight: 'bold',
          animation: isTrading ? 'pulse-opacity 2s ease-in-out infinite' : 'none',
        }}>
          {isTrading ? '● TRADING' : '● CLOSED'}
        </span>
      </div>

      {/* SVG network diagram — fills all remaining vertical space */}
      <svg viewBox="0 0 200 360" preserveAspectRatio="xMidYMid meet"
        style={{ width: '100%', flex: 1, display: 'block', minHeight: 0 }}>

        {/* Ambient glow behind pool when trading */}
        {isTrading && <ellipse cx="100" cy="228" rx="70" ry="30" fill="rgba(65,105,225,0.04)" />}

        {/* Row labels */}
        {[
          { text: 'INVESTORS',             x: 100, y: 30  },
          { text: 'FUNDS',                 x: 100, y: 123 },
          { text: 'CUSTODIAN · POOL',      x: 100, y: 208 },
          { text: 'SETTLEMENT',            x: 100, y: 298 },
        ].map(({ text, x, y }) => (
          <text key={text} x={x} y={y} textAnchor="middle" fontSize="7.5" fill="rgba(49,82,184,0.45)" fontFamily="monospace">{text}</text>
        ))}

        {/* Static edges — dim dashed lines */}
        {EDGES.map(edge => {
          const from = NODES[edge.from];
          const to   = NODES[edge.to];
          if (!from || !to) return null;
          const key = `${edge.from}-${edge.to}`;
          const rev = `${edge.to}-${edge.from}`;
          const active = activeEdges[key] || activeEdges[rev];
          return (
            <line key={key}
              x1={from.x} y1={from.y} x2={to.x} y2={to.y}
              stroke={active ? active.color : 'rgba(65,105,225,0.15)'}
              strokeWidth={active ? 2 : 1}
              strokeDasharray={active ? 'none' : '4,5'}
              style={{ transition: 'stroke 0.35s, stroke-width 0.35s' }}
            />
          );
        })}

        {/* Travelling particles on active edges */}
        {Object.entries(activeEdges).map(([key, { color }]) => {
          const [fromId, toId] = key.split('-');
          const from = NODES[fromId];
          const to   = NODES[toId];
          if (!from || !to) return null;
          return (
            <circle key={`p-${key}`} r="4" fill={color} opacity="0.9">
              <animateMotion dur="0.85s" repeatCount="indefinite"
                path={`M${from.x},${from.y} L${to.x},${to.y}`} />
            </circle>
          );
        })}

        {/* Nodes — only render nodes that have a label */}
        {Object.entries(NODES).filter(([, n]) => n.label).map(([id, node]) => {
          const active = activeNodes[id];
          return (
            <g key={id}>
              {/* Expanding ping ring when active */}
              {active && (
                <circle cx={node.x} cy={node.y} r="14" fill="none"
                  stroke={active.color} strokeWidth="8" opacity="0"
                  style={{ animation: 'node-ping 0.7s ease-out 2' }}
                />
              )}
              {/* Main circle */}
              <circle cx={node.x} cy={node.y} r="16"
                fill={active ? `${active.color}18` : 'rgba(8,12,26,0.9)'}
                stroke={active ? active.color : 'rgba(65,105,225,0.4)'}
                strokeWidth={active ? 2 : 1.2}
                style={{ transition: 'fill 0.3s, stroke 0.3s, stroke-width 0.3s' }}
              />
              {/* Label */}
              <text x={node.x} y={node.y + 3.5} textAnchor="middle"
                fontSize={node.label.length > 3 ? '7' : '8.5'}
                fill={active ? active.color : node.color}
                fontFamily="monospace" fontWeight="bold"
                style={{ transition: 'fill 0.3s' }}
              >
                {node.label}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}
