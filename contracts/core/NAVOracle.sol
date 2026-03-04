// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "@openzeppelin/contracts/access/Ownable.sol";

/**
 * @title NAVOracle
 * @notice Provides price feeds for tokenized stocks
 * @dev Hardcoded prices updated by admin for PoC
 * In production, this would integrate with external oracle services
 */
contract NAVOracle is Ownable {
    // Mapping from stock address to price in USD (18 decimals)
    mapping(address => uint256) public prices;
    
    // Timestamp of last price update
    uint256 public lastUpdateTimestamp;

    // Events
    event PricesUpdated(address[] stocks, uint256[] newPrices, uint256 timestamp);
    event PriceUpdated(address indexed stock, uint256 newPrice, uint256 timestamp);

    /**
     * @notice Constructor sets initial owner
     * @param initialOwner Address that will have admin rights
     */
    constructor(address initialOwner) Ownable(initialOwner) {
        lastUpdateTimestamp = block.timestamp;
    }

    /**
     * @notice Updates prices for multiple stocks
     * @param stocks Array of stock addresses
     * @param newPrices Array of new prices (18 decimals, USD)
     */
    function updatePrices(
        address[] calldata stocks,
        uint256[] calldata newPrices
    ) external onlyOwner {
        require(stocks.length == newPrices.length, "Array length mismatch");
        require(stocks.length > 0, "Empty arrays");

        for (uint256 i = 0; i < stocks.length; i++) {
            require(stocks[i] != address(0), "Invalid stock address");
            require(newPrices[i] > 0, "Price must be positive");
            prices[stocks[i]] = newPrices[i];
        }

        lastUpdateTimestamp = block.timestamp;
        emit PricesUpdated(stocks, newPrices, block.timestamp);
    }

    /**
     * @notice Updates price for a single stock
     * @param stock Stock address
     * @param newPrice New price (18 decimals, USD)
     */
    function updatePrice(address stock, uint256 newPrice) external onlyOwner {
        require(stock != address(0), "Invalid stock address");
        require(newPrice > 0, "Price must be positive");

        prices[stock] = newPrice;
        lastUpdateTimestamp = block.timestamp;
        
        emit PriceUpdated(stock, newPrice, block.timestamp);
    }

    /**
     * @notice Gets price for a stock
     * @param stock Stock address
     * @return Price in USD (18 decimals)
     */
    function getPrice(address stock) external view returns (uint256) {
        uint256 price = prices[stock];
        require(price > 0, "Price not set");
        return price;
    }

    /**
     * @notice Gets prices for multiple stocks
     * @param stocks Array of stock addresses
     * @return Array of prices in USD (18 decimals)
     */
    function getPrices(address[] calldata stocks) external view returns (uint256[] memory) {
        uint256[] memory result = new uint256[](stocks.length);
        for (uint256 i = 0; i < stocks.length; i++) {
            result[i] = prices[stocks[i]];
            require(result[i] > 0, "Price not set");
        }
        return result;
    }
}
