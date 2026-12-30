// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

interface IERC20Minimal {
    function transfer(address to, uint256 amount) external returns (bool);
    function transferFrom(address from, address to, uint256 amount) external returns (bool);
}

/// @title TrustBridgeEscrow
/// @notice Minimal milestone escrow holding an ERC-20 testnet token (e.g. MockUSDC).
/// @dev Only the depositing client can call release() for a funded milestone.
///      Zero external imports so it compiles cleanly in Remix IDE.
contract TrustBridgeEscrow {
    struct EscrowRecord {
        address client;
        address freelancer;
        uint256 amount;
        bool released;
    }

    IERC20Minimal public immutable token;
    mapping(uint256 => EscrowRecord) public escrows;

    bool private locked;

    event MilestoneDeposited(
        uint256 indexed milestoneId,
        address indexed client,
        address indexed freelancer,
        uint256 amount
    );
    event MilestoneReleased(
        uint256 indexed milestoneId,
        address indexed client,
        address indexed freelancer,
        uint256 amount
    );

    modifier nonReentrant() {
        require(!locked, "Reentrancy blocked");
        locked = true;
        _;
        locked = false;
    }

    constructor(address tokenAddress) {
        require(tokenAddress != address(0), "Token address required");
        token = IERC20Minimal(tokenAddress);
    }

    function deposit(uint256 milestoneId, address freelancer, uint256 amount) external nonReentrant {
        require(freelancer != address(0), "Freelancer address required");
        require(freelancer != msg.sender, "Client and freelancer must differ");
        require(amount > 0, "Amount must be > 0");
        require(escrows[milestoneId].amount == 0, "Milestone already funded");

        escrows[milestoneId] = EscrowRecord({
            client: msg.sender,
            freelancer: freelancer,
            amount: amount,
            released: false
        });

        bool ok = token.transferFrom(msg.sender, address(this), amount);
        require(ok, "Token transfer failed");

        emit MilestoneDeposited(milestoneId, msg.sender, freelancer, amount);
    }

    function release(uint256 milestoneId) external nonReentrant {
        EscrowRecord storage record = escrows[milestoneId];
        require(record.amount > 0, "Milestone not funded");
        require(msg.sender == record.client, "Only client can release");
        require(!record.released, "Already released");

        record.released = true;

        bool ok = token.transfer(record.freelancer, record.amount);
        require(ok, "Token release failed");

        emit MilestoneReleased(milestoneId, record.client, record.freelancer, record.amount);
    }

    function getEscrow(uint256 milestoneId)
        external
        view
        returns (address client, address freelancer, uint256 amount, bool released)
    {
        EscrowRecord storage record = escrows[milestoneId];
        return (record.client, record.freelancer, record.amount, record.released);
    }
}
