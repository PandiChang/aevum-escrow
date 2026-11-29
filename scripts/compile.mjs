// Compile AevumEscrow.sol + MockUSD8.sol with solc (EVM: Shanghai).
// Usage: npm run compile
// Outputs: abi/AevumEscrow.json and abi/MockUSD8.json ({ abi, bytecode }).
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import solc from "solc";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const sources = {
  "AevumEscrow.sol": readFileSync(join(root, "contracts", "AevumEscrow.sol"), "utf8"),
  "MockUSD8.sol": readFileSync(join(root, "contracts", "MockUSD8.sol"), "utf8"),
};

const input = {
  language: "Solidity",
  sources: Object.fromEntries(
    Object.entries(sources).map(([name, content]) => [name, { content }]),
  ),
  settings: {
    evmVersion: "shanghai", // Aevum is Shanghai; no Cancun opcodes.
    optimizer: { enabled: true, runs: 200 },
    outputSelection: { "*": { "*": ["abi", "evm.bytecode.object"] } },
  },
};

const output = JSON.parse(solc.compile(JSON.stringify(input)));
const errors = (output.errors ?? []).filter((e) => e.severity === "error");
for (const e of output.errors ?? []) {
  console.log(`[${e.severity}] ${e.formattedMessage.trim()}`);
}
if (errors.length > 0) {
  console.error(`COMPILATION FAILED: ${errors.length} error(s)`);
  process.exit(1);
}

mkdirSync(join(root, "abi"), { recursive: true });
for (const [file, contracts] of Object.entries(output.contracts)) {
  for (const [name, c] of Object.entries(contracts)) {
    const out = join(root, "abi", `${name}.json`);
    writeFileSync(out, JSON.stringify({ abi: c.abi, bytecode: "0x" + c.evm.bytecode.object }, null, 2));
    console.log(`wrote ${out} (abi entries: ${c.abi.length}, bytecode bytes: ${c.evm.bytecode.object.length / 2})`);
  }
}
console.log("COMPILATION OK");
