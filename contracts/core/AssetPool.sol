// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import "@openzeppelin/contracts/access/Ownable.sol";

/**
 * @title AssetPool
 * @notice Central pool that holds all tokenized stocks
 * @dev Tracks each fund's allocation (claim) on the pool
 * Funds don't directly own assets - they have allocations tracked here
 */
contract AssetPool is Ownable {
    // Mapping: fund address => stock address => amount held
    mapping(address => mapping(address => uint256)) public fundHoldings;
    
    // Mapping: fund address => cash balance (stablecoin)
    mapping(address => uint256) public fundCashBalance;
    
    // Mapping: stock address => total amount in pool
    mapping(address => uint256) public totalPoolHoldings;
    
    // Total cash in pool
    uint256 public totalPoolCash;
    
    // Registered funds
    address[] public registeredFunds;
    mapping(address => bool) public isFundRegistered;
    
    // Registered stocks
    address[] public registeredStocks;
    mapping(address => bool) public isStockRegistered;
    
    // Stablecoin address
    address public immutable stablecoin;
    
    // RebalanceEngine address (authorized to do internal transfers)
    address public rebalanceEngine;

    // Events
    event FundRegistered(address indexed fund);
    event StockRegistered(address indexed stock);
    event AllocationIncreased(address indexed fund, address indexed stock, uint256 amount);
    event AllocationDecreased(address indexed fund, address indexed stock, uint256 amount);
    event InternalTransfer(address indexed fromFund, address indexed toFund, address indexed stock, uint256 amount);
    event CashDeposited(address indexed fund, uint256 amount);
    event CashWithdrawn(address indexed fund, uint256 amount);
    event RebalanceEngineSet(address indexed engine);

    /**
     * @notice Constructor sets stablecoin address
     * @param stablecoinAddress Address of the stablecoin (USDC)
     * @param initialOwner Address that will have admin rights
     */
    constructor(address stablecoinAddress, address initialOwner) Ownable(initialOwner) {
        require(stablecoinAddress != address(0), "Invalid stablecoin address");
        stablecoin = stablecoinAddress;
    }

    /**
     * @notice Sets the rebalance engine address (authorized for internal transfers)
     * @param engine Address of the RebalanceEngine contract
     */
    function setRebalanceEngine(address engine) external onlyOwner {
        require(engine != address(0), "Invalid engine address");
        rebalanceEngine = engine;
        emit RebalanceEngineSet(engine);
    }

    /**
     * @notice Registers a fund in the pool
     * @param fund Address of the fund contract
     */
    function registerFund(address fund) external onlyOwner {
        require(fund != address(0), "Invalid fund address");
        require(!isFundRegistered[fund], "Fund already registered");
        
        registeredFunds.push(fund);
        isFundRegistered[fund] = true;
        
        emit FundRegistered(fund);
    }

    /**
     * @notice Registers a stock in the pool
     * @param stock Address of the tokenized stock contract
     */
    function registerStock(address stock) external onlyOwner {
        require(stock != address(0), "Invalid stock address");
        require(!isStockRegistered[stock], "Stock already registered");
        
        registeredStocks.push(stock);
        isStockRegistered[stock] = true;
        
        emit StockRegistered(stock);
    }

    /**
     * @notice Increases a fund's allocation to a stock
     * @param fund Fund address
     * @param stock Stock address
     * @param amount Amount to increase (18 decimals)
     */
    function increaseAllocation(
        address fund,
        address stock,
        uint256 amount
    ) external {
        require(msg.sender == fund || msg.sender == owner(), "Unauthorized");
        require(isFundRegistered[fund], "Fund not registered");
        require(isStockRegistered[stock], "Stock not registered");
        require(amount > 0, "Amount must be positive");

        fundHoldings[fund][stock] += amount;
        totalPoolHoldings[stock] += amount;

        emit AllocationIncreased(fund, stock, amount);
    }

    /**
     * @notice Decreases a fund's allocation to a stock
     * @param fund Fund address
     * @param stock Stock address
     * @param amount Amount to decrease (18 decimals)
     */
    function decreaseAllocation(
        address fund,
        address stock,
        uint256 amount
    ) external {
        require(msg.sender == fund || msg.sender == owner(), "Unauthorized");
        require(isFundRegistered[fund], "Fund not registered");
        require(fundHoldings[fund][stock] >= amount, "Insufficient holdings");
        require(amount > 0, "Amount must be positive");

        fundHoldings[fund][stock] -= amount;
        totalPoolHoldings[stock] -= amount;

        emit AllocationDecreased(fund, stock, amount);
    }

    /**
     * @notice Internal transfer between funds (used during rebalancing)
     * @param fromFund Source fund address
     * @param toFund Destination fund address
     * @param stock Stock address
     * @param amount Amount to transfer (18 decimals)
     */
    function internalTransfer(
        address fromFund,
        address toFund,
        address stock,
        uint256 amount
    ) external {
        require(msg.sender == rebalanceEngine, "Only rebalance engine");
        require(isFundRegistered[fromFund], "From fund not registered");
        require(isFundRegistered[toFund], "To fund not registered");
        require(isStockRegistered[stock], "Stock not registered");
        require(fundHoldings[fromFund][stock] >= amount, "Insufficient holdings");
        require(amount > 0, "Amount must be positive");

        fundHoldings[fromFund][stock] -= amount;
        fundHoldings[toFund][stock] += amount;

        emit InternalTransfer(fromFund, toFund, stock, amount);
    }

    /**
     * @notice Deposits cash (stablecoin) to a fund's balance
     * @param fund Fund address
     * @param amount Amount to deposit (6 decimals for USDC)
     */
    function depositCash(address fund, uint256 amount) external {
        require(msg.sender == fund || msg.sender == owner(), "Unauthorized");
        require(isFundRegistered[fund], "Fund not registered");
        require(amount > 0, "Amount must be positive");

        fundCashBalance[fund] += amount;
        totalPoolCash += amount;

        // Transfer stablecoin from caller to pool
        require(
            IERC20(stablecoin).transferFrom(msg.sender, address(this), amount),
            "Transfer failed"
        );

        emit CashDeposited(fund, amount);
    }

    /**
     * @notice Withdraws cash (stablecoin) from a fund's balance
     * @param fund Fund address
     * @param amount Amount to withdraw (6 decimals for USDC)
     */
    function withdrawCash(address fund, uint256 amount) external {
        require(msg.sender == fund || msg.sender == owner(), "Unauthorized");
        require(isFundRegistered[fund], "Fund not registered");
        require(fundCashBalance[fund] >= amount, "Insufficient cash");
        require(amount > 0, "Amount must be positive");

        fundCashBalance[fund] -= amount;
        totalPoolCash -= amount;

        // Transfer stablecoin from pool to caller
        require(
            IERC20(stablecoin).transfer(msg.sender, amount),
            "Transfer failed"
        );

        emit CashWithdrawn(fund, amount);
    }

    /**
     * @notice Gets a fund's holdings for a specific stock
     * @param fund Fund address
     * @param stock Stock address
     * @return Amount held (18 decimals)
     */
    function getFundHolding(address fund, address stock) external view returns (uint256) {
        return fundHoldings[fund][stock];
    }

    /**
     * @notice Gets all of a fund's stock holdings
     * @param fund Fund address
     * @return stocks Array of stock addresses
     * @return amounts Array of amounts held (18 decimals)
     */
    function getFundHoldings(address fund) external view returns (
        address[] memory stocks,
        uint256[] memory amounts
    ) {
        stocks = registeredStocks;
        amounts = new uint256[](stocks.length);
        
        for (uint256 i = 0; i < stocks.length; i++) {
            amounts[i] = fundHoldings[fund][stocks[i]];
        }
    }

    /**
     * @notice Gets the count of registered funds
     * @return Number of registered funds
     */
    function getRegisteredFundsCount() external view returns (uint256) {
        return registeredFunds.length;
    }

    /**
     * @notice Gets the count of registered stocks
     * @return Number of registered stocks
     */
    function getRegisteredStocksCount() external view returns (uint256) {
        return registeredStocks.length;
    }

    /**
     * @notice Gets all registered stock addresses
     * @return Array of stock addresses
     */
    function getRegisteredStocks() external view returns (address[] memory) {
        return registeredStocks;
    }

    /**
     * @notice Gets all registered fund addresses
     * @return Array of fund addresses
     */
    function getRegisteredFunds() external view returns (address[] memory) {
        return registeredFunds;
    }
}
