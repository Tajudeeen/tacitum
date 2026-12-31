// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;
import {ERC20} from "@openzeppelin/contracts/token/ERC20/ERC20.sol";
import {CoprocessorConfig} from "@fhevm/solidity/config/ZamaConfig.sol";
import {FHE} from "@fhevm/solidity/lib/FHE.sol";

library Pilot {
    address constant CASH = 0xbD875FBC6048461f703691793049Da082CeF9e78;
    address constant BASE = 0xF468c93b4F9c5Fc72698d0674B7C5c61ceD124DC;
    function configure() internal {
        require(block.chainid == 97, "BSC testnet only");
        FHE.setCoprocessor(CoprocessorConfig({
            ACLAddress:0x9Adac873Ae2f737AF011f0778305Cff0B220ac36,
            CoprocessorAddress:0x24f6bBCd97E2FE90E43cb9C32B89A9828d8Ece08,
            KMSVerifierAddress:0x1F7CAD0c05fDED5F988683AdfDB4F242b310cdcB
        }));
    }
}

interface WrapperInfo {
    function underlying() external view returns(address);
    function rate() external view returns(uint256);
    function wrap(address,uint256) external returns(bytes32);
}

/// A single test-only supply per auction. No future mint authority.
contract PilotLot is ERC20 {
    constructor(address owner) ERC20("Tacitum test lot", "tLOT") {
        require(block.chainid == 97);
        _mint(owner, 10e6);
    }
    function decimals() public pure override returns (uint8) { return 6; }
}
