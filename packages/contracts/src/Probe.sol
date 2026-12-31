// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;
import {FHE, euint64, euint8, externalEuint64} from "@fhevm/solidity/lib/FHE.sol";
import {IERC7984} from "@openzeppelin/confidential-contracts/interfaces/IERC7984.sol";
import {Pilot, WrapperInfo} from "./Pilot.sol";

interface Mock {
    function mint(address,uint256) external;
    function approve(address,uint256) external returns(bool);
    function balanceOf(address) external view returns(uint256);
}

/// Constructor eth_call only. Never deploy. No persisted balances.
contract Probe {
    constructor(externalEuint64 input, bytes memory proof) {
        Pilot.configure();
        Mock base = Mock(Pilot.BASE);
        base.mint(address(this), 10e6);
        require(base.approve(Pilot.CASH, 10e6));
        require(WrapperInfo(Pilot.CASH).wrap(address(this), 10e6) != bytes32(0));
        require(base.balanceOf(address(this)) == 0);
        euint64 a = proof.length == 0 ? FHE.asEuint64(3e6) : FHE.fromExternal(input, proof);
        FHE.allowTransient(a, Pilot.CASH);
        euint64 moved = IERC7984(Pilot.CASH).confidentialTransfer(msg.sender,a);
        require(FHE.isAllowed(moved,address(this)), "credit access");
        euint64 second = FHE.min(moved,FHE.asEuint64(2e6));
        euint8 winner = FHE.select(FHE.and(FHE.gt(second,uint64(0)),FHE.ge(moved,second)),FHE.asEuint8(1),FHE.asEuint8(0));
        FHE.makePubliclyDecryptable(winner);
        FHE.makePubliclyDecryptable(FHE.asEaddress(address(this)));
    }
}
