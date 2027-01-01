import { Interface, getAddress, ZeroHash, keccak256 } from "ethers";
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
const artifact = JSON.parse(
  readFileSync("packages/contracts/artifacts/src/Tacitum.sol/Tacitum.json"),
);
const i = new Interface([
  ...artifact.abi,
  "event Transfer(address indexed from,address indexed to,uint256 amount)",
  "function balanceOf(address) view returns(uint256)",
]);
const auction = getAddress("0xa63ebb8ea50627af06465eae2bfdef01d5059cd8");
const hashes = [
  "0x4f304d3ebf073d54682b03d82700c2c432a9282216ee88dcf8e30b7abaddbdd9",
  "0xdc695e5f1392874d8a5db272eaf262321b39bca3c840e9df3a75de9771d926f5",
  "0xac251314be5c6f26d10047b4dc3bd098e63fa8cca226c0e804987da89e5d7a14",
  "0x0442c18c1e3867192b3928a9b94c536bfd0363b5434e6725069805befbbf1d5d",
  "0xa06f2be9fabfb8781a352e6f49f15e6f332130827ed2fd577503d3285fffa115",
];
let id = 0;
async function rpc(method, ...params) {
  const res = await fetch(
    process.env.BSC_RPC || "https://bsc-testnet-rpc.publicnode.com",
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ jsonrpc: "2.0", id: ++id, method, params }),
      signal: AbortSignal.timeout(30000),
    },
  );
  const data = await res.json();
  assert(data.result, data.error?.message || method);
  return data.result;
}
assert.equal(Number(await rpc("eth_chainId")), 97);
const receipts = await Promise.all(
  hashes.map((h) => rpc("eth_getTransactionReceipt", h)),
);
const block = receipts.at(-1).blockNumber;
async function read(name, args = [], to = auction) {
  const data = await rpc(
    "eth_call",
    { to, data: i.encodeFunctionData(name, args) },
    block,
  );
  return i.decodeFunctionResult(name, data)[0];
}
const [tx, lot, seller, end, timeout, count, size, open] = await Promise.all([
  rpc("eth_getTransactionByHash", hashes[0]),
  ...[
    "lot",
    "seller",
    "end",
    "timeout",
    "bidCount",
    "size",
    "publicBidding",
  ].map((f) => read(f)),
]);
// Round 03 predates the existing-lot constructor.
const creationCodeHash = keccak256(tx.input.slice(0, -512));
assert.equal(creationCodeHash, "0x0473c44cb0d8630732a3393edcdd90151b59e3f194580981b7056593dcdc5441");
assert.equal(getAddress(receipts[0].contractAddress), auction);
assert.equal(count, 3n);
assert(open);
assert.equal(size, 10000000n);
const events = receipts.map((r, index) => {
  assert.equal(r.status, "0x1");
  assert.equal(r.transactionHash, hashes[index]);
  if (index) assert.equal(getAddress(r.to), auction);
  if (index === 1) {
    assert.equal(getAddress(r.from), seller);
    assert(
      r.logs.some((l) => {
        if (getAddress(l.address) !== lot) return false;
        const t = i.parseLog(l);
        return (
          t?.name === "Transfer" &&
          t.args.from === seller &&
          t.args.to === auction &&
          t.args.amount === size
        );
      }),
    );
  }
  if (index >= 2)
    assert(
      r.logs.some(
        (l) =>
          getAddress(l.address) === auction &&
          i.parseLog(l)?.name === "Bid" &&
          i.parseLog(l).args.buyer === getAddress(r.from),
      ),
    );
  return {
    label: [
      "Auction deployed",
      "Lot escrowed",
      "First bid",
      "Second bid",
      "Third bid",
    ][index],
    tx: hashes[index],
    block: Number(r.blockNumber),
    actor: getAddress(r.from),
  };
});
assert.equal(new Set(events.slice(2).map((r) => r.actor)).size, 3);
await Promise.all(
  events.slice(2).map(async ({ actor }, j) => {
    assert.equal(await read("buyers", [j]), actor);
    assert.notEqual(await read("deposit", [actor]), ZeroHash);
  }),
);
assert.equal(await read("balanceOf", [auction], lot), size);
console.log(
  JSON.stringify(
    {
      chainId: 97,
      auction,
      lot,
      seller,
      creationCodeHash,
      end: Number(end),
      timeout: Number(timeout),
      snapshotBlock: Number(block),
      escrowUnits: Number(size),
      events,
    },
    null,
    2,
  ),
);
