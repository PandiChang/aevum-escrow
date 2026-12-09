# Verification log — Aevum Builder Challenge #1 (initial version)

Checked 2026-11-29 (CST) by the bounty pipeline. All claims below cite the
page or the command that produced them; nothing here is invented.

> Addendum 2026-12-10: §4 below ("NOT deployed / NOT submitted") was true
> on 2026-11-29 and is kept as the historical record. It is superseded:
> the contract was deployed 2026-12-09 (v2:
> `0x3F19245fA6168357Dbd5331924F79C69246575e4`) and the project was
> submitted to DoraHacks the same day (BUIDL 53843). See RECHECK.md.

## 1. Official rules (read, not guessed)

### DoraHacks page — https://dorahacks.io/hackathon/qday/detail
(page copy crawled 2026-11-13 01:40 UTC; re-read 2026-11-29)

- Free, online hackathon "for developers worldwide". No entry fee, no
  deposit, no ticket price anywhere on the page (Eventbrite mirror lists
  tickets at 0.0 USD).
- Task: ship a practical stablecoin-payment application on the Aevum
  testnet using tUSD8; deliver one end-to-end flow — smart contract, simple
  interface or script, verified source code, short demo. Fast track into
  the mainnet builder program ahead of QDay mainnet launch in February.
- Timeline: registration opens 16 Nov 14:00 HKT (06:00 UTC); build period
  16 Nov – 11 Dec; **submissions close 11 Dec 16:00 HKT (08:00 UTC)**;
  judging 12–14 Dec; **Demo Day 15 Dec 14:00 HKT (06:00 UTC)**, top 5
  present live, winners announced.
- Prizes, total **$1,500 paid in USDT**: 1st $800 USDT, 2nd $500 USDT,
  3rd $200 USDT. USDT ≈ $1, so USD equivalent is the same $1,500.
- Submission package: public GitHub repo link; Aevum integration evidence
  (smart contracts, ERC-8004, QDay dapps); live deployment (working demo,
  prototype interface, or packaged Docker image); video pitch & demo (top 5
  invited to a 3–5 min video-call presentation); project documentation
  (problem, architecture, workflows, technologies); no malicious code.
- Eligibility: Solidity/EVM devs, payment/fintech engineers, Web2 devs
  exploring Web3, hackathon veterans. **Solo or teams of 2–4** formed prior
  to the event. All code developed during the build window. All contracts
  on Aevum testnet with test tokens only (no tokens issued or promised).
  Deadlines firm; prize distribution subject to eligibility checks.
- Judging (8 criteria, no weights on this page): UX/presentation, clear
  demo, documentation, innovation/originality, technical quality/platform
  integration, real-world utility, safety/trust/controls, ecosystem
  contribution (reusable, open source).
- **Country/region exclusion: none listed on this page.** The page says
  "developers worldwide". No country is named as excluded. (Prize
  distribution is "subject to eligibility checks" — the exact check list
  is not published, so this is recorded as *no explicit exclusion found*,
  not as a guarantee. Re-check at submission time on DoraHacks.)

### QDay page — https://qday.io/builder-challenge (re-read 2026-11-29)
- Same prize / timeline / free-online facts. Adds: judging weights
  (UX 15, demo 10, docs 10, innovation 20, technical 15, real-world 15,
  safety 15 = 100); tracks (Invoice Payments, Payroll and Vesting,
  Crowdfunding, Confirmation of Payee, Decentralized Payments, Digital
  Ownership, Native AI Assistants, or another business payment tool).
- FAQ: "Does it cost anything? No. It's free and fully online." Solo
  allowed. "All core building must happen during the build period, Nov 16
  to Dec 11. Adding tUSD8 to an existing product, or submitting an
  existing product as it is, doesn't count." Boilerplate/scaffolding/
  standard libraries allowed if the license permits. Public repo under a
  permissive license (MIT/Apache 2.0). Faucet works, nothing to apply for,
  no ETH/stablecoins needed to claim. tUSD8 deployed at
  `0x456569838f1d43009A91ebA4263147Afd7233483`. Only test tokens.
- **Top 5 must attend the live Demo Day call on Dec 15 at 06:00 UTC;
  a pre-recorded video cannot replace attendance.**
- Note: the QDay page lists 7 weighted criteria; the DoraHacks page lists
  8 unweighted ones. The starter-kit docs state the DoraHacks page wins
  on any conflict — recorded here as such.

### Starter-kit docs — https://aevum-starter-kit.vercel.app/docs
- Network: Aevum Testnet, chain **44005**, RPC
  https://rpc-test.qday.info (HTTPS only, no WebSocket), explorer
  https://explorer-test.qday.info, gas tQDAY ~1 gwei, **EVM Shanghai**,
  tUSD8 `0x456569838f1d43009A91ebA4263147Afd7233483` (6 decimals, EIP-2612
  permit + EIP-3009, domain name "tUSD8" version "2"), Multicall3
  `0xcA11bde05977b3631167028862bE2a173976CA11`.
- Faucet: web faucet faucet.qday.info (5 tQDAY once per 24h per address
  per the QDay page) or Discord `/faucet` (1 tQDAY + 5 tUSD8, once per
  Discord account and once per address).
- **Explorer contract verification is not working yet** — share addresses
  and the exact commit instead. Local fork chain id is 440050 (do not
  confuse with 44005).
- ERC-8004 registry is still in internal testing and is NOT open for this
  challenge — keep name-to-address mapping in your own contract. (This is
  why AevumEscrow keeps its own `payeeNames` mapping.)
- The kit's `Checkout.sol` pays the merchant immediately (no escrow).
  AevumEscrow was written from scratch and does not copy it.

## 2. Check-library (before building — duplicate / similarity screen)

- **Own submissions:** `~/workspace/bounty/` contains only
  agent-arena-evidence-mining, make-minecraft, white-circle-halo. No
  Aevum submission by us exists. `seen-bounty.json` lists Aevum only as a
  reported bounty, not as a submission. → No duplicate by us.
- **Other public entries found (web search 2026-11-29):**
  - RelayPay — https://github.com/honyg143/Relaypay — batch payments;
    build a batch once, pay now or schedule it and let an agent pay at due
    time inside caps; plus RelayDrops (one-to-many claim page). Contract
    deployed 20 Nov 2026 at `0x2E98ceB86D7601FD417D2937D1DcB543C12B7196`.
  - x402-aevum — https://github.com/aryandehdashti/x402-aevum — HTTP-402
    payment gate settling tUSD8 via EIP-3009.
  - The starter kit's Checkout (direct pay, no escrow).
- **Differentiation (built into this entry):** AevumEscrow is a single
  invoice, two-party escrow with a delivery-confirmation state machine
  (Locked → Delivered → Released, with Refunded / Cancelled) plus a
  payee-name check. No batching, no scheduling, no agent, no 402 gate,
  no immediate payment. See README.md for the comparison table.

## 3. Build verification (this machine, 2026-11-29)

- `npm install` — 352 packages, exit 0.
- `npm run compile` (solc, EVM Shanghai, optimizer on) — **COMPILATION OK**:
  `abi/AevumEscrow.json` (34 ABI entries, 6,360 bytecode bytes),
  `abi/MockUSD8.json` (12 ABI entries, 1,867 bytecode bytes).
- `npm test` (ganache in-memory chain, chain 44005, ethers v6) —
  **7 tests, 7 pass, 0 fail**: happy path; payee-name mismatch revert;
  creation guards (zero amount, past deadline, duplicate id, self-payment);
  cancel-before-delivery refund; refund after deadline; release after
  deadline; terminal-state finality.
- Two harness bugs found and fixed during testing (contract was NOT at
  fault — verified by sending the same calls with an explicit gas limit
  and by staticCall, both succeeding):
  1. `ethers.BrowserJsonRpcProvider` is not a constructor in ethers 6.17
     (the installed build does not export it) → switched the test chain
     to `ganache.server()` + `JsonRpcProvider`.
  2. Revert assertions must use `staticCall` (eth_call): a reverted *send*
     goes through gas estimation on ganache, and a failed estimation
     leaves the signer's next send failing too. Documented in
     test/escrow.test.mjs.
- `demo/index.html` ABI was machine-checked against the compiled ABI:
  every function the demo calls (registerPayee, createOrder,
  markDelivered, confirmReceipt, releaseAfterDeadline, refund, cancel,
  getOrder, token) exists in the compiled ABI with matching argument
  order. The read-only getters the demo does not need (orders,
  payeeNames, payeeRegistered, MAX_DEADLINE) are not in the demo ABI by
  design. The demo was not run against a live wallet (no wallet is
  connected here); it is a static page for the owner to open after
  deployment.

## 3b. Faucet retry (2026-12-09, pipeline, testnet auto wallet)

- Deploy wallet switched to the pipeline's testnet auto wallet
  `0x106b1282E5C5af52fa695850E482f80579974fC0` (per the owner's
  2026-12-08 decision for testnet projects). Key verified locally: the
  restricted key file derives exactly this address; key never printed
  or copied anywhere.
- Balance on chain 44005 re-checked via RPC: **0 tQDAY, 0 tUSD8**.
- Web faucet contract `0xE5074CBbd046AFb491EB8692abD6cF7ECCC6dEE5`
  (used by both faucet.qday.info and the wiki widget) is **paused
  on-chain**: `paused()` returns true, a simulated `claim(address)`
  reverts with the custom error `Paused()`, the contract's own tQDAY
  balance is 0, and the explorer shows an owner `setPaused` tx on
  2026-10-20 after a burst of failing claims on 2026-10-10. So the web
  faucet is down for everyone, not just us. Independently, its FAQ
  requires the recipient to hold ~0.0001 ETH / 1 USDT / 1 USDC on
  Ethereum mainnet; the auto wallet holds 0 of all three (checked
  2026-12-09), so it would fail that gate too.
- Remaining official channel: **Discord `/faucet`** (starter-kit docs
  recommend it for challenge participants): join QDay Discord, react ✅
  in `#verify` for the Verified role, then `/faucet` + wallet address
  in the faucet channel → 1 tQDAY + 5 tUSD8, once per Discord account
  and per address, **no mainnet-balance check**. Needs the owner's
  Discord account (cyd2334) — a ~2 minute owner step, still pending.
- Deploy readiness re-verified 2026-12-09: `npm run compile` OK,
  `npm test` 7/7 pass. New `scripts/deploy-auto.mjs` loads the key
  from the restricted file in-memory, verifies the derived address and
  the tQDAY balance, then runs the deploy — one command once funded.
  Deploying `Checkout`-sized contracts costs well under 0.01 tQDAY, so
  the Discord faucet's 1 tQDAY is ~100x what deployment needs.

## 4. What is NOT verified / NOT done (honest list)

- NOT deployed to Aevum Testnet (needs the owner's fresh test-only wallet
  + faucet claim + deploy). No contract address exists yet; none is
  claimed anywhere in the draft.
- NOT submitted to DoraHacks (needs a public GitHub repo + the owner's
  DoraHacks account + submission before 11 Dec 08:00 UTC).
- No real tUSD8 / tQDAY has been touched; no wallet connected or signed.
- No fee, deposit, or payment was made anywhere.
- The owner's identity is not used anywhere in the code or draft; team
  member fields are placeholders.
- No performance / gas numbers are claimed; no "expected prize" is stated
  beyond the official pool ($1,500 USDT total).
- Country eligibility is "no explicit exclusion found on the official
  pages", not a guarantee — re-check at submission.

## 5. Review passes (two, per the working rules)

- Pass 1 (after compile + tests green): re-read AevumEscrow.sol for
  checks-effects-interactions ordering, reentrancy coverage on all six
  fund-moving functions, deadline bounds (past / >30 days), and the
  payee-name comparison (keccak256 of stored vs supplied name). Fixed
  during this pass: none needed in the contract; the two test-harness
  issues above were fixed in test/escrow.test.mjs.
- Pass 2 (after docs written): re-checked every number, date, address and
  link in draft.md / README.md / checklist.md against sections 1–3 above;
  confirmed no fabricated repo URL, contract address, demo URL, name, or
  score appears anywhere; confirmed demo ABI matches the compiled ABI;
  confirmed `.gitignore` excludes `node_modules/`, `.env*`, and
  `deployment.json`.
