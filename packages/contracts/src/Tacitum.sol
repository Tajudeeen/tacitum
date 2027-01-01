// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

import {FHE, ebool, euint8, euint64, eaddress, externalEuint64} from "@fhevm/solidity/lib/FHE.sol";
import {Pilot, PilotLot, WrapperInfo} from "./Pilot.sol";
import {ZamaConfig} from "@fhevm/solidity/config/ZamaConfig.sol";
import {IERC7984} from "@openzeppelin/confidential-contracts/interfaces/IERC7984.sol";
import {IERC20Metadata} from "@openzeppelin/contracts/token/ERC20/extensions/IERC20Metadata.sol";
import {SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import {ReentrancyGuard} from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";

/// Reviewed non-proxy, fixed-supply PilotLot runtime on chain 97.
library ReviewedLot {
    function validate(IERC20Metadata asset, uint256 units, address seller) internal view {
        require(address(asset).codehash == 0x8cbdced28d2b6010a5b97e2a0795c5a1433d00531a0934e2428301d55aeee0d0, "unsupported lot");
        require(asset.balanceOf(seller) >= units, "insufficient lot");
    }
}

contract Tacitum is ReentrancyGuard {
    using SafeERC20 for IERC20Metadata;
    enum Phase { Draft, Open, Pending, Closed }
    Phase public phase;
    bool public immutable publicBidding;
    address public immutable seller;
    IERC20Metadata public immutable lot;
    IERC7984 public immutable cash;
    uint256 public immutable size;
    uint256 public immutable end;
    uint256 public immutable timeout;
    address public lotOwner;
    address[] public buyers;
    mapping(address => bool) public invited;
    mapping(address => euint64) public deposit;
    mapping(address => euint64) public credit;
    euint64 private reserve;
    euint64 private price;
    euint8 public outcome;
    eaddress public domain;
    event Bid(address indexed buyer);
    event Resolved(address indexed recipient);
    event CashClaimAttempt(address indexed recipient);

    constructor(IERC20Metadata asset, IERC7984 payment, uint256 units, uint256 deadline, bool unrestricted, address[3] memory roster) {
        if (block.chainid == 31337) {
            FHE.setCoprocessor(ZamaConfig.getEthereumCoprocessorConfig());
        } else {
            Pilot.configure();
            require(address(payment) == Pilot.CASH, "pilot pair");
            WrapperInfo wrapper = WrapperInfo(Pilot.CASH);
            require(wrapper.underlying() == Pilot.BASE && wrapper.rate() == 1, "wrapper changed");
            if (address(asset) == address(0)) {
                require(units == 10e6, "pilot size");
                asset = new PilotLot(msg.sender);
            } else {
                ReviewedLot.validate(asset, units, msg.sender);
            }
        }
        require(address(asset) != address(payment) && asset.decimals() == 6 && payment.decimals() == 6, "pair");
        require(units > 0 && deadline > block.timestamp, "terms");
        seller = msg.sender;
        lot = asset;
        cash = payment;
        size = units;
        end = deadline;
        timeout = deadline + 1 hours;
        publicBidding = unrestricted;
        for (uint256 i; i < 3; ++i) {
            address a = roster[i];
            if (unrestricted) {
                require(a == address(0), "unexpected roster");
                continue;
            }
            require(a != address(0) && a != seller && a != address(this) && !invited[a], "roster");
            invited[a] = true;
        }
    }

    function createRFQ(externalEuint64 input, bytes calldata proof) external nonReentrant {
        require(msg.sender == seller && phase == Phase.Draft && block.timestamp < end, "draft");
        require(proof.length != 0, "missing proof");
        reserve = FHE.fromExternal(input, proof);
        FHE.allowThis(reserve);
        uint256 beforeLot = lot.balanceOf(address(this));
        lot.safeTransferFrom(seller, address(this), size);
        require(lot.balanceOf(address(this)) == beforeLot + size, "short lot");
        phase = Phase.Open;
    }

    function submitBid(externalEuint64 input, bytes calldata proof) external nonReentrant {
        require(phase == Phase.Open && block.timestamp < end, "closed");
        require(msg.sender != seller && (publicBidding || invited[msg.sender]), "ineligible");
        require(!FHE.isInitialized(deposit[msg.sender]), "ineligible");
        require(buyers.length < 3, "full");
        require(proof.length != 0, "missing proof");
        euint64 requested = FHE.fromExternal(input, proof);
        FHE.allowTransient(requested, address(cash));
        euint64 actual = cash.confidentialTransferFrom(msg.sender, address(this), requested);
        FHE.allowThis(actual);
        FHE.allow(actual, msg.sender);
        deposit[msg.sender] = actual;
        buyers.push(msg.sender);
        emit Bid(msg.sender);
    }

    function bidCount() external view returns (uint256) { return buyers.length; }

    function finalizeRFQ() external nonReentrant {
        require(phase == Phase.Open && block.timestamp >= end && block.timestamp < timeout, "window");
        if (buyers.length < 2) { _close(0); return; }
        euint64 high = FHE.asEuint64(0);
        euint64 second = high;
        euint8 best = FHE.asEuint8(0);
        for (uint8 i; i < buyers.length; ++i) {
            euint64 amount = deposit[buyers[i]];
            // Strict comparison keeps the earlier winner. A tie still raises second.
            ebool leads = FHE.gt(amount, high);
            second = FHE.select(leads, high, FHE.max(amount, second));
            best = FHE.select(leads, FHE.asEuint8(i + 1), best);
            high = FHE.select(leads, amount, high);
        }
        ebool sold = FHE.and(FHE.gt(second, uint64(0)), FHE.ge(high, reserve));
        price = FHE.max(second, reserve);
        FHE.allowThis(price);
        outcome = FHE.select(sold, best, FHE.asEuint8(0));
        domain = FHE.asEaddress(address(this));
        FHE.makePubliclyDecryptable(outcome);
        FHE.makePubliclyDecryptable(domain);
        phase = Phase.Pending;
    }

    function resolve(uint8 result, bytes calldata proof) external nonReentrant {
        require(phase == Phase.Pending && block.timestamp < timeout, "not pending");
        bytes32[] memory handles = new bytes32[](2);
        handles[0] = euint8.unwrap(outcome);
        handles[1] = eaddress.unwrap(domain);
        FHE.checkSignatures(handles, abi.encode(result, address(this)), proof);
        _close(result);
    }

    function cancel() external nonReentrant {
        require(msg.sender == seller && phase == Phase.Open && buyers.length == 0, "cannot cancel");
        _close(0);
    }

    function expire() external nonReentrant {
        require((phase == Phase.Open || phase == Phase.Pending) && block.timestamp >= timeout, "not expired");
        _close(0);
    }

    function _close(uint8 result) private {
        phase = Phase.Closed;
        lotOwner = result == 0 ? seller : buyers[result - 1];
        if (result != 0) _credit(seller, price);
        for (uint256 i; i < buyers.length; ++i) {
            address buyer = buyers[i];
            euint64 paid = deposit[buyer];
            _credit(buyer, buyer == lotOwner ? FHE.sub(paid, price) : paid);
        }
        emit Resolved(lotOwner);
    }

    function _credit(address user, euint64 value) private {
        credit[user] = value;
        FHE.allowThis(value);
        FHE.allow(value, user);
    }

    function claimCash() external nonReentrant {
        euint64 due = credit[msg.sender];
        require(FHE.isInitialized(due), "no credit");
        FHE.allowTransient(due, address(cash));
        euint64 moved = cash.confidentialTransfer(msg.sender, due);
        _credit(msg.sender, FHE.sub(due, moved));
        emit CashClaimAttempt(msg.sender);
    }

    function claimLot() external nonReentrant {
        require(msg.sender == lotOwner, "not owner");
        lotOwner = address(0);
        uint256 beforeRecipient = lot.balanceOf(msg.sender);
        uint256 beforeEscrow = lot.balanceOf(address(this));
        lot.safeTransfer(msg.sender, size);
        require(lot.balanceOf(msg.sender) == beforeRecipient + size &&
            lot.balanceOf(address(this)) == beforeEscrow - size, "inexact delivery");
    }
}
