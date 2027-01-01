// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {ERC20} from "@openzeppelin/contracts/token/ERC20/ERC20.sol";
import {ERC7984} from "@openzeppelin/confidential-contracts/token/ERC7984/ERC7984.sol";
import {ZamaEthereumConfig} from "@fhevm/solidity/config/ZamaConfig.sol";
import {FHE, euint64} from "@fhevm/solidity/lib/FHE.sol";

contract TestLot is ERC20 {
    constructor() ERC20("Local lot","LOT") {
        require(block.chainid == 31337);
        _mint(msg.sender,1000);
    }
    function decimals() public pure override returns (uint8) { return 6; }
}

contract TestCash is ERC7984, ZamaEthereumConfig {
    constructor() ERC7984("Local cash","CASH","") { require(block.chainid == 31337); }
    // Test-only simulation of a wrapper that stalls or pays only part of a claim.
    address private cappedSender;
    uint64 private cap;
    function setCap(address sender, uint64 units) external {
        require(sender != address(0));
        cappedSender = sender;
        cap = units;
    }
    function _update(address from, address to, euint64 amount) internal override returns (euint64) {
        if (from != address(0) && from == cappedSender) amount = FHE.min(amount, cap);
        return super._update(from, to, amount);
    }
    function mint(address to, uint64 amount) external { _mint(to,FHE.asEuint64(amount)); }
}

import {ReviewedLot} from "./Tacitum.sol";
import {IERC20Metadata} from "@openzeppelin/contracts/token/ERC20/extensions/IERC20Metadata.sol";

contract LotReviewFixture {
    function check(IERC20Metadata asset, uint256 units) external view {
        ReviewedLot.validate(asset, units, msg.sender);
    }
}
