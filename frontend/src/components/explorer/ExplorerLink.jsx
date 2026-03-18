// Blockscout base URL — runs locally via Docker Compose
const BLOCKSCOUT_URL = 'http://localhost';

// Reusable clickable link to Blockscout explorer — opens in new tab
export default function ExplorerLink({ type, value, label, truncate = true, style = {} }) {
  if (!value) return null;

  const href = type === 'tx' ? `${BLOCKSCOUT_URL}/tx/${value}`
    : type === 'address' ? `${BLOCKSCOUT_URL}/address/${value}`
    : type === 'block' ? `${BLOCKSCOUT_URL}/block/${value}`
    : '#';

  // Display text
  let displayText = label;
  if (!displayText) {
    if (type === 'address') {
      displayText = truncate ? `${value.slice(0, 6)}...${value.slice(-4)}` : value;
    } else if (type === 'tx') {
      displayText = truncate ? `${value.slice(0, 10)}...${value.slice(-6)}` : value;
    } else {
      displayText = String(value);
    }
  }

  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="explorer-link"
      title={value}
      style={style}
    >
      {displayText}
    </a>
  );
}

// Utility: truncate an address for display
export function truncateAddress(addr) {
  if (!addr) return '';
  return `${addr.slice(0, 6)}...${addr.slice(-4)}`;
}

// Utility: copy text to clipboard
export function CopyButton({ text }) {
  const handleCopy = () => {
    navigator.clipboard.writeText(text).catch(() => {});
  };

  return (
    <button
      onClick={handleCopy}
      className="copy-button"
      title="Copy to clipboard"
    >
      [COPY]
    </button>
  );
}
