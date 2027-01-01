import current from "../../evidence/round-6.json";
import settlement from "../../evidence/round-3-claims.json";
import resale from "../../evidence/round-4.json";
import original from "../../evidence/round-3.json";
import { liveState } from "./live.js";
import { formatUnits, ZeroAddress } from "ethers";
import { nextAction } from "./stage.mjs";
const $ = (id) => document.getElementById(id);
const scan = "https://testnet.bscscan.com/";
const short = (x) => x.slice(0, 6) + "…" + x.slice(-5);
const wat = (s) =>
  new Date(s * 1000).toLocaleTimeString("en-GB", {
    timeZone: "Africa/Lagos",
    hour12: false,
  }) + " WAT";
const isResale = new URLSearchParams(location.search).get("round") === "4";
const isCurrent = new URLSearchParams(location.search).get("round") === "6";
const snapshot = isCurrent ? current : isResale ? resale : original;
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
$("title").textContent = "Round 03 · 10 tLOT";
$("summary").textContent = "Buyer 2 collected the lot. All four cash claim transactions succeeded. Check private balances in each wallet.";
if (isResale) {
  document.title = "Round 04 · Tacitum";
  $("title").textContent = "Round 04 · 4 tLOT";
  $("intro").textContent = "The Round 03 winner is reselling part of the same lot. At opening, the seller kept 6 tLOT and placed 4 in escrow.";
  $("lot").textContent = "4 tLOT at opening";
  $("summary").replaceChildren("Follow the original ", link("token/" + lot, "token contract"),
    " from collection to resale. The receipts below cover the opening. Live submissions do not prove funding.");
  $("other").href = "./watch.html";
  $("other").textContent = "Round 03 receipts";
  $("audit").href = $("audit").href.replace("audit-round", "audit-resale");
  $("data").href = $("data").href.replace("round-3", "round-4");
}
if (isCurrent) {
  document.title = "Round 06 · Tacitum";
  $("title").textContent = "Round 06 · 10 tLOT";
  $("intro").textContent = "No sale. The seller recovered all 10 tLOT and all three buyers submitted cash claims.";
  $("lot").textContent = "10 tLOT returned to seller";
  $("summary").textContent = "The proof was accepted and each cash claim transaction succeeded. Refund amounts and remaining credits are private.";
  $("other").href = "./watch.html?round=4";
  $("other").textContent = "Round 04 receipts";
  $("audit").href = $("audit").href.replace("audit-round", "audit-six");
  $("data").href = $("data").href.replace("round-3", "round-6");
}
const timeline = isCurrent ? events : isResale
  ? [{...settlement.events.at(-1), label: "Collected 10 tLOT in Round 03"}, ...events]
  : [...events, ...settlement.events];
for (const event of timeline) {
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
let target = null, asOf = 0, observed = 0, highest = snapshotBlock;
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
    const s = await liveState(snapshot, highest);
    const [label, until, message] = nextAction(s.phase, s.now, end, timeout, s.buyers.length);
    $("bids").replaceChildren(s.buyers.length + " of 3 bids submitted");
    for (const buyer of s.buyers)
      $("bids").append(" · ", link("address/" + buyer, short(buyer)));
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
          ? (s.owner === snapshot.seller ? "The seller" : "The winning buyer") + " can select Collect lot. Cash withdrawals are separate."
          : "The lot has been collected. Check your own private balance and remaining cash credit in the auction desk.";
    if (isCurrent && s.phase === 3 && s.owner === snapshot.seller)
      $("action").textContent = "No sale. The seller can collect 10 tLOT. Each bidder should compare their deposit with their credit, withdraw and confirm the remaining credit is zero.";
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
    $("bids").replaceChildren();
    $("clock").textContent = isCurrent ? "Closed" : isResale ? "Offline" : "3 of 3";
    $("action").textContent =
      "Use Refresh to retry, or open the auction and check the current state with your wallet.";
    $("lot").textContent = isCurrent ? "10 tLOT returned to seller" : isResale ? "4 tLOT at opening" : "10 tLOT held at the third bid";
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
