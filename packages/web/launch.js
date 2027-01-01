import { example, inspectLaunch, publicReader } from "./openfour.mjs";
const el = (id) => document.getElementById(id);
const form = document.querySelector("form");
const list = document.querySelector("dl");
const rpc = publicReader("https://bsc-dataseed.bnbchain.org");
const phases = [
  "Created",
  "Trading",
  "Migration pending",
  "Migrated",
  "Terminal",
  "Sold out",
];
function field(name, value, address = false) {
  const label = document.createElement("dt");
  label.textContent = name;
  const data = document.createElement("dd");
  if (address) {
    const link = document.createElement("a");
    link.href = "https://bscscan.com/address/" + value;
    link.textContent = value;
    link.target = "_blank";
    link.rel = "noreferrer";
    data.append(link);
  } else data.textContent = String(value);
  list.append(label, data);
}
function clear() {
  el("result").hidden = true;
  list.replaceChildren();
  el("status").textContent = "";
}
el("hash").oninput = clear;
el("example").onclick = () => {
  el("hash").value = example;
  form.requestSubmit();
};
form.onsubmit = async (event) => {
  event.preventDefault();
  clear();
  const hash = el("hash").value.trim();
  for (const control of form.elements) control.disabled = true;
  el("status").textContent = "Checking receipt, registry, Core and vault…";
  try {
    const result = await inspectLaunch(hash, rpc);
    el("stamp").textContent =
      "Launched at block " +
      result.launchBlock +
      " · Checked at block " +
      result.checkedBlock;
    el("limit").textContent =
      "Unavailable for auction. Tacitum escrows only reviewed 6-decimal tLOT on BSC testnet. This mainnet token uses " +
      result.decimals +
      " decimals.";
    field("Token", result.token, true);
    field("Token module", result.tokenModule, true);
    field("Module descriptor", result.tag + " · v" + result.version);
    field("Transfer review", /tax/i.test(result.tag)
      ? "Tax module detected. A transfer may deliver less than the advertised lot."
      : "Transfer behavior unverified. A matching registry entry cannot guarantee delivery.");
    field("Vault phase", phases[result.phase] ?? "Unknown");
    field("Core paused", result.paused ? "Yes" : "No");
    field("Preset", result.preset);
    for (const key of ["creator", "vault", "core", "registry"])
      field(key[0].toUpperCase() + key.slice(1), result[key], true);
    el("receipt").href = "https://bscscan.com/tx/" + hash;
    el("status").textContent = "";
    el("result").hidden = false;
  } catch (err) {
    el("status").textContent =
      err.name === "Error" && !err.code && err.message.length < 100
        ? err.message
        : "Could not confirm this launch. Check the hash or retry later.";
  } finally {
    for (const control of form.elements) control.disabled = false;
  }
};
