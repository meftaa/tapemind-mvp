// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

/// @title TapeMind Test Token (NOT BEM)
/// @notice A TEST-ONLY ERC-20 for validating TapeMind's wallet flow on a PUBLIC TEST NETWORK.
///         It is NOT TapeOut's BEM, is not backed by or exchangeable for BEM, and has no value.
///         Deploy it only on a test network, from a test-only account, and never on a mainnet.
/// @dev Deliberately minimal: a FIXED supply of 1,000,000 TMTEST is minted once, to the deployer, in
///      the constructor. The constructor takes no arguments, so deploying needs no input.
///      No owner, no admin, no later minting or burning, no pause, no blacklist, no fee or tax,
///      no upgrade path, no self-destruct, no delegatecall, no external calls, no ether accepted.
///      8 decimals, the same as TapeOut's BEM as stated in TAP-11, so the wallet flow exercises
///      the same amount handling. Prepared by TapeMind; not audited.
contract TapeMindTestToken {
    string public constant name = "TapeMind Test Token - NOT BEM";
    string public constant symbol = "TMTEST";
    uint8 public constant decimals = 8;

    /// 1,000,000 TMTEST in base units (8 decimals): 1_000_000 * 10**8 = 100_000_000_000_000.
    uint256 public constant totalSupply = 1_000_000 * 10 ** 8;
    mapping(address => uint256) public balanceOf;
    mapping(address => mapping(address => uint256)) public allowance;

    event Transfer(address indexed from, address indexed to, uint256 value);
    event Approval(address indexed owner, address indexed spender, uint256 value);

    /// The whole fixed supply goes to the deploying account, once.
    constructor() {
        balanceOf[msg.sender] = totalSupply;
        emit Transfer(address(0), msg.sender, totalSupply);
    }

    function transfer(address to, uint256 value) external returns (bool) {
        _transfer(msg.sender, to, value);
        return true;
    }

    function approve(address spender, uint256 value) external returns (bool) {
        allowance[msg.sender][spender] = value;
        emit Approval(msg.sender, spender, value);
        return true;
    }

    function transferFrom(address from, address to, uint256 value) external returns (bool) {
        uint256 allowed = allowance[from][msg.sender];
        if (allowed != type(uint256).max) {
            require(allowed >= value, "TMTEST: allowance");
            unchecked { allowance[from][msg.sender] = allowed - value; }
        }
        _transfer(from, to, value);
        return true;
    }

    function _transfer(address from, address to, uint256 value) private {
        require(to != address(0), "TMTEST: zero address");
        uint256 balance = balanceOf[from];
        require(balance >= value, "TMTEST: balance");
        // Cannot overflow: every balance is at most totalSupply, which is fixed.
        unchecked {
            balanceOf[from] = balance - value;
            balanceOf[to] += value;
        }
        emit Transfer(from, to, value);
    }
}
