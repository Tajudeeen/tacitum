// ABI subset from four-meme-community/openfour-docs, integration guide §§2,3,10.
import { Interface, getAddress, ZeroAddress } from "ethers";
export const registry = "0x912CEf0C3aE9Ab6eB3Ec87cab69371cFb317Ab94";
export const example =
  "0x1f6c82ee24225ada303f55e4d45f40a154a20d4db668a26d78fe583d442f0b97";
const links = ["vault", "curveModule", "tradeModule", "migrateModule", "tokenModule", "customData"];
export const abi = new Interface([
  "function openFourCore() view returns(address)",
  "event TokenCreated(uint256 requestId,uint256 indexed presetId,address indexed creator,address indexed token,string name,string symbol,uint256 maxSupply,uint256 saleAmount,uint256 raiseAmount,uint256 initialPrice,address quoteAsset,address vault,address curveModule,address tradeModule,address migrateModule,address customData,address tokenModule,string tokenMetaUri,uint256 flags,bytes encodedTags)",
  "function tokens(address) view returns(uint32 version,address creator,uint256 presetId,address token,string name,string symbol,uint256 maxSupply,uint256 saleAmount,uint256 raiseAmount,address quoteAsset,address vault,address curveModule,address tradeModule,address migrateModule,address tokenModule,address customData,uint256 createBlock,bool exists,bool paused,bool antiSniperEnabled)",
  ...links.map(name => "function " + name + "() view returns(address)"),
  "function descriptor() view returns(bytes8 tagId,string tag,string version)",
  "function phase() view returns(uint8)",
  "function decimals() view returns(uint8)",
]);
function requireMatch(ok, message) {
  if (!ok) throw Error(message);
}
export function publicReader(url) {
  let id = 0;
  return async (method, ...params) => {
    const idForRequest = ++id;
    const response = await fetch(url, {
      method: "POST",
      credentials: "omit",
      referrerPolicy: "no-referrer",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        jsonrpc: "2.0",
        id: idForRequest,
        method,
        params,
      }),
      signal: AbortSignal.timeout(12000),
    });
    const data = await response.json();
    requireMatch(
      response.ok && !data.error && data.id === idForRequest,
      "RPC unavailable. Retry shortly.",
    );
    return data.result;
  };
}
export async function inspectLaunch(hash, rpc) {
  requireMatch(
    /^0x[0-9a-f]{64}$/i.test(hash),
    "Enter a full BSC mainnet launch transaction hash.",
  );
  const [chain, block, receipt] = await Promise.all([
    rpc("eth_chainId"),
    rpc("eth_getBlockByNumber", "latest", false),
    rpc("eth_getTransactionReceipt", hash),
  ]);
  requireMatch(Number(chain) === 56, "Wrong network. Expected BSC mainnet.");
  requireMatch(
    block &&
      Number.isSafeInteger(Number(block.number)) &&
      Math.abs(Number(block.timestamp) - Date.now() / 1000) < 180,
    "Stale network response.",
  );
  requireMatch(
    receipt?.status === "0x1" &&
      receipt.transactionHash.toLowerCase() === hash.toLowerCase() &&
      Number(receipt.blockNumber) <= Number(block.number),
    "No successful BSC mainnet receipt found.",
  );
  const read = async (to, fn, ...args) =>
    abi.decodeFunctionResult(
      fn,
      await rpc(
        "eth_call",
        { to, data: abi.encodeFunctionData(fn, args) },
        block.number,
      ),
    )[0];
  const core = await read(registry, "openFourCore");
  const logs = receipt.logs.filter(
    (l) =>
      !l.removed &&
      getAddress(l.address) === core &&
      l.topics[0] === abi.getEvent("TokenCreated").topicHash,
  );
  requireMatch(
    core !== ZeroAddress && logs.length === 1,
    "Expected one launch event from the current OpenFour Core.",
  );
  const e = abi.parseLog(logs[0]).args;
  const config = abi.decodeFunctionResult(
    "tokens",
    await rpc(
      "eth_call",
      { to: core, data: abi.encodeFunctionData("tokens", [e.token]) },
      block.number,
    ),
  );
  requireMatch(
    config.exists &&
      config.createBlock === BigInt(receipt.blockNumber) &&
      [
        "creator",
        "token",
        ...links,
        "presetId",
        "maxSupply",
        "quoteAsset",
      ].every((k) => config[k] === e[k]),
    "The launch receipt and current Core record disagree.",
  );
  const [phase, decimals, descriptor, ...addresses] = await Promise.all([
    read(e.vault, "phase"),
    read(e.token, "decimals"),
    rpc("eth_call", {to:e.tokenModule,data:abi.encodeFunctionData("descriptor")},block.number),
    ...links.map(name => read(e.token,name)),
  ]);
  requireMatch(links.every((key,i)=>addresses[i]===config[key]), "Token module links disagree with Core.");
  const {tag,version}=abi.decodeFunctionResult("descriptor",descriptor);
  return {
    hash,
    registry,
    core,
    token: e.token,
    creator: e.creator,
    vault: e.vault,
    tokenModule:e.tokenModule,
    tag, version,
    preset: String(e.presetId),
    decimals: Number(decimals),
    paused: config.paused,
    phase: Number(phase),
    launchBlock: Number(receipt.blockNumber),
    checkedBlock: Number(block.number),
  };
}
