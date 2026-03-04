// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "@openzeppelin/contracts/token/ERC20/ERC20.sol";
import "@openzeppelin/contracts/access/Ownable.sol";

/**
 * @title TokenizedStock
 * @notice Represents a tokenized stock (e.g., TSLA, AAPL)
 * @dev ERC20 token with 18 decimals
 * Only admin can mint/burn to simulate external trade settlement
 */
contract TokenizedStock is ERC20, Ownable {
    string private _stockSymbol;

    /**
     * @notice Constructor sets token name and symbol
     * @param name Token name (e.g., "Tesla Inc")
     * @param symbol Token symbol (e.g., "TSLA")
     * @param initialOwner Address that will have admin rights
     */
    constructor(
        string memory name,
        string memory symbol,
        address initialOwner
    ) ERC20(name, symbol) Ownable(initialOwner) {
        _stockSymbol = symbol;
    }

    /**
     * @notice Mints tokens to simulate acquiring stock from external markets
     * @param to Address to mint tokens to
     * @param amount Amount to mint (18 decimals)
     */
    function mint(address to, uint256 amount) external onlyOwner {
        _mint(to, amount);
    }

    /**
     * @notice Burns tokens to simulate selling stock on external markets
     * @param from Address to burn tokens from
     * @param amount Amount to burn (18 decimals)
     */
    function burn(address from, uint256 amount) external onlyOwner {
        _burn(from, amount);
    }
}
