// Deploy AevumEscrow to Aevum Testnet (chain 44005).
// Usage:
//   AEVUM_RPC=https://rpc-test.qday.info DEPLOYER_KEY=<test-only key> \
//   TOKEN=0x456569838f1d43009A91ebA4263147Afd7233483 node scripts/deploy.mjs
//
// SAFETY (read before running):
// - DEPLOYER_KEY must be a FRESH TEST-ONLY wallet. Never use a payout /
//   savings wallet, never paste a real private key, never commit .env.
// - This deploys to testnet only and spends test tQDAY only. No real money.
// - The deployer key is read from the environment only; it is never written
//   to disk by this script (deployment.json holds the address + tx hash only).
import { readFileSync, writeFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { ethers } from "ethers";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const RPC = process.env.AEVUM_RPC ?? "https://rpc-test.qday.info";
const TOKEN = process.env.TOKEN ?? "0x456569838f1d43009A91ebA4263147Afd7233483"; // official tUSD8
const KEY = process.env.DEPLOYER_KEY;
if (!KEY) {
  console.error("DEPLOYER_KEY is not set. Refusing to deploy without an explicit test-only key.");
  process.exit(1);
}

const { abi, bytecode } = JSON.parse(readFileSync(join(root, "abi", "AevumEscrow.json"), "utf8"));
const provider = new ethers.JsonRpcProvider(RPC);
const wallet = new ethers.Wallet(KEY, provider);
const network = await provider.getNetwork();
if (network.chainId !== 44005n) {
  console.error(`Wrong chain: expected 44005 (Aevum Testnet), got ${network.chainId}. Aborting.`);
  process.exit(1);
}
console.log(`Deployer: ${wallet.address} (chain 44005, tUSD8 ${TOKEN})`);
const factory = new ethers.ContractFactory(abi, bytecode, wallet);
const contract = await factory.deploy(TOKEN);
console.log(`Deploy tx: ${contract.deploymentTransaction().hash}`);
await contract.waitForDeployment();
const address = await contract.getAddress();
console.log(`AevumEscrow deployed at: ${address}`);
console.log(`Explorer: https://explorer-test.qday.info/address/${address}`);
writeFileSync(
  join(root, "deployment.json"),
  JSON.stringify(
    { network: "Aevum Testnet", chainId: 44005, token: TOKEN, contract: address,
      deployer: wallet.address, deployTx: contract.deploymentTransaction().hash,
      deployedAt: new Date().toISOString() },
    null, 2,
  ),
);
console.log("wrote deployment.json (address + tx hash only, no keys)");
