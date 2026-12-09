# AevumEscrow — DoraHacks submission draft (Aevum Builder Challenge #1)

> Status: SUBMITTED 2026-12-09 as DoraHacks BUIDL 53843
> (https://dorahacks.io/build/53843); contract v2 live on Aevum Testnet,
> public repo live. This draft is retained as the record of the submitted
> text. Nothing in this draft invents an address, a link, a score, or a
> result.

---

## Project name / 项目名

**AevumEscrow** — merchant checkout escrow for tUSD8 on Aevum Testnet

AevumEscrow —— Aevum 测试网上用 tUSD8 做商家收款托管。

## One-line pitch / 一句话介绍

Buyers lock tUSD8 for an invoice; merchants mark delivery; buyers confirm and
funds release — with a refund if delivery never happens.

买家把 tUSD8 锁进托管付一张发票；商家标记发货；买家确认收货后放款给商家；到期没发货就退款。

## Problem / 要解决的问题

Stablecoin checkout today is "pay first, hope for the best". The buyer sends
tUSD8 straight to the merchant and has no recourse if the goods never arrive.
Small merchants and buyers have no cheap, trust-minimized middle ground.

现在的稳定币结账是“先付钱、再祈祷”：买家把 tUSD8 直接打给商家，货没到也没有追索办法。小商家和小买家之间缺一个便宜又不用信任第三方的中间方案。

## Solution / 方案

One escrow contract, one end-to-end flow (track: Invoice Payments +
Confirmation of Payee):

一个托管合约，一条端到端流程（赛道：发票支付 + 收款人确认）：

1. Merchant optionally registers a human-readable payee name
(`registerPayee`). / 商家可先登记一个收款人名。
2. Buyer creates an order (`createOrder`) and locks the exact tUSD8 amount
with a delivery deadline (max 30 days). If the merchant registered a
name, the buyer must pass that exact name — a Confirmation-of-Payee
check that stops payments to a mistyped or spoofed address.
/ 买家创建订单并锁定对应金额的 tUSD8，设一个交付截止日（最长 30 天）。如果商家登记过名字，买家必须填完全一致的名字，否则创建失败——这是防填错地址、防冒充的收款人确认。
3. Merchant marks delivered (`markDelivered`). / 商家标记已发货。
4. Buyer confirms receipt (`confirmReceipt`) → the full amount releases to
the merchant. No fees, no partial release. / 买家确认收货 → 全款放给商家。不收费、不分批放款。

Safety rails, all on-chain: merchant never delivers by the deadline →
buyer refunds (`refund`); delivery must be marked before the deadline —
at the deadline the refund window opens and a late `markDelivered`
reverts, so the merchant cannot block the refund with a last-second
delivery claim; buyer never confirms after delivery → anyone can
release after the deadline (`releaseAfterDeadline`), so a buyer cannot
grief the merchant by stalling; buyer can cancel before delivery
(`cancel`) for an immediate full refund. Orders record the amount that
actually arrived from `transferFrom` (balance delta), so the escrow can
never owe more than it holds — fee-on-transfer safe. Reentrancy guard on every
fund-moving function; no admin backdoor; no upgrade path.

链上安全兜底：到期没发货 → 买家退款（`refund`）；发货标记必须在截止前完成——截止一到退款窗口打开、迟到的 `markDelivered` 会被拒绝，商家没法用最后一秒的假发货堵住退款；发货后买家一直不确认 → 到期后任何人可放款（`releaseAfterDeadline`），买家拖延坑不了商家；发货前买家可取消并立即全额退款（`cancel`）。订单按 `transferFrom` 实际到账金额（余额差）记账，托管永远不会欠下比持有更多的钱——对收费型代币也安全。所有动钱的函数都有重入锁；没有管理员后门；不可升级。

## Architecture / 架构

- `contracts/AevumEscrow.sol` — the escrow (Solidity ^0.8.20, EVM Shanghai,
no Cancun opcodes, no transient storage). Minimal `IERC20` interface and
a minimal reentrancy guard, no external dependencies.
/ 托管合约（Solidity ^0.8.20，Shanghai EVM，不用 Cancun 操作码和瞬态存储）。只用最小的 IERC20 接口和重入锁，没有外部依赖。
- `contracts/MockUSD8.sol` — **local testing only** (anyone can mint it).
On Aevum Testnet the escrow uses the real tUSD8.
/ 仅本地测试用的模拟币（谁都能铸），测试网上用官方真 tUSD8。
- `demo/index.html` — static demo UI (MetaMask, chain 44005). No build step.
/ 静态演示页（MetaMask，链 44005），不用构建。
- `scripts/deploy.mjs` — testnet deploy (env key only, chain-id checked,
writes address + tx hash only). / 测试网部署脚本（只读环境变量里的 key，会校验链 ID，只写地址和交易哈希）。
- `test/escrow.test.mjs` — 7 end-to-end tests on an in-memory chain
(ganache, chain 44005); `test/probes.test.mjs` — 10 adversarial probes
(exact deadline boundaries, Confirmation-of-Payee lookalike bypasses,
fee-on-transfer solvency, hostile-token reentrancy). 17/17 passing.
/ 7 个端到端测试（内存链 ganache，链 44005）+ 10 个对抗性探针（截止时点精确边界、收款人姓名仿冒绕过、收费型代币偿付、恶意代币重入）。17/17 全过。

State machine: `Locked → Delivered → Released`, with `Refunded` and
`Cancelled` as terminal states. Every terminal state is final — no double
release, no confirm on a Locked order.

状态机：`Locked（已锁定）→ Delivered（已发货）→ Released（已放款）`，`Refunded（已退款）`和`Cancelled（已取消）`是终态。终态不可再变——不会重复放款，未发货的单子不能确认收货。

## Network / 网络

- Aevum Testnet, chain 44005, RPC https://rpc-test.qday.info
- tUSD8 `0x456569838f1d43009A91ebA4263147Afd7233483` (6 decimals)
- Explorer: https://explorer-test.qday.info
- Faucet: https://faucet.qday.info or Discord `/faucet` (1 tQDAY + 5 tUSD8)

## Links / 链接

- Public GitHub repo: https://github.com/PandiChang/aevum-escrow
/ 公开 GitHub 仓库：https://github.com/PandiChang/aevum-escrow
- Live demo: https://pandichang.github.io/aevum-escrow/demo/ (also in the
  repo as `demo/index.html`; static page, MetaMask + Aevum Testnet; the
  contract address is pre-filled).
/ 在线演示：https://pandichang.github.io/aevum-escrow/demo/（仓库里也有 demo/index.html；静态页，MetaMask + Aevum 测试网；合约地址已预填）。
- Deployed contract (Aevum Testnet, chain 44005):
  `0x3F19245fA6168357Dbd5331924F79C69246575e4` —
  https://explorer-test.qday.info/address/0x3F19245fA6168357Dbd5331924F79C69246575e4
  (deploy tx `0x3095e1680b38bde7bcfd643496accb3f88f8a96498ab273b1ff51f50d06b5d1f`,
  deployed 2026-12-09, verified on-chain via RPC: runtime code
  byte-identical to this repo's build, `token()` returns the official
  tUSD8; live smoke test create → lock → cancel → full refund passed.
  This is v2: an adversarial review found two defects in the first
  deployment — a missing deadline gate on `markDelivered` and
  requested-amount accounting that a fee-on-transfer token could make
  unpayable — both fixed and probe-covered; v1 is abandoned.)
/ 已部署合约（Aevum 测试网，链 44005）：地址与浏览器链接如上，部署交易哈希如上，2026-12-09 部署，已用 RPC 在链上核实（运行时代码与本仓库构建逐字节一致）；真实 tUSD8 上做过建单→锁款→取消→全额退款的实盘冒烟测试。此为 v2：对抗性复检发现首版两处缺陷——`markDelivered` 缺截止门、按请求金额记账会被收费型代币打穿——均已修复并有探针覆盖，v1 已弃用。
- Demo Day live presenter: the solo builder, Pandi Chang
  (DoraHacks profile: PandiChang).
/ Demo Day 现场演示人：单人参赛者 Pandi Chang（DoraHacks 账号 PandiChang）。

## Demo script (3–5 min, live) / 演示脚本（3–5 分钟，现场）

1. (30s) The problem: pay-first checkout with no recourse. Show the demo
page and the order states. / 问题：先付款、没保障。展示演示页和订单状态。
2. (60s) Merchant registers payee name "Acme Store"; buyer creates order
INV-001 for 5 tUSD8 and locks funds — show the escrow balance on the
explorer. / 商家登记收款名，买家建单锁 5 tUSD8，在浏览器上看托管余额。
3. (30s) Try the wrong payee name: creation reverts (Confirmation of
Payee). / 故意填错收款名：创建失败（收款人确认起作用）。
4. (60s) Merchant marks delivered; buyer confirms; merchant balance +5
tUSD8. Show the `Released` event and the explorer tx.
/ 商家标记发货，买家确认，商家到账 5 tUSD8。展示 Released 事件和交易。
5. (60s) Second order, merchant never delivers: after the deadline the
buyer refunds in full. Show `Refunded`. / 第二单商家一直不发货：到期后买家全额退款。展示 Refunded。
6. (30s) Close: no fees, no admin key, test tokens only; what is next
(arbitrator for disputes). / 收尾：不收费、无管理员 key、只用测试币；下一步（争议仲裁）。

## Judging criteria — where this scores / 评审标准对照

- Innovation (20 pts on the QDay page): escrow + payee confirmation in one
flow; distinct from the starter kit's direct-pay Checkout and from
batch-payment / x402-gate entries. / 创新：托管 + 收款人确认合在一个流程里，和官方示例的直接付款、批量付款、x402 网关都不同。
- Safety, trust and controls (15 pts): deadline-bounded escrow, refund and
auto-release paths, exact-amount matching, reentrancy guard, no admin.
/ 安全：有截止日的托管、退款和自动放款、金额精确匹配、重入锁、无管理员。
- Real-world utility (15 pts): every small merchant selling for stablecoins
needs this before they trust on-chain checkout. / 实用：每个收稳定币的小商家在信任链上结账之前都需要这个。
- Technical quality (15 pts): clean single-purpose contract, 7 passing
end-to-end tests, Shanghai-safe, documented. / 技术：单一职责的干净合约、7 个通过的端到端测试、Shanghai 兼容、有文档。
- UX / demo / docs: static demo UI with plain-language status, README a
stranger can follow. / 体验 / 演示 / 文档：静态演示页状态写得通俗易懂，陌生人照 README 能跑起来。

## Known limitations / 已知局限（不藏着）

- No third-party arbitrator in v1: the delivery deadline is the dispute
window. Dispute arbitration is future work.
/ 第一版没有第三方仲裁：交付截止日就是争议窗口，仲裁是后续工作。
- Payee names are first-come, first-served strings with no identity
attestation (QDay's ERC-8004 registry is not open for this challenge).
/ 收款名是先到先得的字符串，没有身份认证（QDay 的 ERC-8004 注册表本次比赛还没开放）。

## Team / 团队

Solo builder (per the owner's rule: do solo unless teaming is required).
Member: Pandi Chang — DoraHacks profile: PandiChang.

单人参赛（按号主规矩：能单干就单干，除非必须组队）。成员：Pandi Chang，DoraHacks 账号 PandiChang。
