// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {IERC20, SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import {ReentrancyGuard} from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";

contract TrustBridgeEscrowV2 is ReentrancyGuard {
    using SafeERC20 for IERC20;
    enum Status { Unfunded, Funded, Disputed, Released, Refunded }
    struct Escrow {
        address client;
        address freelancer;
        uint256 amount;
        bytes32 agreementHash;
        Status status;
    }

    IERC20 public immutable token;
    address public immutable mediator;
    mapping(bytes32 => Escrow) private records;

    event EscrowDeposited(bytes32 indexed id, address indexed client, address indexed freelancer, uint256 amount, bytes32 agreementHash);
    event EscrowDisputed(bytes32 indexed id, address indexed client, address indexed freelancer, uint256 amount, bytes32 agreementHash);
    event EscrowReleased(bytes32 indexed id, address indexed client, address indexed freelancer, uint256 amount, bytes32 agreementHash);
    event EscrowRefunded(bytes32 indexed id, address indexed client, address indexed freelancer, uint256 amount, bytes32 agreementHash);

    error InvalidTerms();
    error Forbidden();
    error InvalidState();

    constructor(address asset, address arbiter) {
        if (asset.code.length == 0 || arbiter == address(0) || arbiter == asset) revert InvalidTerms();
        token = IERC20(asset);
        mediator = arbiter;
    }

    function getEscrow(bytes32 id) external view returns (Escrow memory) {
        return records[id];
    }

    function deposit(address freelancer, uint256 amount, bytes32 agreementHash) external nonReentrant returns (bytes32 id) {
        if (freelancer == address(0) || freelancer == msg.sender || freelancer == mediator ||
            msg.sender == mediator || amount == 0 || agreementHash == bytes32(0)) revert InvalidTerms();
        id = keccak256(abi.encode(block.chainid, address(this), msg.sender, freelancer, amount, agreementHash));
        if (records[id].status != Status.Unfunded) revert InvalidState();
        records[id] = Escrow(msg.sender, freelancer, amount, agreementHash, Status.Funded);
        uint256 beforeBalance = token.balanceOf(address(this));
        token.safeTransferFrom(msg.sender, address(this), amount);
        if (token.balanceOf(address(this)) != beforeBalance + amount) revert InvalidTerms();
        emit EscrowDeposited(id, msg.sender, freelancer, amount, agreementHash);
    }

    function dispute(bytes32 id) external nonReentrant {
        Escrow storage e = records[id];
        if (e.status != Status.Funded) revert InvalidState();
        if (msg.sender != e.client) revert Forbidden();
        e.status = Status.Disputed;
        emit EscrowDisputed(id, e.client, e.freelancer, e.amount, e.agreementHash);
    }

    function release(bytes32 id) external nonReentrant {
        Escrow storage e = records[id];
        if (e.status != Status.Funded && e.status != Status.Disputed) revert InvalidState();
        if (msg.sender != (e.status == Status.Funded ? e.client : mediator)) revert Forbidden();
        e.status = Status.Released;
        token.safeTransfer(e.freelancer, e.amount);
        emit EscrowReleased(id, e.client, e.freelancer, e.amount, e.agreementHash);
    }

    function refund(bytes32 id) external nonReentrant {
        Escrow storage e = records[id];
        if (e.status != Status.Disputed) revert InvalidState();
        if (msg.sender != mediator) revert Forbidden();
        e.status = Status.Refunded;
        token.safeTransfer(e.client, e.amount);
        emit EscrowRefunded(id, e.client, e.freelancer, e.amount, e.agreementHash);
    }
}
