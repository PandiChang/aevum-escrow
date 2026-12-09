# AevumEscrow — merchant checkout escrow for tUSD8 on Aevum Testnet

Built for **Aevum Builder Challenge #1** (DoraHacks / QDay), build window
16 Nov – 11 Dec 2026. Solo entry. MIT licensed.

- Challenge page: https://dorahacks.io/hackathon/qday/detail
- QDay page: https://qday.io/builder-challenge
- Starter-kit docs (reference only — this contract is written from scratch):
  https://aevum-starter-kit.vercel.app/docs
- Prize pool: **$1,500 in USDT** (1st $800 / 2nd $500 / 3rd $200; USDT ≈ $1)
- Submissions close: **11 Dec 2026, 08:00 UTC** (16:00 CST)
- Judging: 12–14 Dec 2026. Demo Day: **15 Dec 2026, 06:00 UTC** (14:00 CST),
  top 5 present live (pre-recorded video cannot replace attendance).

## The problem

Stablecoin checkout today is "pay first, hope for the best": the buyer sends
tUSD8 straight to the merchant and has no recourse if the goods never arrive,
while the merchant has no proof the buyer will not charge back. Small merchants
and buyers have no cheap, trust-minimized middle ground.

## The solution — one end-to-end flow

```
            createOrder          markDelivered         confirmReceipt
  (none) ───────────────► Locked ───────────────► Delivered ───────────────► Released
                            │                         │
              cancel        │                         │ releaseAfterDeadline
           (before dl)      │ refund (at/after dl)    │ (at/after dl, anyone)
                            ▼                         ▼
                        Cancelled / Refunded       Released
```

`AevumEscrow` (contracts/AevumEscrow.sol) holds tUSD8 for one invoice:

1. **Merchant registers a payee name** (`registerPayee`, optional;
   re-registering updates the name for future orders only).
2. **Buyer creates an order** (`createOrder`): locks the exact tUSD8 amount,
   with a delivery deadline (max 30 days). If the merchant registered a name,
   the buyer must pass that exact name — a Confirmation-of-Payee check that
   stops payments to a mistyped or spoofed address.
3. **Merchant marks delivered** (`markDelivered`).
4. **Buyer confirms receipt** (`confirmReceipt`) → the full amount releases
   to the merchant. No fees, no partial release.

Safety rails (all enforced on-chain):

- Merchant never delivers by the deadline → buyer refunds (`refund`).
  Delivery must be marked before the deadline: at the deadline the
  refund window opens and a late `markDelivered` reverts, so a merchant
  cannot block the refund with a last-second delivery claim.
- Buyer never confirms after delivery → anyone can release after the
  deadline (`releaseAfterDeadline`); a buyer cannot grief the merchant
  by stalling forever.
- Buyer can cancel before delivery (`cancel`) for an immediate full refund.
- Orders record the amount that actually arrived from `transferFrom`
  (balance delta), so the escrow can never owe more than it holds —
  fee-on-transfer safe.
- Checks-effects-interactions + a reentrancy guard on every fund-moving
  function; no admin backdoor, no upgrade path, no fee collector.
- Every state is terminal exactly once (Released / Refunded / Cancelled).

Tracks: **Invoice Payments** + **Confirmation of Payee**
("or another business payment tool" per the QDay page).

## Deployment (live on Aevum Testnet, chain 44005)

Deployed 2026-12-09 and verified on-chain via RPC:

| Item | Value |
|---|---|
| `AevumEscrow` | `0x3F19245fA6168357Dbd5331924F79C69246575e4` |
| Explorer | https://explorer-test.qday.info/address/0x3F19245fA6168357Dbd5331924F79C69246575e4 |
| Deploy tx | `0x3095e1680b38bde7bcfd643496accb3f88f8a96498ab273b1ff51f50d06b5d1f` (status: success, block 5283128) |
| Token (tUSD8) | `0x456569838f1d43009A91ebA4263147Afd7233483` |
| Deployer | `0x106b1282E5C5af52fa695850E482f80579974fC0` (testnet-only wallet) |

On-chain checks after deployment: contract code present (6,566 runtime
bytes, byte-identical to the local build of this repo's source),
`token()` returns the official tUSD8 address, `MAX_DEADLINE()` returns
30 days, plus a live smoke test on the real tUSD8 (create order → lock
1 tUSD8 → cancel → full refund, roundtrip clean). Per the starter-kit
docs, explorer source verification is not available yet — the address +
this repo's source are the record. The demo page (`demo/index.html`)
comes pre-filled with this address.

**On-chain evidence (all verifiable in the explorer):**

| Action | Tx | Result |
|---|---|---|
| Deploy v2 | `0x3095e1680b38bde7bcfd643496accb3f88f8a96498ab273b1ff51f50d06b5d1f` | status success, block 5283128 |
| Smoke: approve + createOrder (1 tUSD8) | `0xc58d63bb8433d78b3759b55029004fc76f6d8e972c0451ecb6eedecb1f972b90` | order Locked, recorded amount exactly 1,000,000 |
| Smoke: cancel | `0x55e6f70d3db2b72e8e6c96156ea7ebeeb30b228dad1154482f3b53e2c37399e9` | full 1 tUSD8 refunded, roundtrip clean |

**Why v2:** this is the second deployment of the day. An adversarial
second-pass review (see `test/probes.test.mjs`, 10 probes) found two
defects in v1 (`0xe7BA…Eab5`, abandoned): `markDelivered` had no
deadline gate, so a merchant could claim delivery after the deadline
and block the buyer's refund; and orders recorded the requested amount
rather than the amount actually received, which a fee-on-transfer
token could make unpayable. Both are fixed here and covered by probes;
the full suite is 17/17 (7 end-to-end + 10 adversarial probes).

## How this differs from what is already out there

| Existing work | What it does | How AevumEscrow differs |
|---|---|---|
| Starter-kit `Checkout.sol` | Buyer pays the merchant immediately; `Paid` event is the receipt | Escrow holds funds until delivery is confirmed; adds refund / cancel / auto-release and payee-name checks |
| RelayPay (github.com/honyg143/Relaypay) | Batch payments; schedule a batch, an agent pays it at due time inside caps; RelayDrops = one-to-many claim page | Single invoice, two-party escrow with a delivery-confirmation state machine (Locked → Delivered → Released, with Refunded / Cancelled); no batching, no scheduling, no agent |
| x402-aevum (github.com/aryandehdashti/x402-aevum) | HTTP-402 payment gate settling tUSD8 via EIP-3009 | No pay-per-request gate; a merchant checkout escrow instead |

## Network (verified 2026-11-29, official docs)

| Item | Value |
|---|---|
| Network | QDay Aevum Testnet |
| Chain ID | 44005 (`0xabe5`) |
| RPC | https://rpc-test.qday.info (HTTPS only, no WebSocket) |
| Explorer | https://explorer-test.qday.info |
| Gas token | tQDAY, ~1 gwei |
| tUSD8 | `0x456569838f1d43009A91ebA4263147Afd7233483`, 6 decimals, EIP-2612 permit + EIP-3009 |
| EVM | Shanghai (no Cancun opcodes, no transient storage) |
| Faucet | https://faucet.qday.info (web) or Discord `/faucet` (1 tQDAY + 5 tUSD8) |

Notes from the official docs: explorer contract verification is not working
yet — share the contract address and the exact deployed commit instead of a
verification link. Only test tokens; no tokens are issued or promised.

## Run it locally (no funds, no wallet needed for tests)

```bash
npm install
npm run compile   # solc, EVM Shanghai; writes abi/*.json
npm test          # 17 tests (7 end-to-end + 10 adversarial probes) on an in-memory chain (ganache, chain 44005)
```

`npm test` covers: happy path (lock → delivered → confirm → merchant paid
in full), payee-name mismatch revert, creation guards (zero amount, past
deadline, duplicate order id, self-payment), cancel-before-delivery refund,
refund after deadline, release after deadline, and terminal-state finality
(no double release, no confirm on Locked).

Known test-harness quirk (documented in test/escrow.test.mjs): revert
assertions use `staticCall` (eth_call). A reverted *send* attempt goes
through gas estimation on ganache, and a failed estimation leaves the
signer's next send failing too. The contract itself is unaffected — this
was verified by sending the same calls with an explicit gas limit.

`contracts/MockUSD8.sol` is **local testing only**: anyone can mint it, so
it must never be deployed to Aevum Testnet. On testnet the escrow uses the
real tUSD8 address above.

## Deploy to Aevum Testnet

```bash
# 1. Fresh TEST-ONLY wallet. Never the payout wallet, never a real key.
#    Fund it from the faucet (faucet.qday.info or Discord /faucet).
# 2. Compile, then deploy with the key from the environment only:
npm run compile
DEPLOYER_KEY=<test-only key> node scripts/deploy.mjs
# 3. Paste the printed address into demo/index.html, then open demo/index.html
#    in a browser with MetaMask and walk the flow (steps 1–4 on the page).
```

`scripts/deploy.mjs` refuses to run without `DEPLOYER_KEY`, refuses the
wrong chain, and writes only the address + tx hash to `deployment.json`
(no keys ever touch disk). `.env` files are git-ignored.

## Known limitations (stated honestly)

- No third-party arbitrator: the delivery deadline is the dispute window.
  If the buyer believes the goods are wrong, they must not confirm and must
  raise it with the merchant before the deadline; after the deadline a
  delivered order releases. Dispute arbitration is future work, not a
  hidden feature.
- Payee names are first-come, first-served strings with no identity
  attestation (QDay's ERC-8004 registry is still in internal testing and
  is not open for this challenge, per the starter-kit docs).
- The demo page loads ethers v6 from a CDN; the contract + tests have no
  CDN dependency.

## Submission status

Submitted to DoraHacks on 2026-12-09 as BUIDL 53843:
https://dorahacks.io/build/53843 — the submission links this repo, the
live demo at https://pandichang.github.io/aevum-escrow/demo/ and the
demo video. The submission stays editable until the final deadline,
11 Dec 2026, 08:00 UTC (16:00 CST). If this entry reaches the Top 5,
the next step is the live Demo Day on 15 Dec 2026, 06:00 UTC
(14:00 CST). See `checklist.md` for the owner-step history.
