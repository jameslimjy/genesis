// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "@openzeppelin/contracts/token/ERC20/ERC20.sol";

/**
 * @title Stablecoin
 * @notice Mock USDC token for demo purposes
 * @dev 6 decimals to match real USDC
 * Anyone can mint for demo purposes - not for production use
 */
contract Stablecoin is ERC20 {
    /**
     * @notice Constructor sets token name and symbol
     */
    constructor() ERC20("USD Coin", "USDC") {}

    /**
     * @notice Returns 6 decimals to match real USDC
     */
    function decimals() public pure override returns (uint8) {
        return 6;
    }

    /**
     * @notice Allows anyone to mint tokens for demo purposes
     * @param to Address to mint tokens to
     * @param amount Amount to mint (in USDC with 6 decimals)
     */
    function mint(address to, uint256 amount) external {
        _mint(to, amount);
    }
}
