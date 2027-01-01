import { Interface } from "ethers";
const abi = new Interface([
  "function buyers(uint256) view returns(address)",
  "function phase() view returns(uint8)",
  "function lotOwner() view returns(address)",
  "function balanceOf(address) view returns(uint256)",
  "function bidCount() view returns(uint256)",
]);
let seq = 0;
export function liveState(snapshot, highest) {
  return Promise.any([
    "https://bsc-testnet-rpc.publicnode.com",
    "https://bsc-testnet.drpc.org",
  ].map(url => fetchState(url, snapshot, highest)));
}
async function fetchState(url, { auction, lot, round }, highest) {
  const rpc = async (method, params = []) => {
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: ++seq, jsonrpc: "2.0", method, params }),
      credentials: "omit",
      referrerPolicy: "no-referrer",
      signal: AbortSignal.timeout(10000),
    });
    if (!res.ok) throw Error("Unavailable");
    const { result } = await res.json();
    if (!result) throw Error("Unavailable");
    return result;
  };
  const [chain, b] = await Promise.all([
    rpc("eth_chainId"),
    rpc("eth_getBlockByNumber", ["latest", false]),
  ]);
  const height = Number(b.number),
    now = Number(b.timestamp);
  if (
    Number(chain) !== 97 ||
    !Number.isSafeInteger(height) ||
    height < highest ||
    !Number.isSafeInteger(now) ||
    Math.abs(Date.now() / 1000 - now) > 150
  )
    throw Error("Stale");
  const read = async (name, args = [], to = auction) =>
    abi.decodeFunctionResult(
      name,
      await rpc("eth_call", [
        { to, data: abi.encodeFunctionData(name, args) },
        b.number,
      ]),
    )[0];
  const [phase, count, owner, amount] = await Promise.all([
    read("phase"),
    read("bidCount"),
    read("lotOwner"),
    read("balanceOf", [auction], lot),
  ]);
  if (count > 3n || (round !== 4 && count !== 3n) || phase < 1n || phase > 3n) throw Error("Unexpected state");
  const buyers = await Promise.all(
    Array.from({ length: Number(count) }, (_, index) => read("buyers", [index])),
  );
  return { phase: Number(phase), owner, amount, height, now, buyers };
}
