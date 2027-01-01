import { Interface, getAddress } from "ethers";
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
import round from "../evidence/round-3.json" with { type: "json" };
const { auction, lot, events, seller } = round;
const winner = events[3].actor;
const abi = new Interface([
  ...JSON.parse(
    readFileSync("packages/contracts/artifacts/src/Tacitum.sol/Tacitum.json"),
  ).abi,
  "event Transfer(address indexed from,address indexed to,uint256 value)",
]);
let id = 0;
async function rpc(method, ...params) {
  const r = await fetch(
    process.env.BSC_RPC || "https://bsc-testnet-rpc.publicnode.com",
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ jsonrpc: "2.0", id: ++id, method, params }),
      signal: AbortSignal.timeout(20000),
    },
  );
  const { result, error } = await r.json();
  assert(result, error?.message || method);
  return result;
}
assert.equal(Number(await rpc("eth_chainId")), 97);
const hashes = [
  "0x17ca0835d8d4b4d661c75d304e6e98393bcafa6ed70395ee220d25347d5dc297",
  "0x6f2a088d22669f925a637715d1f70641d625e7443aa81615864fedbd0846626e",
  "0x804ee956526f110433e756d388c19139343a503a399dca7bf91f342b7a3ae915",
  "0xa2eab161e651e2c21bf54522666069e6c54d61560970248e1f7e64723bbb0818",
  "0x21c1a10f68508267399166a750aa9408e51b44287d5bea8394092daef5520a87",
  "0x8046a5e1677ae45eeb10278d548249f84857faa42b20005a58fc8dc2134b3c70",
];
hashes.push("0x36951a0c96f63d80a5b7eb0d3d88c79f8045cd63421dc7d6556ff3b8a9a1d154");
const actors = [seller, ...events.slice(2).map((e) => e.actor)];
const records = await Promise.all(
  hashes.map(async (tx, k) => {
    const [r, t] = await Promise.all([
      rpc("eth_getTransactionReceipt", tx),
      rpc("eth_getTransactionByHash", tx),
    ]);
    assert.equal(r.transactionHash, tx);
    assert.equal(r.status, "0x1");
    assert.equal(getAddress(r.to), auction);
    const actor = getAddress(r.from);
    const fn = abi.parseTransaction({ data: t.input }).name;
    assert.equal(
      fn,
      k === 0
        ? "finalizeRFQ"
        : k === 1
          ? "resolve"
          : k === 6
            ? "claimLot"
            : "claimCash",
    );
    const logs = r.logs
      .filter((l) => getAddress(l.address) === (k === 6 ? lot : auction))
      .map((l) => abi.parseLog(l));
    if (k === 1) {
      assert(logs.some((l) => l?.name === "PublicDecryptionVerified"));
      assert(logs.some((l) => l?.name === "Resolved" && l.args[0] === winner));
    } else if (k === 6) {
      assert.equal(actor, winner);
      assert(
        logs.some(
          (l) =>
            l?.name === "Transfer" &&
            l.args.from === auction &&
            l.args.to === winner &&
            l.args.value === BigInt(round.escrowUnits),
        ),
      );
    } else if (k >= 2) {
      assert.equal(actor, actors[k - 2]);
      assert(
        logs.some((l) => l?.name === "CashClaimAttempt" && l.args[0] === actor),
      );
    }
    return {
      label: [
        "Outcome computed",
        "Proof accepted",
        "Seller cash claim",
        "Buyer 1 cash claim",
        "Buyer 2 cash claim",
        "Buyer 3 cash claim",
        "Buyer 2 collected lot",
      ][k],
      tx,
      block: Number(r.blockNumber),
      actor,
    };
  }),
);
console.log(
  JSON.stringify(
    { auction, winner, events: records.sort((a, b) => a.block - b.block) },
    null,
    2,
  ),
);
