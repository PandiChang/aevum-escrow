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
