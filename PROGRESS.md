# PROGRESS — Aevum Builder Challenge #1 (AevumEscrow)

Updated 2026-12-09 ~20:05 CST.

## Status: SUBMITTED (BUIDL 53843) — v2 is the live contract; see the 2026-12-10 round-3 entry at the bottom for the current state.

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

## Demo video (2026-12-09 evening)

- `demo-video.mp4` produced for the DoraHacks submission (demo video link
  is required by the challenge): 104 s, 1920×1080 @ 30 fps, H.264 + AAC
  (silent track), ~2.1 MB.
- No narration: no TTS tool is installed locally and downloads were out of
  scope, so the story is told with English text overlays.
- Visuals: 8 designed cards (PIL, Noto Sans / DejaVu Sans Mono) — title,
  problem, 4-step flow with state machine, Confirmation-of-Payee example
  ("Acme Store" creates / "Acme Stor" reverts), safety rails, live
  deployment proof (contract, deploy tx, block 5279798, RPC checks), tech
  notes (7 passing tests, zero dependencies), closing card with repo,
  live demo URL and contract address. Assembled with ffmpeg (slow zoom +
  fades). All copy taken from draft.md / README.md; no invented facts.
- Live-page screenshots were attempted first but this VM's network proxy
  blocks headless Chrome page loads (ERR_TUNNEL_CONNECTION_FAILED), so the
  deployment facts are presented as a proof card instead; the closing card
  points viewers to the live demo and explorer.
- Verified with ffprobe and by extracting frames at 5/30/47/66/100 s
  (all render correctly, no blank frames).

## 2026-12-09 20:31 CST — SUBMITTED
- DoraHacks BUIDL 53843: https://dorahacks.io/build/53843 — status Under Review (verified on hackathon Builds list + detail page buttons changed to Manage Submission).
- Track: Decentralized Payments; Experience: Mid-Level Developer (2-4 years); Prior hackathon: ETHGlobal Agentic Markets (Dec 2026); Looking for teammates: No.
- Contact: Telegram @ChangPandi / Discord cyd2334.
- Links on BUIDL: repo https://github.com/PandiChang/aevum-escrow ; demo https://pandichang.github.io/aevum-escrow/demo/ (Pages enabled 2026-12-09 20:1x, HTTP 200); video https://www.youtube.com/watch?v=qQ7I2Lcbt7Y (Unlisted, 1:45, text-overlay narration — no local TTS available).
- Board sync post: bounty-team-board issue #254.
- Follow-up running: verify contract address/explorer visible in BUIDL description; append deployment block if missing.
- If Top 5: user must attend online Demo Day 2026-12-15 14:00 CST in person.
- 2026-12-09 20:34 CST: BUIDL description verified — contract address/explorer were missing from the displayed description; deployment block (contract, explorer, deploy tx, tUSD8 token) appended via Edit, saved and re-verified visible on the public BUIDL page; submission status unchanged (still submitted, Decentralized Payments).

## 2026-12-09 evening — Round-2 adversarial review + v2 redeploy
- Second-pass probes (test/probes.test.mjs, 10 probes) found 2 real defects in v1: (1) markDelivered had no deadline gate → merchant could block buyer refund with a last-second delivery claim; (2) createOrder recorded the requested amount, not the received amount → fee-on-transfer insolvency/stuck funds. Full detail in RECHECK.md round 2.
- Both fixed; suite now 17/17 (7 end-to-end + 10 probes). Contract recompiled (runtime 6,566 bytes).
- **v2 deployed: `0x3F19245fA6168357Dbd5331924F79C69246575e4`**, tx `0x3095e1680b38bde7bcfd643496accb3f88f8a96498ab273b1ff51f50d06b5d1f`, block 5283128. RPC-verified byte-identical to local build; live tUSD8 smoke test (create → cancel → full refund) clean. v1 `0xe7BA…Eab5` abandoned, holds no funds.
- Repo files updated + re-synced (contract, ABI, README, draft, checklist, demo pre-fill, package.json, RECHECK, PROGRESS).
- PENDING (caller, browser): BUIDL 53843 still shows v1 address/explorer in the appended deployment block; demo page + video description fine after repo sync except the BUIDL text block. See final report list.
- 2026-12-09 21:12 CST: demo-video-v2.mp4 produced (104s, 1080p, cards in video-v2/; card 5 covers both v2 fixes, card 6/8 show v2 contract 0x3F19245f...75e4, block 5283128, 17/17 tests; frames at 58s/97s visually verified; no v1 address anywhere). Upload to YouTube in progress; BUIDL video link + deployment block update follows once the URL returns.
- 2026-12-09 20:47 CST: custom logo (teal shield + gold coin, logo.png) uploaded to BUIDL 53843, verified displayed; submission intact.

## 2026-12-10 ~04:55 CST — Round-3 adversarial re-review (pre-deadline sweep)
- Independent second-angle recheck of the submitted entry (details in RECHECK.md round 3): repo public, README/demo/video all on v2, on-chain runtime code re-verified against the local source (identical except the immutable tUSD8 slots; metadata hash matches), token()/MAX_DEADLINE() correct.
- Found and fixed in-repo: one flaky probe (3s deadline under load → 15s; full suite re-run 17/17), stale "submission still outstanding" text in README/draft/checklist, "[TO FILL BY OWNER]" placeholders in draft.md, "(v1)" label on the README limitations section, registerPayee described as "one-time" (it is re-registerable), verification.md §4 superseded note.
- DoraHacks BUIDL page itself cannot be text-fetched from the pipeline (HTTP 405, same as earlier rounds); per the main session the BUIDL is Approved and links the v2 video (YouTube zz466IRpAWk, description verified publicly this round: v2 address, demo + repo links correct). The BUIDL description's deployment block wording remains a main-session eyeball item before the 2026-12-11 16:00 CST edit deadline.
