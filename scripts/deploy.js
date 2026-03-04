const hre = require("hardhat");
const fs = require("fs");
const path = require("path");

// Stock data with initial prices (USD, 18 decimals)
const STOCKS = [
  { symbol: "TSLA", name: "Tesla Inc", price: "250000000000000000000" }, // $250
  { symbol: "AAPL", name: "Apple Inc", price: "180000000000000000000" }, // $180
  { symbol: "MSFT", name: "Microsoft Corp", price: "400000000000000000000" }, // $400
  { symbol: "GOOGL", name: "Alphabet Inc", price: "140000000000000000000" }, // $140
  { symbol: "AMZN", name: "Amazon.com Inc", price: "185000000000000000000" }, // $185
  { symbol: "NVDA", name: "NVIDIA Corp", price: "500000000000000000000" }, // $500
  { symbol: "META", name: "Meta Platforms", price: "350000000000000000000" }, // $350
  { symbol: "JPM", name: "JPMorgan Chase", price: "200000000000000000000" }, // $200
  { symbol: "V", name: "Visa Inc", price: "280000000000000000000" }, // $280
  { symbol: "JNJ", name: "Johnson & Johnson", price: "160000000000000000000" } // $160
];

// Fund configurations with target weights (basis points, 10000 = 100%)
const FUNDS = [
  {
    name: "Genesis Fund A - Tech Growth",
    symbol: "GFA",
    weights: {
      TSLA: 2000,  // 20%
      AAPL: 1500,  // 15%
      MSFT: 1500,  // 15%
      GOOGL: 1500, // 15%
      AMZN: 1500,  // 15%
      NVDA: 2000,  // 20%
      META: 0,
      JPM: 0,
      V: 0,
      JNJ: 0
    }
  },
  {
    name: "Genesis Fund B - Balanced",
    symbol: "GFB",
    weights: {
      TSLA: 500,   // 5%
      AAPL: 1000,  // 10%
      MSFT: 1000,  // 10%
      GOOGL: 1000, // 10%
      AMZN: 500,   // 5%
      NVDA: 500,   // 5%
      META: 1000,  // 10%
      JPM: 1500,   // 15%
      V: 1500,     // 15%
      JNJ: 1500    // 15%
    }
  },
  {
    name: "Genesis Fund C - Blue Chip",
    symbol: "GFC",
    weights: {
      TSLA: 0,
      AAPL: 1500,  // 15%
      MSFT: 1500,  // 15%
      GOOGL: 500,  // 5%
      AMZN: 500,   // 5%
      NVDA: 0,
      META: 0,     // 0% (adjusted to make total 100%)
      JPM: 2000,   // 20%
      V: 2000,     // 20%
      JNJ: 2000    // 20%
    }
  }
];

async function main() {
  console.log("🚀 Deploying Genesis Fund Management Platform...\n");

  const [deployer, fundManagerA, fundManagerB, fundManagerC, investor1, investor2, investor3] = await hre.ethers.getSigners();
  
  console.log("Deploying contracts with account:", deployer.address);
  console.log("Account balance:", (await hre.ethers.provider.getBalance(deployer.address)).toString());
  console.log();

  // Deploy Stablecoin (mock USDC)
  console.log("📝 Deploying Stablecoin...");
  const Stablecoin = await hre.ethers.getContractFactory("Stablecoin");
  const stablecoin = await Stablecoin.deploy();
  await stablecoin.waitForDeployment();
  const stablecoinAddress = await stablecoin.getAddress();
  console.log("✅ Stablecoin deployed to:", stablecoinAddress);

  // Deploy NAVOracle
  console.log("\n📝 Deploying NAVOracle...");
  const NAVOracle = await hre.ethers.getContractFactory("NAVOracle");
  const navOracle = await NAVOracle.deploy(deployer.address);
  await navOracle.waitForDeployment();
  const navOracleAddress = await navOracle.getAddress();
  console.log("✅ NAVOracle deployed to:", navOracleAddress);

  // Deploy AssetPool
  console.log("\n📝 Deploying AssetPool...");
  const AssetPool = await hre.ethers.getContractFactory("AssetPool");
  const assetPool = await AssetPool.deploy(stablecoinAddress, deployer.address);
  await assetPool.waitForDeployment();
  const assetPoolAddress = await assetPool.getAddress();
  console.log("✅ AssetPool deployed to:", assetPoolAddress);

  // Deploy RebalanceEngine
  console.log("\n📝 Deploying RebalanceEngine...");
  const RebalanceEngine = await hre.ethers.getContractFactory("RebalanceEngine");
  const rebalanceEngine = await RebalanceEngine.deploy(assetPoolAddress, navOracleAddress);
  await rebalanceEngine.waitForDeployment();
  const rebalanceEngineAddress = await rebalanceEngine.getAddress();
  console.log("✅ RebalanceEngine deployed to:", rebalanceEngineAddress);

  // Set rebalance engine in asset pool
  console.log("\n📝 Configuring AssetPool...");
  await assetPool.setRebalanceEngine(rebalanceEngineAddress);
  console.log("✅ RebalanceEngine authorized in AssetPool");

  // Deploy Tokenized Stocks
  console.log("\n📝 Deploying Tokenized Stocks...");
  const TokenizedStock = await hre.ethers.getContractFactory("TokenizedStock");
  const stocks = {};
  const stockAddresses = [];
  const stockPrices = [];

  for (const stock of STOCKS) {
    const tokenizedStock = await TokenizedStock.deploy(stock.name, stock.symbol, deployer.address);
    await tokenizedStock.waitForDeployment();
    const address = await tokenizedStock.getAddress();
    stocks[stock.symbol] = {
      contract: tokenizedStock,
      address: address,
      name: stock.name,
      price: stock.price
    };
    stockAddresses.push(address);
    stockPrices.push(stock.price);
    console.log(`  ✅ ${stock.symbol} deployed to: ${address}`);
    
    // Register stock in asset pool
    await assetPool.registerStock(address);
  }

  // Set initial prices in oracle
  console.log("\n📝 Setting initial stock prices in oracle...");
  await navOracle.updatePrices(stockAddresses, stockPrices);
  console.log("✅ Prices set in oracle");

  // Deploy Funds
  console.log("\n📝 Deploying Funds...");
  const Fund = await hre.ethers.getContractFactory("Fund");
  const FundToken = await hre.ethers.getContractFactory("FundToken");
  const funds = [];
  const fundManagers = [fundManagerA, fundManagerB, fundManagerC];

  for (let i = 0; i < FUNDS.length; i++) {
    const fundConfig = FUNDS[i];
    const manager = fundManagers[i];
    
    console.log(`\n  Deploying ${fundConfig.name}...`);
    
    // Deploy FundToken first (need Fund address, will set it after)
    // We'll use a placeholder and then deploy
    const fundToken = await FundToken.deploy(
      fundConfig.name + " Shares",
      fundConfig.symbol,
      deployer.address // Temporarily use deployer, will update
    );
    await fundToken.waitForDeployment();
    const fundTokenAddress = await fundToken.getAddress();
    
    // Prepare stock addresses and weights arrays in the same order
    const fundStockAddresses = [];
    const fundWeights = [];
    for (const stock of STOCKS) {
      fundStockAddresses.push(stocks[stock.symbol].address);
      fundWeights.push(fundConfig.weights[stock.symbol]);
    }
    
    // Deploy Fund
    const fund = await Fund.deploy(
      fundConfig.name,
      manager.address,
      fundTokenAddress,
      assetPoolAddress,
      navOracleAddress,
      stablecoinAddress,
      fundStockAddresses,
      fundWeights
    );
    await fund.waitForDeployment();
    const fundAddress = await fund.getAddress();
    
    // Register fund in asset pool
    await assetPool.registerFund(fundAddress);
    
    funds.push({
      name: fundConfig.name,
      symbol: fundConfig.symbol,
      contract: fund,
      address: fundAddress,
      fundToken: fundToken,
      fundTokenAddress: fundTokenAddress,
      manager: manager.address
    });
    
    console.log(`  ✅ ${fundConfig.name} deployed to: ${fundAddress}`);
    console.log(`  ✅ FundToken deployed to: ${fundTokenAddress}`);
  }

  // Mint initial USDC to demo investors
  console.log("\n📝 Minting USDC to demo investors...");
  const initialAmount = "1000000000000"; // 1,000,000 USDC (6 decimals)
  await stablecoin.mint(investor1.address, initialAmount);
  await stablecoin.mint(investor2.address, initialAmount);
  await stablecoin.mint(investor3.address, initialAmount);
  await stablecoin.mint(deployer.address, initialAmount);
  console.log("✅ Minted 1,000,000 USDC to each demo investor");

  // Export deployment info
  const deploymentInfo = {
    network: hre.network.name,
    deployer: deployer.address,
    timestamp: new Date().toISOString(),
    contracts: {
      stablecoin: stablecoinAddress,
      navOracle: navOracleAddress,
      assetPool: assetPoolAddress,
      rebalanceEngine: rebalanceEngineAddress
    },
    stocks: Object.fromEntries(
      Object.entries(stocks).map(([symbol, data]) => [
        symbol,
        { address: data.address, name: data.name, price: data.price }
      ])
    ),
    funds: funds.map(f => ({
      name: f.name,
      symbol: f.symbol,
      address: f.address,
      fundTokenAddress: f.fundTokenAddress,
      manager: f.manager
    })),
    demoAccounts: {
      deployer: deployer.address,
      fundManagerA: fundManagerA.address,
      fundManagerB: fundManagerB.address,
      fundManagerC: fundManagerC.address,
      investor1: investor1.address,
      investor2: investor2.address,
      investor3: investor3.address
    }
  };

  // Save to frontend directory (create if doesn't exist)
  const frontendDir = path.join(__dirname, "../frontend/src");
  if (!fs.existsSync(frontendDir)) {
    fs.mkdirSync(frontendDir, { recursive: true });
  }
  
  const deploymentPath = path.join(frontendDir, "deployments.json");
  fs.writeFileSync(deploymentPath, JSON.stringify(deploymentInfo, null, 2));
  console.log("\n✅ Deployment info saved to:", deploymentPath);

  // Also save ABIs
  const abisDir = path.join(frontendDir, "abis");
  if (!fs.existsSync(abisDir)) {
    fs.mkdirSync(abisDir, { recursive: true });
  }

  const artifactsPath = path.join(__dirname, "../artifacts/contracts");
  const abiFiles = [
    { name: "Stablecoin", path: "tokens/Stablecoin.sol" },
    { name: "TokenizedStock", path: "tokens/TokenizedStock.sol" },
    { name: "FundToken", path: "tokens/FundToken.sol" },
    { name: "NAVOracle", path: "core/NAVOracle.sol" },
    { name: "AssetPool", path: "core/AssetPool.sol" },
    { name: "Fund", path: "core/Fund.sol" },
    { name: "RebalanceEngine", path: "core/RebalanceEngine.sol" }
  ];

  console.log("\n📝 Copying ABIs to frontend...");
  for (const file of abiFiles) {
    const artifactPath = path.join(artifactsPath, file.path, `${file.name}.json`);
    if (fs.existsSync(artifactPath)) {
      const artifact = JSON.parse(fs.readFileSync(artifactPath, "utf8"));
      const abiPath = path.join(abisDir, `${file.name}.json`);
      fs.writeFileSync(abiPath, JSON.stringify(artifact.abi, null, 2));
      console.log(`  ✅ Copied ${file.name} ABI`);
    }
  }

  console.log("\n✅ Deployment complete!");
  console.log("\n📊 Summary:");
  console.log("  - Stablecoin (USDC):", stablecoinAddress);
  console.log("  - NAV Oracle:", navOracleAddress);
  console.log("  - Asset Pool:", assetPoolAddress);
  console.log("  - Rebalance Engine:", rebalanceEngineAddress);
  console.log("  - Stocks:", STOCKS.length);
  console.log("  - Funds:", funds.length);
  console.log("\n🎉 Ready to use!");
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
