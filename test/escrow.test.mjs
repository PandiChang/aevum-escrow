// End-to-end tests for AevumEscrow against a local in-memory chain (ganache).
// Run: npm test
// Covers the full happy path plus every revert branch of the state machine.
// Amounts use 6 decimals like tUSD8 (1 tUSD8 = 1_000_000 units).
import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import ganache from "ganache";
import { ethers } from "ethers";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const escrowJson = JSON.parse(readFileSync(join(root, "abi", "AevumEscrow.json"), "utf8"));
const mockJson = JSON.parse(readFileSync(join(root, "abi", "MockUSD8.json"), "utf8"));

const ONE = 1_000_000n; // 1 tUSD8 in base units

// One shared in-memory chain (ganache) for the whole file, on chain 44005
// like Aevum Testnet. Started once; each test deploys fresh contracts.
let sharedProvider;
let sharedServer;
before(async () => {
  sharedServer = ganache.server({
    chain: { chainId: 44005 },
    wallet: { deterministic: true },
    logging: { quiet: true },
  });
  await sharedServer.listen(0);
  const port = sharedServer.address().port;
  sharedProvider = new ethers.JsonRpcProvider(`http://127.0.0.1:${port}`);
});
after(async () => {
  await sharedServer.close();
});

async function setup() {
  const provider = sharedProvider;
  const [deployer, buyer, merchant, stranger] = await Promise.all(
    [0, 1, 2, 3].map((i) => provider.getSigner(i)),
  );
  const mock = await new ethers.ContractFactory(mockJson.abi, mockJson.bytecode, deployer).deploy();
  await mock.waitForDeployment();
  const escrow = await new ethers.ContractFactory(escrowJson.abi, escrowJson.bytecode, deployer)
    .deploy(await mock.getAddress());
  await escrow.waitForDeployment();
  // Fund the buyer with 1,000 mock tUSD8.
  await mock.mint(await buyer.getAddress(), 1000n * ONE);
  return { provider, deployer, buyer, merchant, stranger, mock, escrow };
}

async function deadline(provider, hours = 24) {
  const block = await provider.getBlock("latest");
  return BigInt(block.timestamp) + BigInt(hours * 3600);
}

async function increaseTime(provider, seconds) {
  await provider.send("evm_increaseTime", [seconds]);
  await provider.send("evm_mine", []);
}


async function expectRevert(promise) {
  // Assert reverts via eth_call (staticCall): a reverted send attempt goes
  // through gas estimation on ganache, and a failed estimation leaves the
  // signer's next send failing too. staticCall never estimates gas.
  // Ganache + ethers v6 surface custom-error reverts as CALL_EXCEPTION
  // without decoded reason text, so assert on the error type, not the string.
  await assert.rejects(promise, (err) => err.code === "CALL_EXCEPTION" || /revert/i.test(err.message || ""));
}

function orderId(n) {
  return ethers.keccak256(ethers.toUtf8Bytes(`order-${n}`));
}

test("happy path: lock -> delivered -> confirm -> merchant paid in full", async () => {
  const { provider, buyer, merchant, mock, escrow } = await setup();
  const id = orderId(1);
  const amount = 50n * ONE;
  const dl = await deadline(provider, 24);
  await mock.connect(buyer).approve(await escrow.getAddress(), amount);
  await escrow.connect(buyer).createOrder(id, await merchant.getAddress(), "Acme Store", amount, dl);
  assert.equal(await mock.balanceOf(await escrow.getAddress()), amount);
  assert.equal(await mock.balanceOf(await buyer.getAddress()), 950n * ONE);

  await expectRevert(escrow.connect(buyer).markDelivered.staticCall(id));
  await escrow.connect(merchant).markDelivered(id);
  await expectRevert(escrow.connect(merchant).confirmReceipt.staticCall(id));
  await escrow.connect(buyer).confirmReceipt(id);
  assert.equal(await mock.balanceOf(await merchant.getAddress()), amount);
  assert.equal(await mock.balanceOf(await escrow.getAddress()), 0n);
  const o = await escrow.getOrder(id);
  assert.equal(o.status, 3n); // Released
});

test("payee-name check: wrong registered name reverts creation", async () => {
  const { provider, buyer, merchant, mock, escrow } = await setup();
  await escrow.connect(merchant).registerPayee("Acme Store");
  const dl = await deadline(provider, 24);
  await mock.connect(buyer).approve(await escrow.getAddress(), 10n * ONE);
  await expectRevert(escrow.connect(buyer).createOrder.staticCall(orderId(2), await merchant.getAddress(), "Fake Store", 10n * ONE, dl),
  );
  // Correct name goes through.
  await escrow.connect(buyer).createOrder(orderId(2), await merchant.getAddress(), "Acme Store", 10n * ONE, dl);
  assert.equal((await escrow.getOrder(orderId(2))).status, 1n); // Locked
});

test("creation guards: zero amount, past deadline, duplicate id, self-payment", async () => {
  const { provider, buyer, merchant, mock, escrow } = await setup();
  const dl = await deadline(provider, 24);
  const m = await merchant.getAddress();
  const b = await buyer.getAddress();
  await mock.connect(buyer).approve(await escrow.getAddress(), 100n * ONE);
  await expectRevert(escrow.connect(buyer).createOrder.staticCall(orderId(3), m, "", 0n, dl));
  const past = (await provider.getBlock("latest")).timestamp - 10;
  await expectRevert(escrow.connect(buyer).createOrder.staticCall(orderId(3), m, "", 10n * ONE, BigInt(past)));
  await expectRevert(escrow.connect(buyer).createOrder.staticCall(orderId(3), b, "", 10n * ONE, dl));
  await escrow.connect(buyer).createOrder(orderId(3), m, "", 10n * ONE, dl);
  await expectRevert(escrow.connect(buyer).createOrder.staticCall(orderId(3), m, "", 10n * ONE, dl));
});

test("cancel before delivery refunds the buyer in full", async () => {
  const { provider, buyer, merchant, mock, escrow } = await setup();
  const id = orderId(4);
  const dl = await deadline(provider, 24);
  await mock.connect(buyer).approve(await escrow.getAddress(), 20n * ONE);
  await escrow.connect(buyer).createOrder(id, await merchant.getAddress(), "", 20n * ONE, dl);
  await escrow.connect(buyer).cancel(id);
  assert.equal(await mock.balanceOf(await buyer.getAddress()), 1000n * ONE);
  assert.equal((await escrow.getOrder(id)).status, 5n); // Cancelled
});

test("refund after deadline when the merchant never delivers", async () => {
  const { provider, buyer, merchant, mock, escrow } = await setup();
  const id = orderId(5);
  const dl = await deadline(provider, 1);
  await mock.connect(buyer).approve(await escrow.getAddress(), 30n * ONE);
  await escrow.connect(buyer).createOrder(id, await merchant.getAddress(), "", 30n * ONE, dl);
  await expectRevert(escrow.connect(buyer).refund.staticCall(id)); // too early
  await increaseTime(provider, 3600 + 60);
  await escrow.connect(buyer).refund(id);
  assert.equal(await mock.balanceOf(await buyer.getAddress()), 1000n * ONE);
  assert.equal((await escrow.getOrder(id)).status, 4n); // Refunded
});

test("release after deadline when delivered but never confirmed", async () => {
  const { provider, buyer, merchant, mock, escrow } = await setup();
  const id = orderId(6);
  const dl = await deadline(provider, 1);
  await mock.connect(buyer).approve(await escrow.getAddress(), 40n * ONE);
  await escrow.connect(buyer).createOrder(id, await merchant.getAddress(), "", 40n * ONE, dl);
  await escrow.connect(merchant).markDelivered(id);
  await expectRevert(escrow.connect(buyer).releaseAfterDeadline.staticCall(id)); // too early
  await increaseTime(provider, 3600 + 60);
  await escrow.connect(buyer).releaseAfterDeadline(id);
  assert.equal(await mock.balanceOf(await merchant.getAddress()), 40n * ONE);
  assert.equal((await escrow.getOrder(id)).status, 3n); // Released
});

test("terminal states are final: no double release, no confirm on Locked", async () => {
  const { provider, buyer, merchant, mock, escrow } = await setup();
  const id = orderId(7);
  const dl = await deadline(provider, 24);
  await mock.connect(buyer).approve(await escrow.getAddress(), 10n * ONE);
  await escrow.connect(buyer).createOrder(id, await merchant.getAddress(), "", 10n * ONE, dl);
  await expectRevert(escrow.connect(buyer).confirmReceipt.staticCall(id));
  await escrow.connect(merchant).markDelivered(id);
  await escrow.connect(buyer).confirmReceipt(id);
  await expectRevert(escrow.connect(buyer).confirmReceipt.staticCall(id));
  await expectRevert(escrow.connect(buyer).cancel.staticCall(id));
  await expectRevert(escrow.getOrder.staticCall(orderId(999)));
});
