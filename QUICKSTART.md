# Genesis Platform - Quick Start Guide

## One-Command Startup

Start everything with a single command:

```bash
npm start
```

Or run the script directly:

```bash
./start.sh
```

## What It Does

The startup script automatically:

1. **Starts Hardhat Node** - Local blockchain on port 8545
2. **Deploys Contracts** - All smart contracts (funds, tokens, pools)
3. **Starts Frontend** - React application on port 5173 (or next available port)

## Access Points

- **Frontend**: http://localhost:5173 (or 5174 if 5173 is busy)
- **Blockchain RPC**: http://127.0.0.1:8545
- **Logs**: Check `hardhat.log` for blockchain activity

## Stopping Services

Press **Ctrl+C** once to cleanly shut down all services.

## Deployed Contracts

After deployment, you'll have:

- **3 Funds**: Tech Growth, Balanced, Blue Chip
- **10 Tokenized Stocks**: TSLA, AAPL, MSFT, GOOGL, AMZN, NVDA, META, JPM, V, JNJ
- **Core Infrastructure**: Asset Pool, Rebalance Engine, NAV Oracle
- **Demo Accounts**: Pre-funded with 1M USDC each

## Demo Accounts

The platform includes pre-configured accounts:

| Role | Address |
|------|---------|
| Admin/Deployer | 0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266 |
| Fund Manager A | 0x70997970C51812dc3A010C7d01b50e0d17dc79C8 |
| Fund Manager B | 0x3C44CdDdB6a900fa2b585dd299e03d12FA4293BC |
| Fund Manager C | 0x90F79bf6EB2c4f870365E785982E1f101E93b906 |
| Investor 1 | 0x15d34AAf54267DB7D7c367839AAf71A00a2C6A65 |
| Investor 2 | 0x9965507D1a55bcC2695C58ba16FB37d819B0A4dc |
| Investor 3 | 0x976EA74026E726554dB657fA54763abd0C3a0aa9 |

## Using the Platform

### As an Investor

1. Select an investor account from the header dropdown
2. Choose a fund to invest in
3. Enter USDC amount and subscribe
4. View your portfolio holdings

### As a Fund Manager

1. Select a fund manager account
2. Adjust target allocation weights
3. Trigger rebalancing
4. View netting reports showing saved trades

### As Admin

1. Select the deployer/admin account
2. Update stock prices
3. Process corporate actions (dividends)
4. Monitor system metrics

## Troubleshooting

### Port Already in Use

If ports are busy, the script will:
- Blockchain: Show error but may still work if previous instance is running
- Frontend: Automatically use next available port (5174, 5175, etc.)

### Reset Everything

To start fresh:

1. Stop the script (Ctrl+C)
2. Kill any lingering processes: `killall node`
3. Run `npm start` again

### Node.js Version Warning

The warning about Node.js v23 is expected. The platform works fine with it.

## Files Generated

- `hardhat.log` - Blockchain activity logs
- `frontend/src/deployments.json` - Contract addresses
- `frontend/src/abis/` - Contract ABIs

## Next Steps

- Read the full specification: `PROJECT_SPECIFICATION.md`
- Check the code: `contracts/` and `frontend/src/`
- Modify fund strategies in `scripts/deploy.js`
