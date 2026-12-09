# Owner checklist — Aevum Builder Challenge #1 (only steps that need you)

> Status 2026-12-10: steps 1–4 are DONE (contract v2 deployed, public
> repo live, submitted to DoraHacks 2026-12-09 as BUIDL 53843). Only
> step 5 remains, and only if the entry reaches the Top 5. This file is
> kept as the record of the owner steps.

Everything else is already built and tested (see README.md). Do these in
order. Nothing here asks you to send a password or a private key in chat.

## 1. Fresh TEST-ONLY wallet (you, ~5 min)
- Create a brand-new wallet for testnet only (e.g. a new MetaMask account).
  **Never use your payout / savings wallet for this.** It only ever holds
  test tokens worth $0.
- Claim test tokens: https://faucet.qday.info (5 tQDAY, once per 24h) or
  QDay Discord `/faucet` with your Discord account **cyd2334**
  (1 tQDAY + 5 tUSD8). No ETH or real stablecoins needed to claim.

## 2. Deploy to Aevum Testnet (you, ~10 min)
- In `~/workspace/bounty/aevum-builder/`: `npm install`, `npm run compile`.
- Deploy with the test-only key from the environment only:
  `DEPLOYER_KEY=<test-only key> node scripts/deploy.mjs`
  (never paste the key in chat, never commit it).
- Copy the printed contract address + explorer link into `README.md`,
  `draft.md`, and `demo/index.html` (replace the placeholder).

## 3. Public GitHub repo (you, ~10 min)
- Create a public repo (MIT license, already in the folder), push the
  `aevum-builder/` contents. No `.env`, no keys, no `node_modules`
  (`.gitignore` already covers them).
- Check the repo opens in a logged-out browser and the README runs.

## 4. Register + submit on DoraHacks (you, before the deadline)
- Page: https://dorahacks.io/hackathon/qday/detail
- **Deadline: 11 Dec 2026, 08:00 UTC (16:00 CST). Late submissions are
  not accepted.** Submit early; the portal gets slow at the end.
- Submit: public repo link, deployed contract address + explorer link,
  demo link, and the draft in `draft.md`. Payout address for the USDT
  prize is the address you give at submission (receiving only — never
  sign with your payout wallet).
- Solo entry (per your rule: solo unless teaming is required). If you
  want teammates, tell me before submitting — team is 2–4 and must be
  formed before the event.

## 5. If Top 5: live Demo Day (you, 15 Dec)
- **15 Dec 2026, 06:00 UTC (14:00 CST).** At least one team member must
  attend the live 3–5 min demo call — a pre-recorded video cannot replace
  attendance. Demo script is in `draft.md`.

## Already done (you do NOT need to do these)
- Rules verified on the official DoraHacks + QDay + starter-kit pages.
- Contract written from scratch, compiled (Shanghai EVM), 17/17 tests pass
  (7 end-to-end + 10 adversarial probes; v2 redeployed 2026-12-09 after the
  probe round found and fixed two defects — see README "Why v2").
- Demo page, deploy script, README, submission draft written.
- No fee / deposit / payment made; no wallet connected or signed.
