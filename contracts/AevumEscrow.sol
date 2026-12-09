// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

/// @title AevumEscrow — merchant checkout escrow for tUSD8 on Aevum Testnet
/// @author Built for Aevum Builder Challenge #1 (DoraHacks / QDay), Nov 2026.
/// @notice One end-to-end flow, written from scratch for this challenge
///         (NOT a copy of the starter kit's Checkout.sol, which pays the
///         merchant immediately with no escrow):
///           1. Buyer locks tUSD8 for one invoice (orderId) in this contract.
///           2. Merchant marks the order delivered.
///           3. Buyer confirms receipt -> funds release to the merchant.
///         Safety rails:
///           - If the merchant never delivers by the deadline, the buyer
///             refunds (refund()). Delivery must be marked BEFORE the
///             deadline: at the deadline the refund window opens and a
///             late markDelivered() reverts, so the merchant cannot block
///             the refund by claiming delivery at the last second.
///           - If the buyer never confirms after delivery, anyone can
///             release after the deadline (releaseAfterDeadline()), so a
///             buyer cannot grief the merchant by stalling forever.
///           - The buyer can cancel (full refund) while the order is still
///             Locked and undelivered.
///           - Orders record the amount that ACTUALLY arrived from
///             transferFrom (balance delta), so a fee-on-transfer token
///             can never make the escrow owe more than it holds.
///           - Confirmation of Payee: a merchant may register a
///             human-readable name; the buyer must pass the exact registered
///             name when creating the order, otherwise creation reverts.
///           - No fees, no admin backdoor, no partial release, no upgrade.
///         Test tokens only. Runs on Aevum Testnet (chain 44005) with the
///         official tUSD8 (6 decimals). EVM version: Shanghai (no Cancun
///         opcodes, no transient storage).
interface IERC20 {
    function transfer(address to, uint256 amount) external returns (bool);
    function transferFrom(address from, address to, uint256 amount) external returns (bool);
    function balanceOf(address account) external view returns (uint256);
    function allowance(address owner, address spender) external view returns (uint256);
}

contract AevumEscrow {
    IERC20 public immutable token;

    /// @notice Maximum delivery window: 30 days from order creation.
    uint256 public constant MAX_DEADLINE = 30 days;

    enum Status {
        None, // orderId never used
        Locked, // funds held, waiting for delivery
        Delivered, // merchant marked delivered, waiting for buyer confirm
        Released, // funds paid to merchant (terminal)
        Refunded, // funds returned to buyer (terminal)
        Cancelled // cancelled by buyer before delivery (terminal)
    }

    struct Order {
        address payer;
        address merchant;
        string payeeName;
        uint256 amount;
        uint256 deadline;
        Status status;
    }

    mapping(bytes32 => Order) public orders;
    mapping(address => string) public payeeNames;
    mapping(address => bool) public payeeRegistered;

    event PayeeRegistered(address indexed merchant, string name);
    event OrderCreated(
        bytes32 indexed orderId,
        address indexed payer,
        address indexed merchant,
        uint256 amount,
        uint256 deadline,
        string payeeName
    );
    event MarkedDelivered(bytes32 indexed orderId, address indexed merchant);
    event Released(bytes32 indexed orderId, address indexed merchant, uint256 amount);
    event Refunded(bytes32 indexed orderId, address indexed payer, uint256 amount);
    event Cancelled(bytes32 indexed orderId, address indexed payer, uint256 amount);

    error ZeroAddress();
    error ZeroAmount();
    error DeadlineInPast();
    error DeadlinePassed();
    error DeadlineTooFar();
    error OrderExists();
    error OrderNotFound();
    error NotPayer();
    error NotMerchant();
    error WrongStatus(Status current, Status expected);
    error PayeeNameMismatch();
    error SelfPayment();
    error TransferFailed();
    error EmptyName();
    error NameTooLong();

    // Minimal reentrancy guard (no OpenZeppelin dependency).
    uint256 private _locked = 1;
    modifier nonReentrant() {
        require(_locked == 1, "reentrant");
        _locked = 2;
        _;
        _locked = 1;
    }

    constructor(address token_) {
        if (token_ == address(0)) revert ZeroAddress();
        token = IERC20(token_);
    }

    /// @notice Merchant registers the human-readable name buyers must match.
    function registerPayee(string calldata name) external {
        if (bytes(name).length == 0) revert EmptyName();
        if (bytes(name).length > 64) revert NameTooLong();
        payeeNames[msg.sender] = name;
        payeeRegistered[msg.sender] = true;
        emit PayeeRegistered(msg.sender, name);
    }

    /// @notice Buyer locks `amount` of tUSD8 for one invoice.
    /// @dev The order records the amount that actually arrived (balance
    ///      delta around transferFrom), so payouts always match funds
    ///      held even if the token skims a transfer fee. A failed or
    ///      zero-yield transfer reverts the whole call.
    function createOrder(
        bytes32 orderId,
        address merchant,
        string calldata expectedPayeeName,
        uint256 amount,
        uint256 deadline
    ) external nonReentrant {
        if (merchant == address(0)) revert ZeroAddress();
        if (merchant == msg.sender) revert SelfPayment();
        if (amount == 0) revert ZeroAmount();
        if (deadline <= block.timestamp) revert DeadlineInPast();
        if (deadline > block.timestamp + MAX_DEADLINE) revert DeadlineTooFar();
        if (orders[orderId].status != Status.None) revert OrderExists();
        if (payeeRegistered[merchant]) {
            if (
                keccak256(bytes(payeeNames[merchant])) !=
                keccak256(bytes(expectedPayeeName))
            ) revert PayeeNameMismatch();
        }
        uint256 balanceBefore = token.balanceOf(address(this));
        if (!token.transferFrom(msg.sender, address(this), amount)) {
            revert TransferFailed();
        }
        uint256 received = token.balanceOf(address(this)) - balanceBefore;
        if (received == 0) revert ZeroAmount();
        orders[orderId] = Order({
            payer: msg.sender,
            merchant: merchant,
            payeeName: expectedPayeeName,
            amount: received,
            deadline: deadline,
            status: Status.Locked
        });
        emit OrderCreated(orderId, msg.sender, merchant, received, deadline, expectedPayeeName);
    }

    /// @notice Merchant marks the order delivered. Only Locked -> Delivered,
    ///         and only before the deadline: at the deadline the buyer's
    ///         refund window opens, so a late delivery claim must not be
    ///         able to block it.
    function markDelivered(bytes32 orderId) external {
        Order storage o = orders[orderId];
        if (o.status == Status.None) revert OrderNotFound();
        if (msg.sender != o.merchant) revert NotMerchant();
        if (o.status != Status.Locked) revert WrongStatus(o.status, Status.Locked);
        if (block.timestamp >= o.deadline) revert DeadlinePassed();
        o.status = Status.Delivered;
        emit MarkedDelivered(orderId, msg.sender);
    }

    /// @notice Buyer confirms receipt; funds release to the merchant in full.
    function confirmReceipt(bytes32 orderId) external nonReentrant {
        Order storage o = orders[orderId];
        if (o.status == Status.None) revert OrderNotFound();
        if (msg.sender != o.payer) revert NotPayer();
        if (o.status != Status.Delivered) revert WrongStatus(o.status, Status.Delivered);
        o.status = Status.Released;
        if (!token.transfer(o.merchant, o.amount)) revert TransferFailed();
        emit Released(orderId, o.merchant, o.amount);
    }

    /// @notice Anyone may release after the deadline if the order was
    ///         delivered but the buyer never confirmed. Prevents griefing.
    function releaseAfterDeadline(bytes32 orderId) external nonReentrant {
        Order storage o = orders[orderId];
        if (o.status == Status.None) revert OrderNotFound();
        if (o.status != Status.Delivered) revert WrongStatus(o.status, Status.Delivered);
        if (block.timestamp < o.deadline) revert DeadlineInPast();
        o.status = Status.Released;
        if (!token.transfer(o.merchant, o.amount)) revert TransferFailed();
        emit Released(orderId, o.merchant, o.amount);
    }

    /// @notice Buyer refunds after the deadline when the merchant never
    ///         delivered. Only Locked + past deadline.
    function refund(bytes32 orderId) external nonReentrant {
        Order storage o = orders[orderId];
        if (o.status == Status.None) revert OrderNotFound();
        if (msg.sender != o.payer) revert NotPayer();
        if (o.status != Status.Locked) revert WrongStatus(o.status, Status.Locked);
        if (block.timestamp < o.deadline) revert DeadlineInPast();
        o.status = Status.Refunded;
        if (!token.transfer(o.payer, o.amount)) revert TransferFailed();
        emit Refunded(orderId, o.payer, o.amount);
    }

    /// @notice Buyer cancels before delivery (still Locked, before the
    ///         deadline) and gets a full refund immediately.
    function cancel(bytes32 orderId) external nonReentrant {
        Order storage o = orders[orderId];
        if (o.status == Status.None) revert OrderNotFound();
        if (msg.sender != o.payer) revert NotPayer();
        if (o.status != Status.Locked) revert WrongStatus(o.status, Status.Locked);
        if (block.timestamp >= o.deadline) revert DeadlineInPast();
        o.status = Status.Cancelled;
        if (!token.transfer(o.payer, o.amount)) revert TransferFailed();
        emit Cancelled(orderId, o.payer, o.amount);
    }

    /// @notice Full order record for the demo UI and judges.
    function getOrder(bytes32 orderId) external view returns (Order memory) {
        if (orders[orderId].status == Status.None) revert OrderNotFound();
        return orders[orderId];
    }
}
