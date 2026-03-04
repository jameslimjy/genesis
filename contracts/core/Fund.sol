// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import "./AssetPool.sol";
import "./NAVOracle.sol";
import "../tokens/FundToken.sol";

/**
 * @title Fund
 * @notice Individual fund with target weights, subscribe/redeem functionality
 * @dev Manages a fund's strategy and investor interactions
 */
contract Fund {
    // Fund details
    string public name;
    address public fundManager;
    FundToken public immutable fundToken;
    AssetPool public immutable assetPool;
    NAVOracle public immutable navOracle;
    IERC20 public immutable stablecoin;

    // Target weights in basis points (10000 = 100%)
    mapping(address => uint256) public targetWeights;
    address[] public stocks;
    
    // Constants
    uint256 public constant TOTAL_WEIGHT_BPS = 10000;
    uint256 public constant MIN_CASH_BUFFER_BPS = 500; // 5% minimum cash

    // Events
    event Subscribed(address indexed investor, uint256 usdcAmount, uint256 sharesMinted);
    event Redeemed(address indexed investor, uint256 sharesBurned, uint256 usdcAmount);
    event WeightsUpdated(address[] stocks, uint256[] weights);
    event FundManagerUpdated(address indexed oldManager, address indexed newManager);

    /**
     * @notice Constructor initializes the fund
     * @param fundName Name of the fund
     * @param manager Address of the fund manager
     * @param fundTokenAddress Address of the fund token contract
     * @param assetPoolAddress Address of the asset pool
     * @param navOracleAddress Address of the NAV oracle
     * @param stablecoinAddress Address of the stablecoin
     * @param stockAddresses Array of stock addresses in the fund
     * @param weights Array of target weights in basis points
     */
    constructor(
        string memory fundName,
        address manager,
        address fundTokenAddress,
        address assetPoolAddress,
        address navOracleAddress,
        address stablecoinAddress,
        address[] memory stockAddresses,
        uint256[] memory weights
    ) {
        require(manager != address(0), "Invalid manager");
        require(fundTokenAddress != address(0), "Invalid fund token");
        require(assetPoolAddress != address(0), "Invalid asset pool");
        require(navOracleAddress != address(0), "Invalid oracle");
        require(stablecoinAddress != address(0), "Invalid stablecoin");
        require(stockAddresses.length == weights.length, "Array length mismatch");
        require(stockAddresses.length > 0, "Empty stocks array");

        // Validate weights sum to 10000 (100%)
        uint256 totalWeight = 0;
        for (uint256 i = 0; i < weights.length; i++) {
            totalWeight += weights[i];
            targetWeights[stockAddresses[i]] = weights[i];
        }
        require(totalWeight == TOTAL_WEIGHT_BPS, "Weights must sum to 10000");

        name = fundName;
        fundManager = manager;
        fundToken = FundToken(fundTokenAddress);
        assetPool = AssetPool(assetPoolAddress);
        navOracle = NAVOracle(navOracleAddress);
        stablecoin = IERC20(stablecoinAddress);
        stocks = stockAddresses;
    }

    /**
     * @notice Modifier to restrict access to fund manager
     */
    modifier onlyFundManager() {
        require(msg.sender == fundManager, "Only fund manager");
        _;
    }

    /**
     * @notice Subscribe to the fund with stablecoin
     * @param usdcAmount Amount of USDC to invest (6 decimals)
     */
    function subscribe(uint256 usdcAmount) external {
        require(usdcAmount > 0, "Amount must be positive");

        // Calculate NAV per share (if fund has shares, otherwise use 1e18 as initial price)
        uint256 totalSupply = fundToken.totalSupply();
        uint256 navPerShare;
        
        if (totalSupply == 0) {
            // First subscription: NAV per share = 1.0 (scaled to 18 decimals)
            navPerShare = 1e18;
        } else {
            navPerShare = getNavPerShare();
        }

        // Calculate shares to mint
        // Convert USDC (6 decimals) to 18 decimals, then divide by NAV per share
        uint256 sharesToMint = (usdcAmount * 1e18 / navPerShare) * 1e12; // 1e12 converts 6 dec to 18 dec

        // Transfer USDC from investor to this contract
        require(
            stablecoin.transferFrom(msg.sender, address(this), usdcAmount),
            "USDC transfer failed"
        );

        // Approve asset pool to take the USDC
        stablecoin.approve(address(assetPool), usdcAmount);

        // Deposit cash to fund's balance in the pool
        assetPool.depositCash(address(this), usdcAmount);

        // If not first subscription, increase allocations proportionally
        if (totalSupply > 0) {
            // Increase stock allocations based on target weights
            for (uint256 i = 0; i < stocks.length; i++) {
                if (targetWeights[stocks[i]] > 0) {
                    // Calculate how much of this stock to allocate
                    uint256 stockPrice = navOracle.getPrice(stocks[i]);
                    uint256 usdcForStock = (usdcAmount * targetWeights[stocks[i]]) / TOTAL_WEIGHT_BPS;
                    uint256 stockAmount = (usdcForStock * 1e18) / stockPrice; // Convert USD to stock amount
                    
                    // Convert from 6 decimal USDC to 18 decimal stock
                    stockAmount = stockAmount * 1e12;
                    
                    if (stockAmount > 0) {
                        assetPool.increaseAllocation(address(this), stocks[i], stockAmount);
                    }
                }
            }
        }

        // Mint fund tokens to investor
        fundToken.mint(msg.sender, sharesToMint);

        emit Subscribed(msg.sender, usdcAmount, sharesToMint);
    }

    /**
     * @notice Redeem fund shares for stablecoin
     * @param shareAmount Amount of fund tokens to redeem (18 decimals)
     */
    function redeem(uint256 shareAmount) external {
        require(shareAmount > 0, "Amount must be positive");
        require(fundToken.balanceOf(msg.sender) >= shareAmount, "Insufficient shares");

        // Calculate USDC owed
        uint256 navPerShare = getNavPerShare();
        uint256 usdcOwed = (shareAmount * navPerShare) / 1e18;
        
        // Convert from 18 decimals to 6 decimals for USDC
        usdcOwed = usdcOwed / 1e12;

        // Check if fund has sufficient cash buffer
        uint256 totalNav = getTotalNav();
        uint256 minCashBuffer = (totalNav * MIN_CASH_BUFFER_BPS) / TOTAL_WEIGHT_BPS;
        uint256 currentCash = assetPool.fundCashBalance(address(this));
        
        require(currentCash >= usdcOwed, "Insufficient cash in fund");
        require(currentCash - usdcOwed >= minCashBuffer, "Would breach minimum cash buffer");

        // Decrease allocations proportionally
        uint256 totalSupply = fundToken.totalSupply();
        for (uint256 i = 0; i < stocks.length; i++) {
            uint256 currentHolding = assetPool.fundHoldings(address(this), stocks[i]);
            if (currentHolding > 0) {
                uint256 amountToDecrease = (currentHolding * shareAmount) / totalSupply;
                if (amountToDecrease > 0) {
                    assetPool.decreaseAllocation(address(this), stocks[i], amountToDecrease);
                }
            }
        }

        // Burn fund tokens
        fundToken.burn(msg.sender, shareAmount);

        // Withdraw cash from pool and transfer to investor
        assetPool.withdrawCash(address(this), usdcOwed);
        require(
            stablecoin.transfer(msg.sender, usdcOwed),
            "USDC transfer failed"
        );

        emit Redeemed(msg.sender, shareAmount, usdcOwed);
    }

    /**
     * @notice Updates target weights (requires rebalance to take effect)
     * @param stockAddresses Array of stock addresses
     * @param weights Array of new weights in basis points
     */
    function updateTargetWeights(
        address[] calldata stockAddresses,
        uint256[] calldata weights
    ) external onlyFundManager {
        require(stockAddresses.length == weights.length, "Array length mismatch");
        require(stockAddresses.length == stocks.length, "Must provide all stocks");

        // Validate weights sum to 10000
        uint256 totalWeight = 0;
        for (uint256 i = 0; i < weights.length; i++) {
            totalWeight += weights[i];
            targetWeights[stockAddresses[i]] = weights[i];
        }
        require(totalWeight == TOTAL_WEIGHT_BPS, "Weights must sum to 10000");

        emit WeightsUpdated(stockAddresses, weights);
    }

    /**
     * @notice Updates the fund manager address
     * @param newManager Address of the new fund manager
     */
    function updateFundManager(address newManager) external onlyFundManager {
        require(newManager != address(0), "Invalid manager address");
        address oldManager = fundManager;
        fundManager = newManager;
        emit FundManagerUpdated(oldManager, newManager);
    }

    /**
     * @notice Calculates NAV per share
     * @return NAV per share in USD (18 decimals)
     */
    function getNavPerShare() public view returns (uint256) {
        uint256 totalSupply = fundToken.totalSupply();
        if (totalSupply == 0) {
            return 1e18; // Initial NAV = 1.0
        }

        uint256 totalNav = getTotalNav();
        return (totalNav * 1e18) / totalSupply;
    }

    /**
     * @notice Calculates total NAV of the fund
     * @return Total NAV in USD (18 decimals)
     */
    function getTotalNav() public view returns (uint256) {
        uint256 totalValue = 0;

        // Add value of all stock holdings
        for (uint256 i = 0; i < stocks.length; i++) {
            uint256 holdings = assetPool.fundHoldings(address(this), stocks[i]);
            if (holdings > 0) {
                uint256 price = navOracle.getPrice(stocks[i]);
                totalValue += (holdings * price) / 1e18;
            }
        }

        // Add cash balance (convert from 6 decimals to 18 decimals)
        uint256 cashBalance = assetPool.fundCashBalance(address(this));
        totalValue += cashBalance * 1e12;

        return totalValue;
    }

    /**
     * @notice Calculates rebalance needs for this fund
     * @return stockAddresses Array of stock addresses
     * @return deltas Array of amounts to buy (positive) or sell (negative), in 18 decimals
     */
    function calculateRebalanceNeeds() external view returns (
        address[] memory stockAddresses,
        int256[] memory deltas
    ) {
        uint256 totalNav = getTotalNav();
        stockAddresses = stocks;
        deltas = new int256[](stocks.length);

        for (uint256 i = 0; i < stocks.length; i++) {
            // Target value for this stock
            uint256 targetValue = (totalNav * targetWeights[stocks[i]]) / TOTAL_WEIGHT_BPS;
            
            // Current value of holdings
            uint256 currentHoldings = assetPool.fundHoldings(address(this), stocks[i]);
            uint256 stockPrice = navOracle.getPrice(stocks[i]);
            uint256 currentValue = (currentHoldings * stockPrice) / 1e18;
            
            // Calculate delta
            if (targetValue > currentValue) {
                // Need to buy
                uint256 usdDelta = targetValue - currentValue;
                uint256 stockDelta = (usdDelta * 1e18) / stockPrice;
                deltas[i] = int256(stockDelta);
            } else if (currentValue > targetValue) {
                // Need to sell
                uint256 usdDelta = currentValue - targetValue;
                uint256 stockDelta = (usdDelta * 1e18) / stockPrice;
                deltas[i] = -int256(stockDelta);
            } else {
                deltas[i] = 0;
            }
        }
    }

    /**
     * @notice Gets the list of stocks in the fund
     * @return Array of stock addresses
     */
    function getStocks() external view returns (address[] memory) {
        return stocks;
    }

    /**
     * @notice Gets target weight for a specific stock
     * @param stock Stock address
     * @return Weight in basis points
     */
    function getTargetWeight(address stock) external view returns (uint256) {
        return targetWeights[stock];
    }
}
