# RECHECK — AevumEscrow deployment (2026-12-09)

Deployment-day recheck, done immediately after the deploy (per the rule:
RECHECK record in the project dir, written at the time, not backfilled).

## What was checked before deploying

- **Concept differentiation (checked first, before any deploy):** this
  project is AevumEscrow — a two-party escrow that *holds* tUSD8 until
  the buyer confirms delivery (state machine Locked → Delivered →
  Released, plus Refunded / Cancelled, deadline refund, auto-release,
  Confirmation-of-Payee name check). The captain's already-submitted
  entry "Aevum PayLink" (DoraHacks BUIDL 53782) is a payment-links tool
  (create a link, buyer pays directly). Custody-until-delivery escrow
  vs. direct-pay links: different mechanism, different contract, no
  overlap in flow. Cleared to proceed.
- **Funds on-chain (RPC, chain 44005):** auto wallet
  `0x106b1282E5C5af52fa695850E482f80579974fC0` held exactly the Discord
  faucet amounts — 1.0 tQDAY + 5.0 tUSD8 — matching the two faucet txs
  (tQDAY `0x938fd2e7…43dc6`, tUSD8 `0x8be57e20…fc88b3`, claimed
  2026-12-09 19:58 CST).
- **Build:** `npm run compile` OK (AevumEscrow bytecode 6,360 bytes);
  `npm test` 7/7 pass on the in-memory chain (chain 44005).

## Deployment result

- `node scripts/deploy-auto.mjs` ran end-to-end: key file derives the
  expected auto-wallet address (key never printed or copied), balance
  gate passed, deploy executed.
- **AevumEscrow: `0xe7BA429eD9A14da596c86E5F19d5571A8997Eab5`**
- Deploy tx: `0xa1be8d37a6dc4b95c1e784a3c991318647570314c3e73f1bc5884146c22fca4c`

## Verification after deployment (second pass, different angle: RPC reads)

- Deploy tx receipt: status 1 (success), block 5279798,
  `contractAddress` matches, gasUsed 1,408,076 (~0.0014 tQDAY).
- `eth_getCode` at the contract address: 6,156 runtime bytes (non-empty).
- `token()` returns `0x456569838f1d43009A91ebA4263147Afd7233483` — the
  official tUSD8.
- `MAX_DEADLINE()` returns 30 days, as designed.
- Deployer balance after deploy: 0.99859 tQDAY (plenty left; no further
  funds moved — the 5 tUSD8 was not touched).
- Explorer links (Blockscout SPA; the page itself returns no readable
  text to a plain fetch, so the RPC reads above are the verification of
  record):
  - https://explorer-test.qday.info/address/0xe7BA429eD9A14da596c86E5F19d5571A8997Eab5
  - https://explorer-test.qday.info/tx/0xa1be8d37a6dc4b95c1e784a3c991318647570314c3e73f1bc5884146c22fca4c

## Repo

- https://github.com/PandiChang/aevum-escrow (public; existed from
  2026-11-29 with an early snapshot). Synced 2026-12-09 via the GitHub
  Contents API (blob-SHA diff): README (deployment section), draft.md
  (repo + contract links filled), demo/index.html (contract address
  pre-filled), verification.md, package.json, package-lock.json,
  abi/IERC20.json, scripts/deploy-auto.mjs. Verified after sync: repo
  visibility public, README on main shows the Deployment section.
- Note: a `git clone` of the repo into /tmp was flagged by an
  execution-risk check mid-task, so no git operations were run inside
  the clone; the API sync route was used instead and the clone was left
  untouched.

## What remains (not done by this task, by design)

- DoraHacks submission (needs the owner's DoraHacks account session):
  repo link, contract address + explorer link, demo = repo's
  demo/index.html, text from draft.md, payout address = the owner's
  receiving-only EVM wallet `0x00f66cb410890171a05a3afdf2ad1e8888888888`
  (never sign with it). Deadline 2026-12-11 16:00 CST.
- If Top 5: live Demo Day 2026-12-15 14:00 CST — the owner must attend
  in person; a pre-recorded video cannot replace attendance.

---

# RECHECK — round 2: adversarial second pass + v2 redeploy (2026-12-09 evening)

Second-angle review of the SUBMITTED project (BUIDL 53843), per the
owner's "反复检查、完善到精品" instruction. Method: assume the first pass
was wrong; try to break the escrow. New probe suite:
`test/probes.test.mjs` (10 probes, now part of `npm test`).

## Environment note (probe tooling)

This ganache build has no `evm_setNextBlockTimestamp` and applies
`evm_increaseTime` with a lag, but block timestamps track the real
clock exactly (verified empirically). Boundary probes therefore use
short (3–6 s) deadlines and mine a block inside the exact target
second, verifying the landing from the block itself. An early run of
the probes produced 3 false alarms caused purely by the broken time
control; those were diagnosed as harness artifacts (debug scripts,
since removed) and re-run with the corrected method before any
conclusion was drawn.

## Findings

### DEFECT 1 (High) — markDelivered had no deadline gate → refund race
`markDelivered` never checked the clock. A merchant who never shipped
could, at/after the deadline, mark the order Delivered — instantly
blocking the buyer's `refund()` (Locked-only) and unlocking
`releaseAfterDeadline()` for immediate payout. The documented safety
rail "merchant never delivers by the deadline → buyer refunds" was
race-dependent. Confirmed by real-send probes (post-deadline and
exactly-at-deadline marks both succeeded on v1).
**Fix:** `markDelivered` now reverts `DeadlinePassed()` when
`block.timestamp >= deadline` (delivery window = strictly before the
deadline, mirroring `cancel`).

### DEFECT 2 (Medium) — requested-amount accounting → fee-on-transfer insolvency
`createOrder` recorded the requested `amount`, not what arrived. With
a fee-on-transfer token (probe: 10% fee mock), the escrow held 90
against a recorded 100: payout of the recorded amount reverts forever
(order stuck in Delivered) or, with several orders open, drains other
buyers' funds. The deployed token (official tUSD8) takes no fee, so
v1 was not exploitable as deployed — but the accounting was wrong.
**Fix:** `createOrder` now measures the balance delta around
`transferFrom` and records/emits the received amount; a zero-yield
transfer reverts. Payouts can never exceed funds held.

### Checked and found CORRECT (probes pass on both v1 logic and v2)
- Exact deadline boundaries: refund opens AT the deadline, cancel
  closes AT it, releaseAfterDeadline fires AT it and not 1 s before;
  markDelivered (v2) succeeds 1 s before, reverts at it.
- Confirmation-of-Payee: case differences, leading/trailing/double
  spaces, trailing newline, empty string, Cyrillic lookalike and
  zero-width-space variants of a registered name ALL revert; exact
  name passes; 64-byte name OK, 65-byte and empty registrations
  revert; re-registration does not rewrite existing orders.
- Illegal transitions: confirm on Locked, double-confirm, confirm
  after refund, cancel/refund after Delivered, auto-release on a
  Locked order, stranger refund, stranger/double markDelivered — all
  revert. Order ids are single-use forever, including after terminal
  states. Late buyer confirmation (after deadline, Delivered) works.
- Creation edges: zero amount, zero-address merchant, self-payment,
  deadline == now, deadline == now + 30 days (OK), beyond (reverts).
- Reentrancy: hostile token calling back into confirmReceipt during
  payout cannot double-pay (paid exactly once, escrow drained to 0).
- Stuck-funds audit: every non-terminal state has an exit (Locked →
  cancel/refund/deliver; Delivered → confirm/auto-release). The only
  residual is payer-key-loss while Locked (refund/cancel are
  payer-only by design; recipient is hard-coded, and making refund
  permissionless was considered and rejected as out-of-model scope
  creep for this fix round — recorded here as a known design choice).

## Fix verification
- Recompiled (Shanghai): AevumEscrow runtime 6,566 bytes.
- `npm test` = main suite 7/7 + probes 10/10 (probes failed 3/10 on v1
  for exactly the two defects above, pass 10/10 on v2).

## v2 deployment (2026-12-09, chain 44005)
- **AevumEscrow v2: `0x3F19245fA6168357Dbd5331924F79C69246575e4`**
- Deploy tx: `0x3095e1680b38bde7bcfd643496accb3f88f8a96498ab273b1ff51f50d06b5d1f`
  (receipt status 1, block 5283128)
- RPC verification: on-chain runtime code byte-identical to the local
  build of the fixed source; `token()` = official tUSD8
  `0x456569838f1d43009A91ebA4263147Afd7233483`; `MAX_DEADLINE()` = 30 days.
- Live smoke test on the real tUSD8: createOrder (1 tUSD8, recorded
  amount exactly 1,000,000) → cancel → full refund; roundtrip clean
  (create tx `0xc58d63bb…f972b90`, cancel tx `0x55e6f70d…3e2c37399e9`).
- v1 (`0xe7BA…Eab5`) abandoned: holds no funds (only deployment; the
  5 tUSD8 never moved into it) and is referenced nowhere current.
- Updated for v2: contracts/AevumEscrow.sol, abi/AevumEscrow.json,
  deployment.json, README.md (deployment + "Why v2"), draft.md,
  checklist.md, demo/index.html (pre-filled address), package.json
  (probes in `npm test`). Repo re-synced via GitHub Contents API.
- **BUIDL 53843 still points at v1** (address + explorer link in the
  appended deployment block, demo link, video description) — updating
  it is browser work, handed back to the caller with a concrete list.

## Round-2 addendum — field comparison + docs polish
- The public builds list (dorahacks.io/hackathon/qday/build) rejects
  plain fetches (HTTP 405), so the field comparison is grounded on one
  competitor's public project page (AutoTasker Hub, same challenge)
  plus our own submission facts — not a full field survey.
- Competitor includes that we lacked, now fixed in-repo: an ASCII
  state-machine diagram and a dedicated on-chain evidence table
  (deploy + smoke txs) in README.md. Still outstanding (BUIDL-page
  only, caller's list): custom logo (ours is "Default"), screenshots
  or diagram inside the BUIDL description.

## 查库查重结论（补记，2026-12-09 23:50）
- 我方此前未交过本场（Aevum Builder Challenge #1 首交，BUIDL 53843）；无重复提交。
- 与队友作品无雷同：队长 Aevum PayLink（BUIDL 53782）为直付链接机制，我方 AevumEscrow 为双人托管合约（买家锁款、确认后释放，含退款/取消、到期退款、超时自动释放与收款人姓名核对），角度与实现均不同，提交前已核。

---

# RECHECK — round 3: pre-deadline adversarial sweep (2026-12-10 ~04:55 CST)

Ordered as the top-priority item of a full sweep. Method: re-verify every
public deliverable from scratch, assume prior rounds missed something.
Window: BUIDL 53843 remains editable until the final deadline
2026-12-11 16:00 CST (per the main session; the DoraHacks page itself
cannot be text-fetched from here — see below).

## 1. DoraHacks BUIDL page — COULD NOT be fetched directly
- `browser.open https://dorahacks.io/build/53843` → HTTP 405 (upstream
  rejected), the same behaviour recorded in round 2 for the builds list.
  A web search for the BUIDL did not surface its content either.
- Therefore the BUIDL page's current text was NOT independently verified
  in this round; nothing below claims otherwise. Status "Approved",
  track and field values rest on the main session's handoff.
- Corroboration obtained indirectly: the v2 demo video the main session
  says is linked from the BUIDL (YouTube `zz466IRpAWk`) is publicly
  reachable, titled "AevumEscrow — Trustless Escrow for tUSD8 Payments |
  Aevum Builder Challenge #1", and its description carries the v2
  contract address, the live demo URL and the repo URL (all correct).
- STILL OPEN (needs main session, logged-in browser, before
  2026-12-11 16:00 CST): eyeball the BUIDL description's appended
  deployment block and confirm it shows the v2 address
  `0x3F19245fA6168357Dbd5331924F79C69246575e4` + v2 deploy tx
  `0x3095e168…f50d06b5d1f` (not the v1 `0xe7BA…Eab5` block appended at
  first submission), and that the video link is `zz466IRpAWk`.

## 2. GitHub repo — verified live
- https://github.com/PandiChang/aevum-escrow is PUBLIC, MIT, main branch;
  README rendered matches the local README (v2 address, deploy tx, smoke
  txs, evidence table). No keys/secrets in the tree; `deployment.json`
  and videos are not in the repo. Demo file present under `demo/`.

## 3. Live demo — verified live
- https://pandichang.github.io/aevum-escrow/demo/ returns the demo page;
  the underlying `demo/index.html` (same source as local) pre-fills the
  v2 contract address and the official tUSD8 address; chain 44005 config
  (RPC/explorer/0xabe5) correct.

## 4. On-chain re-verification (RPC, this round, independent)
- `eth_getCode` at v2: 6,566 runtime bytes. Recompiled the local source
  with the repo's exact settings (solc 0.8.39, Shanghai, optimizer 200):
  runtime is byte-identical to the chain EXCEPT the slots occupied by
  the immutable tUSD8 address (local build has zero placeholders) — and
  the trailing CBOR metadata hash matches exactly, i.e. the deployed
  contract was compiled from precisely this source. (Round-2's
  "byte-identical" claim is hereby made precise: identical modulo the
  immutable slot, which is the strongest form available for a contract
  with an immutable.)
- `token()` = `0x456569838f1d43009A91ebA4263147Afd7233483` (official
  tUSD8); `MAX_DEADLINE()` = 2,592,000 s (30 days). v1 address still has
  code (6,156 bytes) and remains abandoned/unreferenced.

## 5. Tests — one flake found, fixed, suite green
- First full `npm test` this round: 16/17 — probe 1
  ("markDelivered after deadline") failed with `OrderNotFound` at the
  post-attempt `getOrder`. Probes alone re-ran 10/10. Diagnosis: the
  probe used a 3-second order deadline; on this slow shared VM the
  approve + createOrder sends can land after it under load (the same
  real-clock harness sensitivity documented in round 2). Harness
  fragility, NOT a contract defect — the deployed contract is untouched
  and its behaviour is covered by the other boundary probes.
- Fix: probe 1 deadline 3s → 15s with an explanatory comment (assertion
  unchanged). Full suite re-run after the fix: **17/17 pass**.

## 6. Content defects found in the repo and FIXED this round
1. README "Submission checklist (what is still needed)" claimed the
   DoraHacks submission was still outstanding — stale since 2026-12-09.
   Replaced with a "Submission status" section (BUIDL 53843, links,
   edit deadline, Demo Day).
2. README heading "Known limitations (v1, stated honestly)" — the "(v1)"
   label was stale; the limitations describe the current v2. Removed.
3. README called `registerPayee` "optional, one-time" — re-registration
   is in fact allowed (and probe-covered). Corrected.
4. draft.md header claimed the submission was outstanding; the Demo Day
   presenter and Team sections still held "[TO FILL BY OWNER]"
   placeholders; the live-demo line pointed only at the repo file.
   All fixed (submitted status + BUIDL link; presenter/member =
   Pandi Chang / PandiChang; Pages demo URL added).
5. checklist.md had no completion status — added a 2026-12-10 status
   note (steps 1–4 done; only Demo Day remains, if Top 5).
6. verification.md §4 ("NOT deployed / NOT submitted", true on
   2026-11-29) had no superseded marker — added a dated addendum
   pointing to the v2 deployment, the submission, and this file.
7. PROGRESS.md top status line still said "BUIDL page still points at
   v1" — replaced with a pointer to the round-3 entry appended below it.
- Historical v1 mentions elsewhere (README "Why v2", PROGRESS log
  entries) are accurate history and were deliberately left unchanged.

## 7. Rules cross-check (against verification.md §1, the recorded rules)
- Required package: public repo ✓, Aevum integration evidence (contract
  address + explorer + txs in README/BUIDL draft) ✓, live deployment /
  working demo ✓ (Pages), video ✓ (public, v2), documentation ✓
  (problem/architecture/workflow/tech in README + draft). Solo entry
  allowed ✓. Test tokens only ✓. MIT license ✓. No fee/deposit ✓.
- No disqualifiers found: repo public, demo live, video publicly
  reachable (not private), contract live on the required testnet,
  v2 address consistent across README / demo / deployment.json /
  draft.md / YouTube description.

## 8. Fixes pushed to GitHub (Contents API, one commit per file)
- test/probes.test.mjs → 12afcd5fef16967d4728f9d2a50c944a0ebe7998
- README.md → 7252675b8276f7211af595fb7b3d07aebee371a0
- draft.md → ae161d916a57c72ffcab21d77c3837df1062a1e6
- checklist.md → 10669fd61e61be35ebecc36055449c61f3cf9076
- verification.md → ef0ff2590d936a614ca599135bd065a46f756f2b
- PROGRESS.md → 97ea68682f8f1212db5d758199630a3d1bee4904
- (This RECHECK.md round-3 append is pushed in the commit that follows;
  its hash is reported to the caller, not recorded here.)

## 查库查重结论（本轮复核）
- 与第 2 轮结论一致、无变化：本场我方仅此一份（BUIDL 53843）；与队长
  Aevum PayLink（BUIDL 53782，直付链接）机制不同，无雷同。
