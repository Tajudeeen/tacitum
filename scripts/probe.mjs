import { readFileSync } from "node:fs";
import {
  ContractFactory,
  getCreateAddress,
  Wallet,
  ZeroAddress,
  ZeroHash,
  Interface,
} from "ethers";
import { ZamaSDK } from "@zama-fhe/sdk";
import { node, bscTestnet } from "@zama-fhe/sdk/node";
import { createConfig } from "@zama-fhe/sdk/ethers";
import cfg from "../deployments/97.json" with { type: "json" };
import assert from "node:assert/strict";

const url =
  process.env.BSC_RPC || "https://data-seed-prebsc-1-s1.bnbchain.org:8545/";
let id = 0;
async function rpc(method, params = []) {
  assert(
    [
      "eth_chainId",
      "eth_call",
      "eth_getCode",
      "eth_getBlockByNumber",
      "eth_blockNumber",
      "eth_getTransactionCount",
    ].includes(method),
  );
  const r = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ id: ++id, jsonrpc: "2.0", method, params }),
    signal: AbortSignal.timeout(30000),
  });
  if (!r.ok) throw Error("RPC " + r.status);
  const { error, result } = await r.json();
  if (error) throw Error(error.message);
  return result;
}
const from = Wallet.createRandom().address;
const contractAddress = getCreateAddress({ from, nonce: 0 });
const block = await rpc("eth_getBlockByNumber", ["latest", false]);
assert.equal(Number(await rpc("eth_chainId")), cfg.chainId);
assert.equal(cfg.chainId, bscTestnet.id);
for (const field of [
  "gatewayChainId",
  "aclContractAddress",
  "kmsContractAddress",
  "inputVerifierContractAddress",
  "relayerUrl",
])
  assert.equal(cfg[field], bscTestnet[field]);
console.log(
  new Date().toISOString(),
  "chain 97 block",
  Number(block.number),
  "read-only",
);
await Promise.all(
  [
    "executor",
    "aclContractAddress",
    "kmsContractAddress",
    "inputVerifierContractAddress",
    "mock",
    "wrapper",
  ].map(async (k) => {
    assert.match(
      await rpc("eth_getCode", [cfg[k], block.number]),
      /^0x[0-9a-f]{2,}$/i,
    );
  }),
);
console.log("Six configured addresses have code");
const token = new Interface([
  "function symbol() view returns(string)",
  "function decimals() view returns(uint8)",
]);
await Promise.all(
  [
    [cfg.mock, "USDCMock"],
    [cfg.wrapper, "cUSDCMock"],
  ].map(async ([to, name]) => {
    for (const [f, v] of [
      ["symbol", name],
      ["decimals", 6n],
    ]) {
      const value = await rpc("eth_call", [
        { to, data: token.encodeFunctionData(f) },
        block.number,
      ]);
      assert.equal(token.decodeFunctionResult(f, value)[0], v);
    }
  }),
);
async function simulate(name, args, tag = block.number) {
  const { abi, bytecode } = JSON.parse(
    readFileSync(
      "packages/contracts/artifacts/src/" + name + ".sol/" + name + ".json",
    ),
  );
  const { data } = await new ContractFactory(
    abi,
    bytecode,
  ).getDeployTransaction(...args);
  const out = await rpc("eth_call", [{ from, data }, tag]);
  assert.match(out, /^0x[0-9a-f]{2,}$/i);
  console.log(
    name,
    "constructor accepted, runtime bytes",
    (out.length - 2) / 2,
  );
}
await simulate("Tacitum", [
  ZeroAddress,
  cfg.wrapper,
  10000000,
  Number(block.timestamp) + 7200,
  true,
  Array(3).fill(ZeroAddress),
]);
await simulate("Tacitum", [
  ZeroAddress,
  cfg.wrapper,
  10000000,
  Number(block.timestamp) + 7200,
  false,
  [1, 2, 3].map(() => Wallet.createRandom().address),
]);
await simulate("Probe", [ZeroHash, "0x"]);
console.log(
  "Simulated mint, wrap, transfer, ACL, comparison and public release request",
);
if (process.argv.includes("--input")) {
  const sdk = new ZamaSDK(
    createConfig({
      ethereum: {
        on() {},
        removeListener() {},
        request: async ({ method, params }) =>
          method === "eth_accounts" ? [from] : rpc(method, params),
      },
      chains: [{ ...bscTestnet, network: url }],
      relayers: { 97: node() },
    }),
  );
  try {
    const { encryptedValues, inputProof } = await sdk.encrypt({
      userAddress: from,
      contractAddress,
      values: [{ type: "euint64", value: 3000000n }],
    });
    assert(inputProof.length > 2);
    await simulate("Probe", [encryptedValues[0], inputProof], "latest");
    console.log(
      "Real synthetic input proof accepted by eth_call. No persistent state.",
    );
  } finally {
    sdk.terminate();
  }
}
