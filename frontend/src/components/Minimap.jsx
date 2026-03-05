import { useEffect, useRef, useState } from 'react';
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
  oracle:     { x: 190, y: 232, label: 'ORACLE', color: '#ffcc00' },
  broker:     { x: 100, y: 310, label: 'AP/BKR', color: '#ff6633' },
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
  // Oracle → pool (price feed)
  { from: 'oracle', to: 'pool' },
  // Pool → external settlement
  { from: 'pool', to: 'broker' },
];

// Shape dimensions for perimeter calculations
const NODE_R   = 16; // radius for all circle nodes
const POOL_RW  = 56; // POOL rect half-width  (x: 100 ± 56)
const POOL_RH  = 11; // POOL rect half-height (y: 232 ± 11)

// Returns the point on the perimeter of `nodeId` that faces toward (targetX, targetY).
// Circle nodes: offset center by radius in the target direction.
// POOL rect: find where the ray from center intersects the rectangle boundary.
function perimeterPoint(nodeId, node, targetX, targetY) {
  const dx = targetX - node.x;
  const dy = targetY - node.y;
  const dist = Math.sqrt(dx * dx + dy * dy);
  if (dist < 0.001) return { x: node.x, y: node.y };
  const nx = dx / dist; // unit vector toward target
  const ny = dy / dist;

  if (nodeId === 'pool') {
    // Rectangle: compare slopes to find which face is hit
    if (Math.abs(nx) * POOL_RH >= Math.abs(ny) * POOL_RW) {
      // Hits left or right face
      const t = POOL_RW / Math.abs(nx);
      return { x: node.x + nx * t, y: node.y + ny * t };
    } else {
      // Hits top or bottom face
      const t = POOL_RH / Math.abs(ny);
      return { x: node.x + nx * t, y: node.y + ny * t };
    }
  }
  // Circle node
  return { x: node.x + nx * NODE_R, y: node.y + ny * NODE_R };
}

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

  // Wall animation — shown when dealing cutoff is triggered (dayPhase leaves 'trading').
  // wallKey is bumped each time the cutoff fires so the sweep-in animation replays.
  const [showWall, setShowWall]   = useState(false);
  const [wallKey,  setWallKey]    = useState(0);
  const prevPhaseRef              = useRef(dayPhase);
  useEffect(() => {
    const prev = prevPhaseRef.current;
    if (prev === 'trading' && dayPhase !== 'trading') {
      // Cutoff just triggered — clear all lingering glows so only the wall is shown,
      // then show the wall and restart its sweep-in animation.
      setActiveNodes({});
      setActiveEdges({});
      setShowWall(true);
      setWallKey(k => k + 1);
    }
    if (dayPhase === 'trading') {
      // New day started — hide wall
      setShowWall(false);
    }
    prevPhaseRef.current = dayPhase;
  }, [dayPhase]);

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
      <svg viewBox="0 0 215 360" preserveAspectRatio="xMidYMid meet"
        style={{ width: '100%', flex: 1, display: 'block', minHeight: 0 }}>


        {/* Row labels */}
        {[
          { text: 'INVESTORS',             x: 100, y: 30  },
          { text: 'FUNDS',                 x: 100, y: 123 },
          { text: 'CUSTODIAN · POOL',       x: 100, y: 208 },
          { text: 'SETTLEMENT',            x: 100, y: 290 },
        ].map(({ text, x, y }) => (
          <text key={text} x={x} y={y} textAnchor="middle" fontSize="7.5" fill="rgba(49,82,184,0.45)" fontFamily="monospace">{text}</text>
        ))}

        {/* Static edges — dim dashed lines, drawn perimeter-to-perimeter */}
        {EDGES.map(edge => {
          const fromNode = NODES[edge.from];
          const toNode   = NODES[edge.to];
          if (!fromNode || !toNode) return null;
          const key = `${edge.from}-${edge.to}`;
          const rev = `${edge.to}-${edge.from}`;
          const active = activeEdges[key] || activeEdges[rev];

          const p1 = perimeterPoint(edge.from, fromNode, toNode.x,   toNode.y);
          const p2 = perimeterPoint(edge.to,   toNode,   fromNode.x, fromNode.y);

          return (
            <line key={key}
              x1={p1.x} y1={p1.y} x2={p2.x} y2={p2.y}
              stroke={active ? active.color : 'rgba(65,105,225,0.15)'}
              strokeWidth={active ? 2 : 1}
              strokeDasharray={active ? 'none' : '4,5'}
              style={{ transition: 'stroke 0.35s, stroke-width 0.35s' }}
            />
          );
        })}

        {/* Travelling particles on active edges — perimeter-to-perimeter */}
        {Object.entries(activeEdges).map(([key, { color }]) => {
          const [fromId, toId] = key.split('-');
          const fromNode = NODES[fromId];
          const toNode   = NODES[toId];
          if (!fromNode || !toNode) return null;

          const p1 = perimeterPoint(fromId, fromNode, toNode.x,   toNode.y);
          const p2 = perimeterPoint(toId,   toNode,   fromNode.x, fromNode.y);

          return (
            <circle key={`p-${key}`} r="4" fill={color} opacity="0.9">
              <animateMotion dur="0.85s" repeatCount="indefinite"
                path={`M${p1.x},${p1.y} L${p2.x},${p2.y}`} />
            </circle>
          );
        })}

        {/* Dealing cutoff wall — horizontal barrier between INV row (y≈55) and FUND row (y≈148).
            Sweeps in left→right on cutoff trigger, pulses while market is closed. */}
        {showWall && (
          <g key={wallKey} className="wall-sweep" style={{ transformBox: 'fill-box' }}>
            {/* Filled background band */}
            <rect x="4" y="92" width="192" height="17" rx="2"
              fill="rgba(255,40,40,0.06)"
              stroke="rgba(255,60,60,0.55)"
              strokeWidth="0.8"
              strokeDasharray="5,3"
            />
            {/* Animated shimmer — a brighter rect that pulses */}
            <rect x="4" y="92" width="192" height="17" rx="2"
              fill="rgba(255,60,60,0.08)"
              stroke="none"
              className="wall-pulse"
            />
            {/* Label centred in the band */}
            <text x="100" y="103.5"
              textAnchor="middle" fontSize="6" fontFamily="monospace"
              fontWeight="bold" letterSpacing="1.5"
              fill="rgba(255,90,90,0.9)"
            >
              ✕  ORDER CUTOFF — NO NEW ORDERS  ✕
            </text>
          </g>
        )}

        {/* Nodes — only render nodes that have a label */}
        {Object.entries(NODES).filter(([, n]) => n.label).map(([id, node]) => {
          const active = activeNodes[id];
          const isPool = id === 'pool';

          // POOL node: rounded rectangle — dimensions match the POOL_RW/POOL_RH constants
          // used by perimeterPoint() so edges terminate exactly on the rect boundary.
          if (isPool) {
            const rw = POOL_RW;
            const rh = POOL_RH;
            return (
              <g key={id}>
                {/* Expanding ping ring (rect) when active */}
                {active && (
                  <rect
                    x={node.x - rw - 6} y={node.y - rh - 6}
                    width={(rw + 6) * 2} height={(rh + 6) * 2} rx="6"
                    fill="none" stroke={active.color} strokeWidth="8" opacity="0"
                    style={{ animation: 'node-ping 0.7s ease-out 2' }}
                  />
                )}
                {/* Main rounded rect */}
                <rect
                  x={node.x - rw} y={node.y - rh}
                  width={rw * 2} height={rh * 2} rx="4"
                  fill={active ? `${active.color}18` : 'rgba(8,12,26,0.9)'}
                  stroke={active ? active.color : 'rgba(65,105,225,0.4)'}
                  strokeWidth={active ? 2 : 1.2}
                  style={{ transition: 'fill 0.3s, stroke 0.3s, stroke-width 0.3s' }}
                />
                {/* Label */}
                <text x={node.x} y={node.y + 3.5} textAnchor="middle"
                  fontSize="8.5" fill={active ? active.color : node.color}
                  fontFamily="monospace" fontWeight="bold"
                  style={{ transition: 'fill 0.3s' }}
                >
                  {node.label}
                </text>
              </g>
            );
          }

          // All other nodes: circle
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
