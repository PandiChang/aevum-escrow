# PROGRESS — Aevum Builder Challenge #1 (AevumEscrow)

Updated 2026-12-09 ~20:05 CST.

## Status: DEPLOYED + repo live. Only the DoraHacks submission remains.

- Concept: **AevumEscrow** — merchant checkout escrow for tUSD8 on Aevum
  Testnet (Invoice Payments + Confirmation of Payee tracks). Funds are
  held by the contract until the buyer confirms delivery; deadline
  refund, cancel, and auto-release paths; payee-name check.
  Substantially different from the captain's submitted "Aevum PayLink"
  (payment links / direct pay) — verified again on deploy day, see
  RECHECK.md.
- Contract: `contracts/AevumEscrow.sol`, written from scratch, compiled
  (Shanghai), tests 7/7.
- Faucet: web faucet is paused on-chain (dead end, documented in
  verification.md §3b). Discord `/faucet` claim by the owner succeeded
  2026-12-09 19:58 CST → 1 tQDAY + 5 tUSD8 to the testnet auto wallet
  `0x106b1282E5C5af52fa695850E482f80579974fC0`.
- Deployment (2026-12-09): AevumEscrow at
  `0xe7BA429eD9A14da596c86E5F19d5571A8997Eab5`, tx
  `0xa1be8d37a6dc4b95c1e784a3c991318647570314c3e73f1bc5884146c22fca4c`,
  verified on-chain via RPC (see RECHECK.md and deployment.json).
- Repo: https://github.com/PandiChang/aevum-escrow (public, synced
  2026-12-09 via GitHub API).
- Submission draft: draft.md (links filled). Checklist: checklist.md.

## Remaining

1. **DoraHacks submission** — needs the owner's DoraHacks account
   session; deadline **2026-12-11 16:00 CST**. Submit repo link,
   contract address + explorer link, demo (repo demo/index.html),
   draft.md text; payout address = owner's receiving-only EVM wallet.
2. If Top 5: **live Demo Day 2026-12-15 14:00 CST** — owner must
   attend; pre-recorded video cannot replace attendance.
