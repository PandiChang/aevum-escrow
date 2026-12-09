// Adversarial probe tests for AevumEscrow — SECOND-PASS review (2026-12-09).
// These encode the SECURE expected behavior; a failing probe = a finding.
// Run: node --test test/probes.test.mjs
//
// Time control in this environment: this ganache build has no
// evm_setNextBlockTimestamp and applies evm_increaseTime with a lag, BUT
// block timestamps track the real clock exactly (verified empirically).
// So boundary probes use SHORT deadlines (5 s) and mine a block in the
// exact target second, verifying the landing from the block itself.
import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import ganache from "ganache";
import { ethers } from "ethers";
import solc from "solc";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const escrowJson = JSON.parse(readFileSync(join(root, "abi", "AevumEscrow.json"), "utf8"));
const mockJson = JSON.parse(readFileSync(join(root, "abi", "MockUSD8.json"), "utf8"));
const ONE = 1_000_000n;

let sharedProvider, sharedServer;
before(async () => {
  sharedServer = ganache.server({
    chain: { chainId: 44005 },
    wallet: { deterministic: true },
    logging: { quiet: true },
  });
  await sharedServer.listen(0);
  sharedProvider = new ethers.JsonRpcProvider(`http://127.0.0.1:${sharedServer.address().port}`);
});
after(async () => { await sharedServer.close(); });

function compileInline(name, src) {
  const input = {
    language: "Solidity",
    sources: { "inline.sol": { content: src } },
    settings: {
      evmVersion: "shanghai",
      optimizer: { enabled: true, runs: 200 },
      outputSelection: { "*": { "*": ["abi", "evm.bytecode.object"] } },
    },
  };
  const out = JSON.parse(solc.compile(JSON.stringify(input)));
  const errs = (out.errors ?? []).filter((e) => e.severity === "error");
  if (errs.length) throw new Error("inline compile failed: " + errs.map((e) => e.formattedMessage).join("\n"));
  const c = out.contracts["inline.sol"][name];
  return { abi: c.abi, bytecode: "0x" + c.evm.bytecode.object };
}

const FEE_TOKEN_SRC = `
contract FeeToken {
  mapping(address => uint256) public balanceOf;
  mapping(address => mapping(address => uint256)) public allowance;
  function mint(address to, uint256 a) external { balanceOf[to] += a; }
  function approve(address s, uint256 a) external returns (bool) { allowance[msg.sender][s] = a; return true; }
  function _move(address f, address t, uint256 a) internal returns (bool) {
    require(balanceOf[f] >= a, "bal");
    uint256 fee = a / 10;
    balanceOf[f] -= a; balanceOf[t] += a - fee; return true;
  }
  function transfer(address t, uint256 a) external returns (bool) { return _move(msg.sender, t, a); }
  function transferFrom(address f, address t, uint256 a) external returns (bool) {
    require(allowance[f][msg.sender] >= a, "allow");
    allowance[f][msg.sender] -= a; return _move(f, t, a);
  }
}`;

const REENTRANT_TOKEN_SRC = `
contract ReentrantToken {
  mapping(address => uint256) public balanceOf;
  mapping(address => mapping(address => uint256)) public allowance;
  address public target; bytes32 public targetOrder; bool public armed;
  function mint(address to, uint256 a) external { balanceOf[to] += a; }
  function approve(address s, uint256 a) external returns (bool) { allowance[msg.sender][s] = a; return true; }
  function setTarget(address t, bytes32 id) external { target = t; targetOrder = id; armed = true; }
  function transferFrom(address f, address t, uint256 a) external returns (bool) {
    require(balanceOf[f] >= a, "bal"); require(allowance[f][msg.sender] >= a, "allow");
    allowance[f][msg.sender] -= a; balanceOf[f] -= a; balanceOf[t] += a; return true;
  }
  function transfer(address t, uint256 a) external returns (bool) {
    require(balanceOf[msg.sender] >= a, "bal");
    balanceOf[msg.sender] -= a; balanceOf[t] += a;
    if (armed) {
      armed = false;
      (bool ok, ) = target.call(abi.encodeWithSignature("confirmReceipt(bytes32)", targetOrder));
      ok; // result intentionally ignored: outer call must still succeed exactly once
    }
    return true;
  }
}`;

async function setup(tokenJson) {
  const provider = sharedProvider;
  const [deployer, buyer, merchant, stranger] = await Promise.all(
    [0, 1, 2, 3].map((i) => provider.getSigner(i)),
  );
  const token = await new ethers.ContractFactory(tokenJson.abi, tokenJson.bytecode, deployer).deploy();
  await token.waitForDeployment();
  const escrow = await new ethers.ContractFactory(escrowJson.abi, escrowJson.bytecode, deployer)
    .deploy(await token.getAddress());
  await escrow.waitForDeployment();
  await token.mint(await buyer.getAddress(), 1000n * ONE);
  return { provider, deployer, buyer, merchant, stranger, token, escrow };
}

async function latestTs(provider) {
  return BigInt((await provider.getBlock("latest")).timestamp);
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// Mine a block whose timestamp is EXACTLY `target` (a unix second >= now).
// Waits in real time until that second begins, mines immediately, verifies.
// Returns true on an exact landing, false if the second was overshot.
async function mineAtExactly(provider, target) {
  const waitMs = Number(target) * 1000 - Date.now();
  if (waitMs > 0) await sleep(waitMs);
  await provider.send("evm_mine", []);
  return (await latestTs(provider)) === target;
}

// Mine blocks until the chain timestamp is >= target (real-time wait).
async function advancePast(provider, target) {
  let cur = await latestTs(provider);
  while (cur < target) {
    await sleep(Math.min(1000, Number(target - cur) * 1000 + 25));
    await provider.send("evm_mine", []);
    cur = await latestTs(provider);
  }
  return cur;
}

async function expectRevert(promise) {
  await assert.rejects(promise, (err) => err.code === "CALL_EXCEPTION" || /revert/i.test(err.message || ""));
}

async function callOk(promise) {
  try { await promise; return true; } catch { return false; }
}

// Real send (mines a block) that must fail on-chain.
async function expectSendFail(promise) {
  await assert.rejects(
    (async () => {
      const tx = await promise;
      const receipt = await tx.wait();
      if (receipt.status === 0) throw new Error("tx reverted on-chain");
      return receipt;
    })(),
  );
}

function oid(n) {
  return ethers.keccak256(ethers.toUtf8Bytes(`probe-${n}`));
}

async function makeOrder(ctx, id, dlSeconds, amount = 10n * ONE, name = "") {
  const { provider, buyer, merchant, token, escrow } = ctx;
  const dl = (await latestTs(provider)) + BigInt(dlSeconds);
  await token.connect(buyer).approve(await escrow.getAddress(), amount);
  await escrow.connect(buyer).createOrder(id, await merchant.getAddress(), name, amount, dl);
  return dl;
}

// ---------- Probe 1: markDelivered AFTER the deadline must not be possible ----------
// Design promise: "If the merchant never delivers by the deadline, the buyer refunds."
// If the merchant can still mark delivered after the deadline, the buyer's refund is
// blocked and releaseAfterDeadline pays the merchant immediately — a refund race.
test("PROBE markDelivered after deadline reverts; buyer refund still works", async () => {
  const ctx = await setup(mockJson);
  const { provider, buyer, merchant, token, escrow } = ctx;
  const id = oid("late-deliver");
  // 15s (not 3s): on a slow/shared machine the approve + createOrder sends
  // can take longer than a 3s deadline to land, which made this probe flaky
  // (observed once under load, 2026-12-10). The assertion is unchanged:
  // the order is created well before its deadline, then time advances past it.
  const dl = await makeOrder(ctx, id, 15);
  await advancePast(provider, dl + 2n); // past the deadline, order still Locked
  await expectSendFail(escrow.connect(merchant).markDelivered(id, { gasLimit: 300000 }));
  assert.equal((await escrow.getOrder(id)).status, 1n); // still Locked
  await escrow.connect(buyer).refund(id); // the promised safety rail
  assert.equal(await token.balanceOf(await buyer.getAddress()), 1000n * ONE);
});

test("PROBE markDelivered exactly AT deadline reverts; 1s before succeeds", async () => {
  const ctx = await setup(mockJson);
  const { provider, merchant, escrow } = ctx;
  let hitAt = false;
  let hitBefore = false;
  for (let i = 0; i < 5 && !(hitAt && hitBefore); i++) {
    if (!hitBefore) {
      const idB = oid(`deliver-1s-before-${i}`);
      const dlB = await makeOrder(ctx, idB, 6);
      if (await mineAtExactly(provider, dlB - 1n)) {
        hitBefore = true;
        assert.equal(
          await callOk(escrow.connect(merchant).markDelivered.staticCall(idB)),
          true,
          "markDelivered must succeed 1s before the deadline",
        );
      }
    }
    if (!hitAt) {
      const idA = oid(`deliver-at-deadline-${i}`);
      const dlA = await makeOrder(ctx, idA, 6);
      if (await mineAtExactly(provider, dlA)) {
        hitAt = true;
        assert.equal(
          await callOk(escrow.connect(merchant).markDelivered.staticCall(idA)),
          false,
          "markDelivered must revert exactly at the deadline",
        );
      }
    }
  }
  assert.ok(hitAt && hitBefore, `exact landings not achieved (at=${hitAt}, before=${hitBefore})`);
});

// ---------- Probe 2: exact deadline boundaries for refund / cancel / auto-release ----------
test("PROBE boundary: refund opens exactly AT deadline; cancel closes AT deadline", async () => {
  const ctx = await setup(mockJson);
  const { provider, buyer, token, escrow } = ctx;
  let checkedBefore = false;
  let checkedAt = false;
  for (let i = 0; i < 5 && !(checkedBefore && checkedAt); i++) {
    const id = oid(`boundary-refund-${i}`);
    const dl = await makeOrder(ctx, id, 6, 30n * ONE);
    if (!checkedBefore && (await mineAtExactly(provider, dl - 1n))) {
      checkedBefore = true;
      assert.equal(await callOk(escrow.connect(buyer).refund.staticCall(id)), false,
        "refund must revert 1s before the deadline");
      assert.equal(await callOk(escrow.connect(buyer).cancel.staticCall(id)), true,
        "cancel must succeed 1s before the deadline");
    }
    if (!checkedAt && (await mineAtExactly(provider, dl))) {
      checkedAt = true;
      assert.equal(await callOk(escrow.connect(buyer).cancel.staticCall(id)), false,
        "cancel must revert exactly at the deadline");
      assert.equal(await callOk(escrow.connect(buyer).refund.staticCall(id)), true,
        "refund must succeed exactly at the deadline");
      await escrow.connect(buyer).refund(id);
      assert.equal((await escrow.getOrder(id)).status, 4n); // Refunded
      assert.equal(await token.balanceOf(await buyer.getAddress()), 1000n * ONE);
    }
  }
  assert.ok(checkedBefore && checkedAt, `exact landings not achieved (before=${checkedBefore}, at=${checkedAt})`);
});

test("PROBE boundary: releaseAfterDeadline fires exactly AT deadline, not 1s before", async () => {
  const ctx = await setup(mockJson);
  const { provider, merchant, stranger, token, escrow } = ctx;
  let checkedBefore = false;
  let checkedAt = false;
  for (let i = 0; i < 5 && !(checkedBefore && checkedAt); i++) {
    const id = oid(`boundary-release-${i}`);
    const dl = await makeOrder(ctx, id, 6, 40n * ONE);
    await escrow.connect(merchant).markDelivered(id);
    if (!checkedBefore && (await mineAtExactly(provider, dl - 1n))) {
      checkedBefore = true;
      assert.equal(await callOk(escrow.connect(stranger).releaseAfterDeadline.staticCall(id)), false,
        "releaseAfterDeadline must revert 1s before the deadline");
    }
    if (!checkedAt && (await mineAtExactly(provider, dl))) {
      checkedAt = true;
      assert.equal(await callOk(escrow.connect(stranger).releaseAfterDeadline.staticCall(id)), true,
        "releaseAfterDeadline must succeed exactly at the deadline");
      const mBefore = await token.balanceOf(await merchant.getAddress());
      await escrow.connect(stranger).releaseAfterDeadline(id); // anyone may call
      assert.equal(await token.balanceOf(await merchant.getAddress()), mBefore + 40n * ONE);
      assert.equal((await escrow.getOrder(id)).status, 3n); // Released
    }
  }
  assert.ok(checkedBefore && checkedAt, `exact landings not achieved (before=${checkedBefore}, at=${checkedAt})`);
});

// ---------- Probe 3: Confirmation-of-Payee bypass attempts ----------
test("PROBE CoP: case/space/unicode/empty variants of a registered name all revert", async () => {
  const ctx = await setup(mockJson);
  const { provider, buyer, merchant, token, escrow } = ctx;
  await escrow.connect(merchant).registerPayee("Acme Store");
  const m = await merchant.getAddress();
  const dl = (await latestTs(provider)) + 3600n;
  await token.connect(buyer).approve(await escrow.getAddress(), 100n * ONE);
  const variants = [
    "acme store",          // lower case
    "ACME STORE",          // upper case
    "Acme Store ",         // trailing space
    " Acme Store",         // leading space
    "Acme  Store",         // double space
    "Acme Storе",     // Cyrillic 'е' lookalike
    "Acme​Store",     // zero-width space
    "",                    // empty
    "Acme Store\n",        // trailing newline
  ];
  for (let i = 0; i < variants.length; i++) {
    await expectRevert(
      escrow.connect(buyer).createOrder.staticCall(oid(`cop-${i}`), m, variants[i], 10n * ONE, dl),
    );
  }
  // Exact name still works.
  await escrow.connect(buyer).createOrder(oid("cop-exact"), m, "Acme Store", 10n * ONE, dl);
  assert.equal((await escrow.getOrder(oid("cop-exact"))).status, 1n);
});

test("PROBE CoP: registration guards and re-registration semantics", async () => {
  const ctx = await setup(mockJson);
  const { provider, buyer, merchant, token, escrow } = ctx;
  await expectRevert(escrow.connect(merchant).registerPayee.staticCall("")); // empty name
  await expectRevert(escrow.connect(merchant).registerPayee.staticCall("A".repeat(65))); // > 64 bytes
  await escrow.connect(merchant).registerPayee("A".repeat(64)); // exactly 64 bytes OK
  await escrow.connect(merchant).registerPayee("Acme Store");
  const m = await merchant.getAddress();
  const dl = (await latestTs(provider)) + 3600n;
  await token.connect(buyer).approve(await escrow.getAddress(), 100n * ONE);
  await escrow.connect(buyer).createOrder(oid("cop-rereg"), m, "Acme Store", 10n * ONE, dl);
  // Merchant re-registers under a new name: the existing order keeps its stored name,
  // and new orders must use the NEW name.
  await escrow.connect(merchant).registerPayee("Acme Shop");
  assert.equal((await escrow.getOrder(oid("cop-rereg"))).payeeName, "Acme Store");
  await expectRevert(escrow.connect(buyer).createOrder.staticCall(oid("cop-old"), m, "Acme Store", 10n * ONE, dl));
  await escrow.connect(buyer).createOrder(oid("cop-new"), m, "Acme Shop", 10n * ONE, dl);
});

// ---------- Probe 4: illegal transitions from every state ----------
test("PROBE transitions: refund/cancel/release blocked from wrong states", async () => {
  const ctx = await setup(mockJson);
  const { provider, buyer, merchant, stranger, escrow } = ctx;
  // Delivered order: refund and cancel must revert; release too early must revert.
  const idD = oid("state-delivered");
  await makeOrder(ctx, idD, 3600);
  await escrow.connect(merchant).markDelivered(idD);
  await expectRevert(escrow.connect(buyer).refund.staticCall(idD));
  await expectRevert(escrow.connect(buyer).cancel.staticCall(idD));
  await expectRevert(escrow.connect(stranger).releaseAfterDeadline.staticCall(idD)); // before deadline
  // Locked order past deadline: releaseAfterDeadline must revert (not delivered).
  const idL = oid("state-locked");
  const dlL = await makeOrder(ctx, idL, 3);
  await advancePast(provider, dlL + 2n);
  await expectSendFail(escrow.connect(stranger).releaseAfterDeadline(idL, { gasLimit: 300000 }));
  // Stranger cannot refund someone else's order (documents payer-only refund path).
  await expectRevert(escrow.connect(stranger).refund.staticCall(idL));
  // After refund, confirm must revert; order id stays burned forever.
  await escrow.connect(buyer).refund(idL);
  await expectRevert(escrow.connect(buyer).confirmReceipt.staticCall(idL));
  const dl2 = (await latestTs(provider)) + 3600n;
  await expectRevert(escrow.connect(buyer).createOrder.staticCall(idL, await merchant.getAddress(), "", 10n * ONE, dl2));
  // markDelivered: stranger cannot, merchant cannot twice.
  const idM = oid("state-mark");
  await makeOrder(ctx, idM, 3600);
  await expectRevert(escrow.connect(stranger).markDelivered.staticCall(idM));
  await escrow.connect(merchant).markDelivered(idM);
  await expectRevert(escrow.connect(merchant).markDelivered.staticCall(idM));
  // Buyer can still confirm AFTER the deadline (late confirmation is allowed).
  await escrow.connect(buyer).confirmReceipt(idM);
  assert.equal((await escrow.getOrder(idM)).status, 3n);
});

// ---------- Probe 5: creation edges ----------
test("PROBE creation: deadline == now reverts; deadline == now+30d ok; beyond reverts", async () => {
  const ctx = await setup(mockJson);
  const { provider, buyer, merchant, token, escrow } = ctx;
  const m = await merchant.getAddress();
  await token.connect(buyer).approve(await escrow.getAddress(), 100n * ONE);
  const now = await latestTs(provider);
  await expectRevert(escrow.connect(buyer).createOrder.staticCall(oid("edge-now"), m, "", 10n * ONE, now));
  const maxDl = now + 30n * 24n * 3600n;
  await escrow.connect(buyer).createOrder(oid("edge-max"), m, "", 10n * ONE, maxDl); // exactly 30 days OK
  await expectRevert(
    escrow.connect(buyer).createOrder.staticCall(oid("edge-over"), m, "", 10n * ONE, maxDl + 86400n),
  );
  await expectRevert(
    escrow.connect(buyer).createOrder.staticCall(oid("edge-zeroaddr"), ethers.ZeroAddress, "", 10n * ONE, now + 3600n),
  );
});

// ---------- Probe 6: fee-on-transfer token solvency ----------
// The escrow records the REQUESTED amount. If the token skims a fee on transferFrom,
// the contract holds less than it owes: payout then reverts forever (stuck funds) or
// drains other orders. Secure behavior: the order must record what actually arrived.
test("PROBE fee-on-transfer: order completes and escrow stays solvent", async () => {
  const feeJson = compileInline("FeeToken", FEE_TOKEN_SRC);
  const ctx = await setup(feeJson);
  const { provider, buyer, merchant, token, escrow } = ctx;
  const id = oid("fee-order");
  const dl = (await latestTs(provider)) + 3600n;
  await token.connect(buyer).approve(await escrow.getAddress(), 100n * ONE);
  await escrow.connect(buyer).createOrder(id, await merchant.getAddress(), "", 100n * ONE, dl);
  const held = await token.balanceOf(await escrow.getAddress());
  const recorded = (await escrow.getOrder(id)).amount;
  assert.equal(recorded, held, "recorded amount must equal amount actually received");
  await escrow.connect(merchant).markDelivered(id);
  await escrow.connect(buyer).confirmReceipt(id); // must not revert / stick
  assert.equal((await escrow.getOrder(id)).status, 3n); // Released
  assert.equal(await token.balanceOf(await escrow.getAddress()), 0n); // fully drained, solvent
});

// ---------- Probe 7: reentrancy through a hostile token ----------
test("PROBE reentrancy: hostile token cannot double-pay via confirmReceipt callback", async () => {
  const reJson = compileInline("ReentrantToken", REENTRANT_TOKEN_SRC);
  const ctx = await setup(reJson);
  const { provider, buyer, merchant, token, escrow } = ctx;
  const id = oid("reentrant-order");
  const dl = (await latestTs(provider)) + 3600n;
  await token.connect(buyer).approve(await escrow.getAddress(), 25n * ONE);
  await escrow.connect(buyer).createOrder(id, await merchant.getAddress(), "", 25n * ONE, dl);
  await escrow.connect(merchant).markDelivered(id);
  await token.setTarget(await escrow.getAddress(), id); // arm the callback
  await escrow.connect(buyer).confirmReceipt(id);
  assert.equal(await token.balanceOf(await merchant.getAddress()), 25n * ONE); // paid exactly once
  assert.equal(await token.balanceOf(await escrow.getAddress()), 0n);
  assert.equal((await escrow.getOrder(id)).status, 3n);
});
