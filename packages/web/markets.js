import cfg from "../../deployments/97.json";
import evidence from "../../evidence/round-3.json";
import { Interface, getAddress, ZeroAddress } from "ethers";
import { nextAction } from "./stage.mjs";
const $ = (id) => document.getElementById(id);
const records = [...cfg.auctions].reverse();
const sales = [
  "0xc980128b008f81f505fc68909716756b0290d2febd0d2040ac13e4814204c8e9",
  "0x53c41cd382bf870ac3e7fad4d9e8c10bffb46054b746e66c8a94aa214fe4955e",
];
const scan = "https://testnet.bscscan.com/";
const desk = (r) => "/?tx=" + r.tx;
$("round").href = desk(records[0]);
for (let i = 0; i < 27; i++) {
  const line = document.createElementNS("http://www.w3.org/2000/svg", "path");
  line.setAttribute(
    "d",
    `M0 ${125 + i * 4} Q130 ${-80 + i * 9} 235 ${112 + i * 3} T480 ${-10 + i * 6}`,
  );
  line.setAttribute("stroke", "#81ef89");
  line.setAttribute("stroke-width", ".85");
  line.setAttribute("fill", "none");
  $("art").append(line);
}
const params = new URLSearchParams(location.search);
let portfolio = params.get("view") === "portfolio",
  account = "",
  status = "3 submissions",
  owner = ZeroAddress;
if (["invite", "open"].includes(params.get("access")))
  $("filter").value = params.get("access");
function link(href, text) {
  const a = document.createElement("a");
  a.href = href;
  a.textContent = text;
  return a;
}
function cell(title, detail) {
  const div = document.createElement("div"),
    strong = document.createElement("strong"),
    small = document.createElement("small");
  strong.textContent = title;
  small.textContent = detail;
  div.append(strong, small);
  return div;
}
function render() {
  $("all").setAttribute("aria-pressed", String(!portfolio));
  $("mine").setAttribute("aria-pressed", String(portfolio));
  $("lookup").hidden = !portfolio;
  const mode = $("filter").value;
  const url = new URL(location.href);
  url.search = "";
  if (portfolio) url.searchParams.set("view", "portfolio");
  if (mode !== "all") url.searchParams.set("access", mode);
  history.replaceState(null, "", url);
  const root = $("results");
  root.replaceChildren();
  if (portfolio && !account) return;
  for (const r of records) {
    const latest = r.auction === evidence.auction;
    if (mode !== "all" && mode !== (r.access === "Open" ? "open" : "invite"))
      continue;
    const seller = r.seller === account,
      bidder =
        latest && evidence.events.slice(2).some((e) => e.actor === account);
    if (portfolio && !seller && !bidder) continue;
    const item = document.createElement("article");
    const role = seller ? "Seller" : bidder ? "Bidder" : r.access;
    const round = cell("Round 0" + r.round + " · 10 tLOT", role);
    round.append(
      document.createElement("br"),
      link(
        scan + "address/" + r.auction,
        r.auction.slice(0, 7) + "…" + r.auction.slice(-5),
      ),
    );
    round.lastChild.className = "mono";
    const state = cell(
      latest ? status : "Lot returned",
      latest ? "3 submissions · sealed" : "0 submissions · closed",
    );
    if (latest && owner === account && portfolio)
      state.append("Lot available to collect");
    const date = cell(
      new Date(r.end * 1000).toLocaleString("en-GB", {
        timeZone: "Africa/Lagos",
        day: "numeric",
        month: "short",
        hour: "2-digit",
        minute: "2-digit",
        hour12: false,
      }),
      "Deadline · WAT",
    );
    const buttons = document.createElement("div");
    buttons.className = "actions";
    buttons.append(
      link(
        latest ? "/watch.html" : scan + "tx/" + sales[r.round - 1],
        latest ? "Receipts" : "Return tx",
      ),
      link(desk(r), "Open"),
    );
    item.append(round, state, date, buttons);
    root.append(item);
  }
  if (!root.childElementCount)
    root.textContent = "No matching positions in these pilot rounds.";
}
function clear() {
  account = "";
  $("address").value = "";
  $("identity").textContent = "";
  render();
}
$("clear").onclick = clear;
$("mine").onclick = () => {
  portfolio = true;
  render();
  $("address").focus();
};
$("all").onclick = () => {
  portfolio = false;
  clear();
};
$("filter").onchange = render;
$("address").oninput = () => {
  account = "";
  $("identity").textContent = "";
  render();
};
$("lookup").onsubmit = (e) => {
  e.preventDefault();
  try {
    account = getAddress($("address").value.trim());
    $("identity").textContent = account;
  } catch {
    account = "";
    $("identity").textContent = "Check the full wallet address.";
  }
  render();
};
const abi = new Interface([
  "function phase() view returns(uint8)",
  "function lotOwner() view returns(address)",
  "function bidCount() view returns(uint256)",
]);
let seq = 0,
  high = evidence.snapshotBlock;
async function state(url) {
  async function rpc(method, params = []) {
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: ++seq, jsonrpc: "2.0", method, params }),
      credentials: "omit",
      referrerPolicy: "no-referrer",
      signal: AbortSignal.timeout(12000),
    });
    const { result } = await res.json();
    if (!result) throw Error();
    return result;
  }
  const [id, block] = await Promise.all([
    rpc("eth_chainId"),
    rpc("eth_getBlockByNumber", ["latest", false]),
  ]);
  const now = Number(block.timestamp),
    height = Number(block.number);
  if (
    Number(id) !== 97 ||
    !Number.isSafeInteger(height) ||
    height < high ||
    !Number.isSafeInteger(now) ||
    Math.abs(Date.now() / 1000 - now) > 150
  )
    throw Error();
  const [phase, holder, count] = await Promise.all(
    ["phase", "lotOwner", "bidCount"].map(
      async (f) =>
        abi.decodeFunctionResult(
          f,
          await rpc("eth_call", [
            { to: evidence.auction, data: abi.encodeFunctionData(f) },
            block.number,
          ]),
        )[0],
    ),
  );
  if (count !== 3n || phase < 1n || phase > 3n) throw Error();
  return { phase: Number(phase), holder, height, now };
}
async function refresh() {
  if ($("refresh").disabled) return;
  $("refresh").disabled = true;
  try {
    const s = await Promise.any(
      [
        "https://bsc-testnet-rpc.publicnode.com",
        "https://bsc-testnet.drpc.org",
      ].map(state),
    );
    high = s.height;
    owner = s.holder;
    const [label, , message] = nextAction(
      s.phase,
      s.now,
      evidence.end,
      evidence.timeout,
    );
    status = label.split(" ·")[0].toLowerCase();
    status = status[0].toUpperCase() + status.slice(1);
    $("phase").textContent = status;
    $("action").textContent = message;
    $("stamp").textContent =
      "Block " +
      high +
      " · " +
      new Date(s.now * 1000).toLocaleTimeString("en-GB", {
        timeZone: "Africa/Lagos",
      }) +
      " WAT";
  } catch {
    owner = ZeroAddress;
    status = "Snapshot";
    $("phase").textContent = "Three submissions recorded";
    $("action").textContent =
      "Live read unavailable. Check the auction desk before acting.";
    $("stamp").textContent = "Historical block " + evidence.snapshotBlock;
  } finally {
    $("refresh").disabled = false;
    render();
  }
}
$("refresh").onclick = refresh;
render();
refresh();
setInterval(() => {
  if (!document.hidden) refresh();
}, 45000);
