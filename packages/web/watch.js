import settlement from "../../evidence/round-3-claims.json";
import snapshot from "../../evidence/round-3.json";
import { Interface, formatUnits, ZeroAddress } from "ethers";
import { nextAction } from "./stage.mjs";
const $ = (id) => document.getElementById(id);
const scan = "https://testnet.bscscan.com/";
const short = (x) => x.slice(0, 6) + "…" + x.slice(-5);
const wat = (s) =>
  new Date(s * 1000).toLocaleTimeString("en-GB", {
    timeZone: "Africa/Lagos",
    hour12: false,
  }) + " WAT";
const { auction, lot, events, end, timeout, snapshotBlock } = snapshot;
$("desk").href = "/?tx=" + events[0].tx;
$("contract").href = scan + "address/" + auction;
$("dates").textContent =
  "Close " + wat(end) + "\nRefund window starts at " + wat(timeout);
function link(path, title, cls = "") {
  const a = document.createElement("a");
  a.href = scan + path;
  a.textContent = title;
  a.className = cls;
  a.target = "_blank";
  a.rel = "noopener noreferrer";
  return a;
}
for (const event of [...events, ...settlement.events]) {
  const row = document.createElement("div");
  row.className = "row";
  const name = document.createElement("strong");
  name.textContent = event.label;
  row.append(
    name,
    link("address/" + event.actor, short(event.actor), "mono"),
    link("block/" + event.block, "#" + event.block, "mono"),
    link("tx/" + event.tx, "Receipt"),
  );
  $("timeline").append(row);
}
const abi = new Interface([
  "function phase() view returns(uint8)",
  "function lotOwner() view returns(address)",
  "function balanceOf(address) view returns(uint256)",
  "function bidCount() view returns(uint256)",
]);
let seq = 0,
  target = null,
  asOf = 0,
  observed = 0,
  highest = snapshotBlock;
async function fetchState(url) {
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
  if (count !== 3n || phase < 1n || phase > 3n) throw Error("Unexpected state");
  return { phase: Number(phase), owner, amount, height, now };
}
function tick() {
  if (!target) return;
  const left = Math.max(
    0,
    target - asOf - Math.floor((performance.now() - observed) / 1000),
  );
  $("clock").textContent = [
    Math.floor(left / 3600),
    Math.floor(left / 60) % 60,
    left % 60,
  ]
    .map((x) => String(x).padStart(2, "0"))
    .join(":");
  if (!left) {
    target = null;
    update();
  }
}
async function update() {
  if ($("refresh").disabled) return;
  $("refresh").disabled = true;
  try {
    const s = await Promise.any(
      [
        "https://bsc-testnet-rpc.publicnode.com",
        "https://bsc-testnet.drpc.org",
      ].map(fetchState),
    );
    const [label, until, message] = nextAction(s.phase, s.now, end, timeout);
    highest = s.height;
    asOf = s.now;
    observed = performance.now();
    target = until;
    $("status").textContent = "Block " + highest + " · Checked " + wat(asOf);
    $("status").className = "";
    $("stage").textContent = label;
    $("action").textContent =
      s.phase !== 3
        ? message
        : s.owner !== ZeroAddress
          ? "Buyer 2 still needs to select Collect lot. Cash withdrawals and lot collection are separate transactions."
          : "The lot has been collected. Check your own private balance and remaining cash credit in the auction desk.";
    $("clock").textContent = target
      ? "—"
      : s.phase === 3
        ? "Closed"
        : "Expired";
    $("lot").textContent = formatUnits(s.amount, 6) + " tLOT in escrow";
    if (s.owner !== ZeroAddress)
      $("lot").append(
        " · Assigned to ",
        link("address/" + s.owner, short(s.owner)),
      );
    tick();
  } catch {
    target = null;
    $("status").textContent =
      "Live read unavailable · Historical receipts only";
    $("status").className = "warn";
    $("stage").textContent = "SNAPSHOT / BLOCK " + snapshotBlock;
    $("clock").textContent = "3 of 3";
    $("action").textContent =
      "Use Refresh to retry, or open the auction and check the current state with your wallet.";
    $("lot").textContent = "10 tLOT held at the third bid";
  } finally {
    $("refresh").disabled = false;
  }
}
$("refresh").onclick = update;
document.addEventListener("visibilitychange", () => {
  if (!document.hidden) update();
});
setInterval(tick, 1000);
setInterval(() => {
  if (!document.hidden) update();
}, 45000);
update();
