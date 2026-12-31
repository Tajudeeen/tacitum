import { getAddress, verifyMessage, ZeroAddress } from "ethers";

const fields = ["a", "b", "c"].map((id) => document.getElementById(id));
const key = "tacitum.testnet.buyers.v1";
const ttl = 60 * 60 * 1000;
let checks = {};
const status = document.getElementById("checks");
const address = (field) => getAddress(field.value.trim());

function draw() {
  const rows = fields.map((field, i) => {
    if (!field.value.trim()) return "Buyer " + (i + 1) + " · empty";
    try {
      const a = address(field);
      const time = checks[a];
      return (
        "Buyer " +
        (i + 1) +
        " · " +
        a +
        " · " +
        (time > Date.now()
          ? "verified until " + new Date(time).toLocaleTimeString()
          : "needs signature")
      );
    } catch {
      return "Buyer " + (i + 1) + " · invalid address";
    }
  });
  status.textContent = rows.join("\n");
}
function save() {
  sessionStorage.setItem(
    key,
    JSON.stringify({ values: fields.map((f) => f.value), checks }),
  );
  draw();
}
try {
  const data = JSON.parse(sessionStorage.getItem(key));
  if (data?.values?.length === 3) {
    fields.forEach((f, i) => (f.value = data.values[i]));
    checks = data.checks || {};
  }
} catch {
  sessionStorage.removeItem(key);
}
fields.forEach((f) => f.addEventListener("input", save));
document.getElementById("resetChecks").onclick = () => {
  checks = {};
  fields.forEach((f) => (f.value = ""));
  save();
};
draw();
setInterval(draw, 15000);

export async function prove(signer, user, verify) {
  const match = fields.find(
    (f) => f.value.trim().toLowerCase() === user.toLowerCase(),
  );
  const slot = match || fields.find((f) => !f.value.trim());
  if (!slot || user === ZeroAddress)
    throw Error(
      "This address is outside the three buyer slots. Check your wallet or correct the roster.",
    );
  const until = Date.now() + ttl;
  const message = [
    "Tacitum buyer wallet check",
    location.origin,
    "BSC testnet (97)",
    user,
    "For this tab only. No transaction, token approval or bid.",
    "Expires " + new Date(until).toISOString(),
    "Challenge " + crypto.randomUUID(),
  ].join("\n");
  const signature = await signer.signMessage(message);
  await verify();
  if (verifyMessage(message, signature) !== user)
    throw Error("The signing address differs from the selected buyer.");
  slot.value = user;
  checks[user] = until;
  save();
  return fields.indexOf(slot) + 1;
}
export function requireChecked(buyers) {
  draw();
  if (buyers.some((a) => !(checks[a] > Date.now())))
    throw Error("Check all three buyer wallets in this tab before deploying.");
}
