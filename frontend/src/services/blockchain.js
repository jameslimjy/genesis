import { ethers } from 'ethers';
import { provider, getSigner, getDeployerSigner } from './provider.js';
import deployments from '../deployments.json';

// ABIs
import StablecoinABI from '../abis/Stablecoin.json';
import FundABI from '../abis/Fund.json';
import FundTokenABI from '../abis/FundToken.json';
import NAVOracleABI from '../abis/NAVOracle.json';
import AssetPoolABI from '../abis/AssetPool.json';
import RebalanceEngineABI from '../abis/RebalanceEngine.json';
import TokenizedStockABI from '../abis/TokenizedStock.json';

// ---- Contract instances (read-only, use .connect(signer) for writes) ----

export const stablecoin = new ethers.Contract(deployments.contracts.stablecoin, StablecoinABI, provider);
export const navOracle = new ethers.Contract(deployments.contracts.navOracle, NAVOracleABI, provider);
export const assetPool = new ethers.Contract(deployments.contracts.assetPool, AssetPoolABI, provider);
export const rebalanceEngine = new ethers.Contract(deployments.contracts.rebalanceEngine, RebalanceEngineABI, provider);

// Fund contracts indexed by symbol
export const fundContracts = {};
export const fundTokenContracts = {};
deployments.funds.forEach(f => {
  fundContracts[f.symbol] = new ethers.Contract(f.address, FundABI, provider);
  fundTokenContracts[f.symbol] = new ethers.Contract(f.fundTokenAddress, FundTokenABI, provider);
});

// Stock token contracts indexed by symbol
export const stockContracts = {};
Object.entries(deployments.stocks).forEach(([symbol, data]) => {
  stockContracts[symbol] = new ethers.Contract(data.address, TokenizedStockABI, provider);
});

// ---- Write operations (fire real transactions, return tx hash) ----

// Subscribe to a fund: approve USDC then call fund.subscribe(usdcAmount)
// usdcAmount is in whole dollars (e.g. 10000 for $10,000)
export async function subscribe(investorAddress, fundSymbol, usdcAmount) {
  const signer = getSigner(investorAddress);
  const fund = fundContracts[fundSymbol].connect(signer);
  const usdc = stablecoin.connect(signer);
  const fundAddress = deployments.funds.find(f => f.symbol === fundSymbol).address;

  // Convert to 6-decimal USDC
  const amount = ethers.parseUnits(usdcAmount.toString(), 6);

  // Approve fund to spend USDC
  const approveTx = await usdc.approve(fundAddress, amount);
  await approveTx.wait();

  // Subscribe
  const tx = await fund.subscribe(amount);
  const receipt = await tx.wait();
  return { txHash: receipt.hash, blockNumber: receipt.blockNumber };
}

// Redeem from a fund: call fund.redeem(shareAmount)
// shares is in whole tokens (e.g. 200 for 200 shares)
export async function redeem(investorAddress, fundSymbol, shares) {
  const signer = getSigner(investorAddress);
  const fund = fundContracts[fundSymbol].connect(signer);

  // Convert to 18-decimal token amount
  const amount = ethers.parseUnits(shares.toString(), 18);

  const tx = await fund.redeem(amount);
  const receipt = await tx.wait();
  return { txHash: receipt.hash, blockNumber: receipt.blockNumber };
}

// Update oracle prices — called by deployer
// pricesMap: { AAPL: 120, MSFT: 200, ... } in whole dollars
export async function updatePrices(pricesMap) {
  const signer = getDeployerSigner();
  const oracle = navOracle.connect(signer);

  const stockAddresses = [];
  const priceValues = [];
  Object.entries(pricesMap).forEach(([symbol, price]) => {
    const stockData = deployments.stocks[symbol];
    if (stockData) {
      stockAddresses.push(stockData.address);
      priceValues.push(ethers.parseUnits(price.toString(), 18));
    }
  });

  const tx = await oracle.updatePrices(stockAddresses, priceValues);
  const receipt = await tx.wait();
  return { txHash: receipt.hash, blockNumber: receipt.blockNumber };
}

// Mint USDC to an address — called by deployer
export async function mintUSDC(toAddress, usdcAmount) {
  const signer = getDeployerSigner();
  const usdc = stablecoin.connect(signer);
  const amount = ethers.parseUnits(usdcAmount.toString(), 6);

  const tx = await usdc.mint(toAddress, amount);
  const receipt = await tx.wait();
  return { txHash: receipt.hash, blockNumber: receipt.blockNumber };
}

// Trigger rebalance — called by anyone (deployer for demo)
export async function triggerRebalance() {
  const signer = getDeployerSigner();
  const engine = rebalanceEngine.connect(signer);

  const tx = await engine.triggerRebalance();
  const receipt = await tx.wait();
  return { txHash: receipt.hash, blockNumber: receipt.blockNumber };
}

// Check if Hardhat node is reachable
export async function isNodeAvailable() {
  try {
    await provider.getBlockNumber();
    return true;
  } catch {
    return false;
  }
}
