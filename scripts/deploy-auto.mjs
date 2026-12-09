// One-command deploy for the pipeline's testnet auto wallet.
// Reads the key from the restricted local file (never printed, never
// written anywhere), verifies it derives the expected auto-wallet
// address, checks the tQDAY balance on Aevum Testnet (chain 44005),
// and only then hands over to scripts/deploy.mjs with DEPLOYER_KEY
// passed in-memory via the child process environment.
// Usage: node scripts/deploy-auto.mjs
import { readFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { ethers } from "ethers";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const KEY_FILE = "/home/hatch/.local/testnet-wallet/evm_testnet.key";
const EXPECTED = "0x106b1282E5C5af52fa695850E482f80579974fC0";
const RPC = "https://rpc-test.qday.info";

const key = readFileSync(KEY_FILE, "utf8").trim();
const wallet = new ethers.Wallet(key);
if (wallet.address.toLowerCase() !== EXPECTED.toLowerCase()) {
  console.error(`Key file derives ${wallet.address}, expected ${EXPECTED}. Aborting.`);
  process.exit(1);
}
console.log(`Key OK: derives auto wallet ${wallet.address}`);

const provider = new ethers.JsonRpcProvider(RPC);
const bal = await provider.getBalance(EXPECTED);
console.log(`tQDAY balance on Aevum Testnet: ${ethers.formatEther(bal)}`);
if (bal === 0n) {
  console.error("Not funded yet: 0 tQDAY. Claim first (Discord /faucet), then re-run.");
  process.exit(2);
}

const res = spawnSync("node", [join(root, "scripts", "deploy.mjs")], {
  stdio: "inherit",
  env: { ...process.env, DEPLOYER_KEY: key, AEVUM_RPC: RPC },
});
process.exit(res.status ?? 1);
