import current from "../../evidence/round-6.json";
import cfg from "../../deployments/97.json";
import evidence from "../../evidence/round-3.json";
import resale from "../../evidence/round-4.json";
import { liveState } from "./live.js";
import { getAddress, ZeroAddress } from "ethers";
import { nextAction } from "./stage.mjs";
const $ = (id) => document.getElementById(id);
const records = [current, { ...resale, tx: resale.events[0].tx }, ...[...cfg.auctions].reverse()];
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
  status = "Checking…",
  buyers = null,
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
    const latest = r.auction === current.auction;
    const original = r.auction === evidence.auction;
    if (mode !== "all" && mode !== (r.access === "Open" ? "open" : "invite"))
      continue;
    const seller = r.seller === account,
      bidder =
        latest ? current.events.slice(3,6).some(e => e.actor === account) : original && evidence.events.slice(2).some((e) => e.actor === account);
    if (portfolio && !seller && !bidder) continue;
    const item = document.createElement("article");
    const role = seller ? "Seller" : bidder ? "Bidder" : r.access;
    const round = cell("Round 0" + r.round + (r.round === 4 ? " · 4 tLOT" : " · 10 tLOT"), role);
    round.append(
      document.createElement("br"),
      link(
        scan + "address/" + r.auction,
        r.auction.slice(0, 7) + "…" + r.auction.slice(-5),
      ),
    );
    round.lastChild.className = "mono";
    const state = cell(
      latest ? status : original ? "Lot collected" : "Lot returned",
      latest ? "3 bids · lot returned" : original ? "3 submissions · closed" : "0 submissions · closed",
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
        r.round >= 3 ? "/watch.html?round=" + r.round : scan + "tx/" + sales[r.round - 1],
        r.round >= 3 ? "Receipts" : "Return tx",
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
let high = current.snapshotBlock;
async function refresh() {
  if ($("refresh").disabled) return;
  $("refresh").disabled = true;
  try {
    const s = await liveState(current, high);
    buyers = s.buyers;
    high = s.height;
    owner = s.owner;
    const [label, , message] = nextAction(
      s.phase,
      s.now,
      current.end,
      current.timeout,
      buyers.length,
    );
    status = label.split(" ·")[0].toLowerCase();
    status = status[0].toUpperCase() + status.slice(1);
    if (s.phase === 3) status = "No sale · lot returned";
    $("phase").textContent = status;
    $("action").textContent = s.phase === 3 ? "All three claim transactions succeeded. Each buyer can check their remaining credit privately in the auction desk." : message;
    $("stamp").textContent =
      "Block " +
      high +
      " · " +
      new Date(s.now * 1000).toLocaleTimeString("en-GB", {
        timeZone: "Africa/Lagos",
      }) +
      " WAT";
  } catch {
    buyers = null;
    owner = ZeroAddress;
    status = "Snapshot";
    $("phase").textContent = "Lot returned to seller";
    $("action").textContent =
      "Live read unavailable. Check the auction desk before acting.";
    $("stamp").textContent = "Historical block " + current.snapshotBlock;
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
