// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "./AssetPool.sol";
import "./Fund.sol";
import "./NAVOracle.sol";

/**
 * @title RebalanceEngine
 * @notice Handles cross-fund netting and rebalancing
 * @dev Simplified version focusing on core cross-fund netting functionality
 */
contract RebalanceEngine {
    AssetPool public immutable assetPool;
    NAVOracle public immutable navOracle;

    struct InternalTransfer {
        address fromFund;
        address toFund;
        address stock;
        uint256 amount;
    }

    struct ExternalTrade {
        address stock;
        int256 amount; // positive = buy, negative = sell
    }

    struct RebalanceReport {
        uint256 internalTransferCount;
        uint256 externalTradeCount;
        uint256 totalValueTransferredInternally;
        uint256 totalValueTradedExternally;
    }

    event RebalanceExecuted(
        uint256 internalTransfers,
        uint256 externalTrades
    );
    event InternalTransferExecuted(
        address indexed fromFund,
        address indexed toFund,
        address indexed stock,
        uint256 amount
    );
    event ExternalTradeQueued(
        address indexed stock,
        int256 amount
    );

    constructor(address assetPoolAddress, address navOracleAddress) {
        require(assetPoolAddress != address(0), "Invalid asset pool");
        require(navOracleAddress != address(0), "Invalid oracle");
        
        assetPool = AssetPool(assetPoolAddress);
        navOracle = NAVOracle(navOracleAddress);
    }

    /**
     * @notice Triggers a simplified rebalance across all funds
     * @return report Detailed report of the rebalance operation
     */
    function triggerRebalance() external returns (RebalanceReport memory report) {
        address[] memory funds = assetPool.getRegisteredFunds();
        address[] memory stocks = assetPool.getRegisteredStocks();
        
        require(funds.length > 0, "No funds registered");
        require(stocks.length > 0, "No stocks registered");

        uint256 totalInternalTransfers = 0;
        uint256 totalExternalTrades = 0;
        uint256 totalInternalValue = 0;
        uint256 totalExternalValue = 0;

        // Process each stock separately to avoid stack too deep
        for (uint256 s = 0; s < stocks.length; s++) {
            (
                uint256 internalCount,
                uint256 externalCount,
                uint256 internalValue,
                uint256 externalValue
            ) = _processStockRebalance(funds, stocks[s]);
            
            totalInternalTransfers += internalCount;
            totalExternalTrades += externalCount;
            totalInternalValue += internalValue;
            totalExternalValue += externalValue;
        }

        report = RebalanceReport({
            internalTransferCount: totalInternalTransfers,
            externalTradeCount: totalExternalTrades,
            totalValueTransferredInternally: totalInternalValue,
            totalValueTradedExternally: totalExternalValue
        });

        emit RebalanceExecuted(totalInternalTransfers, totalExternalTrades);
        return report;
    }

    /**
     * @notice Processes rebalance for a single stock across all funds
     */
    function _processStockRebalance(
        address[] memory funds,
        address stock
    ) private returns (
        uint256 internalCount,
        uint256 externalCount,
        uint256 internalValue,
        uint256 externalValue
    ) {
        uint256 stockPrice = navOracle.getPrice(stock);
        int256 netAmount = 0;

        // Collect needs for this stock from all funds
        int256[] memory needs = new int256[](funds.length);
        for (uint256 i = 0; i < funds.length; i++) {
            needs[i] = _getFundNeedForStock(funds[i], stock);
            netAmount += needs[i];
        }

        // Match buyers with sellers
        for (uint256 i = 0; i < funds.length; i++) {
            if (needs[i] < 0) { // Seller
                for (uint256 j = 0; j < funds.length; j++) {
                    if (needs[j] > 0 && needs[i] < 0) { // Buyer and seller both still have needs
                        uint256 transferAmount = _min(uint256(needs[j]), uint256(-needs[i]));
                        
                        // Execute internal transfer
                        assetPool.internalTransfer(funds[i], funds[j], stock, transferAmount);
                        
                        internalCount++;
                        internalValue += (transferAmount * stockPrice) / 1e18;
                        
                        needs[i] += int256(transferAmount);
                        needs[j] -= int256(transferAmount);
                        
                        emit InternalTransferExecuted(funds[i], funds[j], stock, transferAmount);
                    }
                }
            }
        }

        // Queue external trade for net residual
        if (netAmount != 0) {
            externalCount = 1;
            uint256 absAmount = netAmount > 0 ? uint256(netAmount) : uint256(-netAmount);
            externalValue = (absAmount * stockPrice) / 1e18;
            emit ExternalTradeQueued(stock, netAmount);
        }

        return (internalCount, externalCount, internalValue, externalValue);
    }

    /**
     * @notice Gets a fund's need for a specific stock (positive = buy, negative = sell)
     */
    function _getFundNeedForStock(address fund, address stock) private view returns (int256) {
        Fund fundContract = Fund(fund);
        (address[] memory stocks, int256[] memory deltas) = fundContract.calculateRebalanceNeeds();
        
        for (uint256 i = 0; i < stocks.length; i++) {
            if (stocks[i] == stock) {
                return deltas[i];
            }
        }
        
        return 0;
    }

    /**
     * @notice Helper function to get minimum of two uint256 values
     */
    function _min(uint256 a, uint256 b) private pure returns (uint256) {
        return a < b ? a : b;
    }
}
