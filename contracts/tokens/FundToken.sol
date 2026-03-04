// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "@openzeppelin/contracts/token/ERC20/ERC20.sol";

/**
 * @title FundToken
 * @notice Represents investor shares in a fund
 * @dev ERC20 token with 18 decimals
 * Only the associated Fund contract can mint and burn tokens
 */
contract FundToken is ERC20 {
    address public immutable fund;

    /**
     * @notice Constructor sets token name, symbol, and fund address
     * @param name Token name (e.g., "Genesis Fund A Shares")
     * @param symbol Token symbol (e.g., "GFA")
     * @param fundAddress Address of the Fund contract that controls minting/burning
     */
    constructor(
        string memory name,
        string memory symbol,
        address fundAddress
    ) ERC20(name, symbol) {
        require(fundAddress != address(0), "Invalid fund address");
        fund = fundAddress;
    }

    /**
     * @notice Modifier to restrict function access to the Fund contract only
     */
    modifier onlyFund() {
        require(msg.sender == fund, "Only fund can call");
        _;
    }

    /**
     * @notice Mints new fund tokens when investor subscribes
     * @param to Address to mint tokens to
     * @param amount Amount to mint (18 decimals)
     */
    function mint(address to, uint256 amount) external onlyFund {
        _mint(to, amount);
    }

    /**
     * @notice Burns fund tokens when investor redeems
     * @param from Address to burn tokens from
     * @param amount Amount to burn (18 decimals)
     */
    function burn(address from, uint256 amount) external onlyFund {
        _burn(from, amount);
    }
}
