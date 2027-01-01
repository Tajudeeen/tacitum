import current from "../../evidence/round-6.json";
import { keccak256 } from "ethers";
let unrestricted = false;
import {
  BrowserProvider,
  Contract,
  ContractFactory,
  ZeroAddress,
  ZeroHash,
  getAddress,
  getCreateAddress,
  parseUnits,
  formatUnits,
  AbiCoder,
} from "ethers";

import round5 from "../../evidence/round-5.json";
import resale from "../../evidence/round-4.json";
import cfg from "../../deployments/97.json";
import artifact from "../contracts/artifacts/src/Tacitum.sol/Tacitum.json";
const $ = (id) => document.getElementById(id);
let eth,
  roster = [];
const wallets = [];
const picker = $("wallet");
function addWallet(wallet, name, key) {
  if (!wallet?.request || wallets.some((w) => w.wallet === wallet)) return;
  const index = wallets.push({ wallet, key }) - 1;
  picker.add(new Option(name, String(index)));
  if (!eth || (sessionStorage.getItem("walletId") === key && !user && !busy)) {
    picker.value = String(index);
    eth = wallet;
  }
  for (const event of ["accountsChanged", "chainChanged", "disconnect"])
    wallet.on?.(event, () => {
      if (eth === wallet && user) {
        clearPrivate();
        location.reload();
      }
    });
}

let provider,
  signer,
  user,
  cash,
  base,
  q,
  lot,
  end,
  hash,
  busy = false,
  epoch = 0;
const ten = 10000000n;
const token = [
  "function balanceOf(address) view returns(uint256)",
  "function approve(address,uint256) returns(bool)",
  "function allowance(address,address) view returns(uint256)",
  "function mint(address,uint256)",
];
const wrapper = [
  "function isOperator(address,address) view returns(bool)",
  "function underlying() view returns(address)",
  "function rate() view returns(uint256)",
  "function decimals() view returns(uint8)",
  "function wrap(address,uint256) returns(bytes32)",
  "function setOperator(address,uint48)",
  "function confidentialBalanceOf(address) view returns(bytes32)",
];
function note(msg, warn = false) {
  $("notice").textContent = msg;
  $("notice").className = warn ? "warn" : "";
}
function check(ok, msg) {
  if (!ok) throw new Error(msg);
}
function clearPrivate() {
  epoch++;
  for (const id of ["private", "values"]) $(id).textContent = "";
  $("amount").value = "";
}
document.addEventListener("visibilitychange", () => {
  if (document.hidden) clearPrivate();
});
window.addEventListener("eip6963:announceProvider", ({ detail }) => {
  if (detail?.info?.name)
    addWallet(detail.provider, detail.info.name, detail.info.rdns);
});
window.dispatchEvent(new Event("eip6963:requestProvider"));
for (const [i, w] of (window.ethereum?.providers || []).entries())
  addWallet(w, "Extension " + (i + 1), "ext" + i);
addWallet(window.ethereum, "Browser default", "default");
picker.onchange = () => {
  const selected = wallets[Number(picker.value)];
  sessionStorage.setItem("walletId", selected.key);
  eth = selected.wallet;
  $("accounts").hidden = true;
  $("address").replaceChildren();
  resetReview();
  user = undefined;
  q = null;
  clearPrivate();
  $("desk").hidden = true;
  $("status").textContent = "";
  $("terms").hidden = true;
  $("refresh").hidden = true;
  $("connect").textContent = "Connect wallet";
  note("Connect the selected extension to check its active account.");
};
async function choose() {
  check(eth, "Open in your wallet browser.");
  try {
    await eth.request({
      method: "wallet_requestPermissions",
      params: [{ eth_accounts: {} }],
    });
  } catch (e) {
    if (e.code === 4001) throw e;
    throw Error(
      "Switch accounts in the selected extension’s site permissions, then reconnect.",
    );
  }
  await connect();
}
function receipt(h) {
  $("receipt").href = "https://testnet.bscscan.com/tx/" + h;
  $("receipt").textContent = "Transaction ↗ " + h;
}
async function verify() {
  check(user, "Connect a test wallet first.");
  check(
    BigInt(await eth.request({ method: "eth_chainId" })) === 97n,
    "Switch to BSC testnet (97).",
  );
  check(
    (await eth.request({ method: "eth_accounts" }))
      .map((a) => getAddress(a.toLowerCase()))
      .includes(user) && $("address").value === user,
    "Wallet changed. Reconnect.",
  );
}
$("address").onchange = () => {
  clearPrivate();
  resetReview();
  user = undefined;
  q = null;
  $("desk").hidden = true;
  $("status").textContent = "";
  $("terms").hidden = true;
  $("refresh").hidden = true;
  $("connect").textContent = "Connect wallet";
  note("Click Use selected address to verify it.");
};
async function connect(selected) {
  check(
    eth,
    "Open this page in a browser with an injected wallet, such as MetaMask.",
  );
  resetReview();
  user = undefined;
  q = null;
  clearPrivate();
  $("desk").hidden = true;
  $("status").textContent = "";
  $("terms").hidden = true;
  $("refresh").hidden = true;
  const accounts = (await eth.request({ method: "eth_requestAccounts" })).map(
    (a) => getAddress(a.toLowerCase()),
  );
  check(
    accounts.length && (!selected || accounts.includes(selected)),
    "Authorize this account in the wallet.",
  );
  $("address").replaceChildren(...accounts.map((a) => new Option(a, a)));
  $("address").value = selected || accounts[0];
  $("accounts").hidden = false;

  if (BigInt(await eth.request({ method: "eth_chainId" })) !== 97n) {
    await eth.request({
      method: "wallet_switchEthereumChain",
      params: [{ chainId: "0x61" }],
    });
    return;
  }
  provider = new BrowserProvider(eth);
  signer = await provider.getSigner($("address").value);
  const account = await signer.getAddress();
  base = new Contract(cfg.mock, token, signer);
  cash = new Contract(cfg.wrapper, wrapper, signer);
  for (const addr of [
    cfg.wrapper,
    cfg.mock,
    cfg.executor,
    cfg.kmsContractAddress,
    cfg.inputVerifierContractAddress,
    cfg.aclContractAddress,
  ])
    check((await provider.getCode(addr)) !== "0x", "Missing testnet contract.");
  check(
    (await cash.underlying()) === cfg.mock &&
      (await cash.rate()) === 1n &&
      (await cash.decimals()) === 6n,
    "Unexpected wrapper.",
  );
  user = account;
  await verify();
  $("connect").textContent = user.slice(0, 6) + "…" + user.slice(-4);
  note("Connected · " + user);
  if ($("hash").value) await load();
}
function factory() {
  return new ContractFactory(artifact.abi, artifact.bytecode, signer);
}
$("access").onchange = () => {
  const open = $("access").value === "open";
  $("invites").hidden = open;
  $("accessHelp").textContent = open
    ? "Any wallet except the seller can bid. The first three submissions take the slots, even if a payment fails."
    : "Enter three distinct public wallet addresses. Only these addresses can bid. Review them in full before deployment.";
};
$("access").onchange();
$("share").onclick = async () => {
  try {
    await navigator.clipboard.writeText($("link").value);
    note("Auction link copied.");
  } catch {
    $("link").select();
    note("Copy the selected link to share it.");
  }
};
const lotHash =
  "0x8cbdced28d2b6010a5b97e2a0795c5a1433d00531a0934e2428301d55aeee0d0";
let lotUnits, reviewed;
function resetReview() {
  reviewed = null;
  $("details").textContent = "";
}
for (const row of [...cfg.auctions].reverse())
  $("previous").add(
    new Option("Round " + row.round + " · " + row.lot.slice(-6), row.lot),
  );
function updateDeployLabel() {
  const amount = $("quantity").value.trim();
  $("deploy").textContent = $("source").value === "mint"
    ? "Deploy and mint 10 new tLOT"
    : /^\d{1,8}(\.\d{1,6})?$/.test(amount)
      ? "Deploy resale · " + amount + " tLOT"
      : "Deploy resale";
}
$("quantity").oninput = updateDeployLabel;
$("source").onchange = () => {
  updateDeployLabel();
  $("existing").hidden = $("source").value !== "existing";
  resetReview();
};
$("previous").onchange = () => {
  $("asset").value = $("previous").value;
  resetReview();
};
$("asset").oninput = () => {
  $("previous").value = "";
  resetReview();
};
async function checkAsset(address) {
  check(
    keccak256(await provider.getCode(address)) === lotHash,
    "Unsupported token. Choose a reviewed tLOT contract.",
  );
  return new Contract(address, token, signer).balanceOf(user);
}
async function inspect() {
  resetReview();
  const address = getAddress($("asset").value.trim());
  const balance = await checkAsset(address);
  $("details").textContent =
    address + " · Your balance is " + formatUnits(balance, 6) + " tLOT";
  reviewed = { address, user };
  note(
    balance
      ? "Token verified. Enter the quantity to sell."
      : "No tLOT here. Check the selected wallet and round.",
    !balance,
  );
}
async function saleTerms() {
  if ($("source").value === "mint") return [ZeroAddress, ten];
  const address = getAddress($("asset").value.trim());
  check(
    reviewed?.address === address && reviewed.user === user,
    "Check token and balance first.",
  );
  const amount = $("quantity").value.trim();
  check(/^\d{1,8}(\.\d{1,6})?$/.test(amount), "Use up to six decimal places.");
  const units = parseUnits(amount, 6);
  check(units > 0n, "Enter a positive quantity.");
  check(
    units <= (await checkAsset(address)),
    "Insufficient tLOT in the selected wallet.",
  );
  return [address, units];
}
async function deploy() {
  const open = $("access").value === "open";
  const roster = open
    ? Array(3).fill(ZeroAddress)
    : ["a", "b", "c"].map((k) => getAddress($(k).value.trim()));
  check(
    open || new Set([...roster, user, ZeroAddress]).size === 5,
    "Enter three distinct buyers other than yourself.",
  );

  const minutes = Number($("minutes").value);
  check(
    Number.isInteger(minutes) && minutes >= 10 && minutes <= 1440,
    "Choose 10 to 1440 minutes.",
  );
  const [asset, units] = await saleTerms();
  const deadline = (await provider.getBlock("latest")).timestamp + minutes * 60;
  await verify();
  const auction = await factory().deploy(
    asset,
    cfg.wrapper,
    units,
    deadline,
    open,
    roster,
  );
  const tx = auction.deploymentTransaction();
  receipt(tx.hash);
  $("hash").value = tx.hash;
  q = null;
  $("desk").hidden = true;
  $("terms").hidden = true;
  $("refresh").hidden = true;
  $("status").textContent = "";
  history.replaceState(null, "", "?tx=" + tx.hash);
  panel("join");
  note("Deployment pending. Save the transaction hash.");
  await tx.wait();
  await load();
}
async function identifyAuction(h) {
  // These recorded deployments are independently bound to their exact runtime
  // including immutables. Do not rely on a wallet's cached pending transaction.
  const record = [current, round5, resale].find(row => (row.tx ?? row.events[0].tx) === h);
  if (record) {
    const code = await provider.getCode(record.auction);
    check(keccak256(code) === record.runtimeCodeHash,
      "Round 0" + record.round + " contract code could not be verified. Check the BSC testnet RPC. Signing blocked.");
    return {
      address: record.auction,
      seller: record.seller,
      buyers: Array(3).fill(ZeroAddress),
      legacy: false,
      fixedSize: BigInt(record.units ?? record.escrowUnits),
      record,
    };
  }
  let [tx, r] = await Promise.all([
    provider.getTransaction(h),
    provider.getTransactionReceipt(h),
  ]);
  if (r?.status === 1 && !tx?.blockHash) {
    // A just-mined transaction can be cached as pending next to its final receipt.
    await new Promise(resolve => setTimeout(resolve, 650));
    tx = await provider.getTransaction(h);
  }
  check(tx, "Wallet RPC could not find this transaction. Check the hash and BSC testnet connection.");
  check(tx.to === null, "Use the deployment hash, not a bid, approval or claim receipt.");
  check(r, "Receipt unavailable. Wait for confirmation or retry with a different BSC testnet RPC.");
  check(r.status === 1 && r.contractAddress, "This deployment did not succeed.");
  check(tx.blockHash, "Wallet still reports a pending transaction. Retry Verify and open. Do not deploy again.");
  check(tx.hash.toLowerCase() === h && r.hash.toLowerCase() === h &&
    getCreateAddress(tx) === r.contractAddress &&
    tx.blockHash === r.blockHash && tx.from === r.from && r.to === null,
    "Transaction and receipt disagree. Retry Verify and open with a different BSC testnet RPC. Do not deploy again.");
  // Earlier invite-only auctions used seven constructor words.
  const legacy =
    tx.data.length === 28294 + 7 * 64 &&
    keccak256(tx.data.slice(0, -7 * 64)) ===
      "0xdcba59933eb973105028ce20c6570075d4290ef67b9c61351528fb227dfc8ea6";
  const round3 =
    tx.data.length > 512 &&
    keccak256(tx.data.slice(0, -512)) ===
      cfg.auctions.find((a) => a.round === 3).creationCodeHash;
  check(
    legacy ||
      round3 ||
      (tx.data.startsWith(artifact.bytecode) &&
        tx.data.length === artifact.bytecode.length + 8 * 64),
    "Unknown auction build.",
  );
  const buyers = AbiCoder.defaultAbiCoder().decode(
    ["address[3]"],
    "0x" + tx.data.slice(-192),
  )[0];
  return { address: r.contractAddress, seller: tx.from, buyers, legacy,
    fixedSize: legacy || round3 ? ten : null };
}
async function load() {
  q = null;
  $("desk").hidden = true;
  $("status").textContent = "";
  $("terms").hidden = true;
  $("refresh").hidden = true;
  clearPrivate();
  let h = $("hash").value.trim();
  if (h.startsWith("https://") || h.startsWith("http://")) {
    const url = new URL(h);
    check(
      url.origin === location.origin ||
        url.origin === "https://tacitum.onrender.com",
      "Use a Tacitum link or deployment hash.",
    );
    h = url.searchParams.get("tx") || "";
    $("hash").value = h;
  }
  check(/^0x[0-9a-f]{64}$/i.test(h), "Enter a deployment transaction hash.");
  h = h.toLowerCase();
  const { address, seller, buyers, legacy, fixedSize, record } = await identifyAuction(h);
  roster = buyers;
  const instance = new Contract(address, artifact.abi, signer);
  lotUnits = await instance.size();
  check(
    (await instance.cash()) === cfg.wrapper &&
      (await instance.seller()) === seller &&
      (fixedSize === null ? lotUnits > 0n : lotUnits === fixedSize),
    "Unexpected terms.",
  );
  unrestricted = !legacy && (await instance.publicBidding());
  check(
    unrestricted === roster.every((a) => a === ZeroAddress),
    "Unexpected access mode.",
  );
  const tokenAddress = await instance.lot();
  await checkAsset(tokenAddress);
  lot = new Contract(tokenAddress, token, signer);
  end = await instance.end();
  if (record) {
    check(unrestricted && tokenAddress === record.lot &&
      end === BigInt(record.end) && (await instance.timeout()) === BigInt(record.timeout),
      "Auction terms do not match the recorded sale. Signing blocked.");
  }
  await verify();
  hash = h;
  q = instance;
  history.replaceState(null, "", "?tx=" + h);
  await refresh();
  note((record ? "Round 0" + record.round : "Auction") + " verified. Check your role below.");
}
let clock;
function showClock(phase, now, deadline, timeout) {
  clearInterval(clock);
  const inWindow = now < deadline && phase < 2n;
  const target = inWindow ? deadline : timeout;
  const start = performance.now();
  const tick = () => {
    const left =
      Number(target - now) - Math.floor((performance.now() - start) / 1000);
    $("timerLabel").textContent = inWindow
      ? "Time to close"
      : "Time to refund window";
    if (
      phase === 3n ||
      (phase === 0n && !inWindow) ||
      now >= timeout ||
      left <= 0
    ) {
      $("timerLabel").textContent = "Auction status";
      $("timer").textContent =
        phase === 3n
          ? "Closed"
          : phase === 0n
            ? "Draft expired"
            : now >= timeout
              ? "Refund available"
              : "Refresh to update";
      clearInterval(clock);
      return;
    }
    $("timer").textContent = [
      Math.floor(left / 3600),
      Math.floor(left / 60) % 60,
      left % 60,
    ]
      .map((n) => String(n).padStart(2, "0"))
      .join(":");
  };
  clock = setInterval(tick, 1000);
  tick();
}
async function refresh() {
  check(q, "Verify a deployment first.");
  const [phase, seller, invited, owner, dep, credit, block, timeout, held] =
    await Promise.all([
      q.phase(),
      q.seller(),
      q.invited(user),
      q.lotOwner(),
      q.deposit(user),
      q.credit(user),
      provider.getBlock("latest"),
      q.timeout(),
      lot.balanceOf(user),
    ]);
  const now = BigInt(block.timestamp),
    before = now < end,
    expired = now >= timeout,
    s = seller === user;
  const listed = roster.includes(user);
  $("desk").hidden = true;
  await verify();
  check(
    listed === invited,
    "Wallet RPC disagrees with the deployment roster. Switch BSC testnet RPC and reconnect. Signing blocked.",
  );
  const count = await q.bidCount();
  const eligible = !s && (unrestricted || invited);
  $("shareBox").hidden = !(phase === 1n && before && count < 3n);
  $("link").value = location.origin + location.pathname + "?tx=" + hash;
  const actions = [];
  const quantity = formatUnits(lotUnits, 6) + " tLOT";
  $("saleSize").textContent = quantity;
  $("submissions").textContent = count + " of 3";
  showClock(phase, now, end, timeout);
  $("lot").textContent = "Approve " + quantity;
  if (phase === 0n && s && before && held >= lotUnits)
    actions.push(
      (await lot.allowance(user, q.target)) >= lotUnits ? "open" : "lot",
    );
  if (phase === 1n && before && eligible && count < 3n && dep === ZeroHash)
    actions.push((await cash.isOperator(user, q.target)) ? "bid" : "operator");
  if (phase === 1n && s && count === 0n && before) actions.push("cancel");
  if (phase === 1n && !before && !expired) actions.push("finalize");
  if (phase === 2n && !expired) actions.push("resolve");
  if ((phase === 1n || phase === 2n) && expired) actions.push("expire");
  if (owner === user) actions.push("claimLot");
  if (credit !== ZeroHash) actions.push("claimCash");
  if (credit !== ZeroHash || dep !== ZeroHash) actions.push("read");
  $("role").textContent = s
    ? "Seller"
    : unrestricted
      ? dep === ZeroHash
        ? "Public access"
        : "Bidder"
      : invited
        ? "Invited buyer"
        : "Observer";
  $("status").textContent = [
    "",
    "Connected wallet · " + user,
    unrestricted ? "Open bidding · first three submissions" : "Invite only",
    ...(unrestricted ? [] : roster).map(
      (a, i) => "Buyer " + (i + 1) + " · " + a + (a === user ? " (you)" : ""),
    ),
    "Auction · " + q.target,
    "Seller · " + seller,
    "State · " +
      ["Draft", "Open", "Awaiting proof", "Closed"][Number(phase)] +
      " · " +
      count +
      " submissions",
    "Close · " + new Date(Number(end) * 1000).toLocaleString(),
    "Refund timeout · " + new Date(Number(timeout) * 1000).toLocaleString(),
    "Lot · " + quantity + " · " + lot.target,
    "Your tLOT · " + formatUnits(held, 6),
    "Unclaimed lot · " + (owner === ZeroAddress ? "none" : owner),
  ].join("\n");
  $("hint").textContent = actions.includes("operator")
    ? "Authorize this auction until close, then submit once. Operator permission is not amount-limited. Check your balance first. A failed transfer can use your slot."
    : phase === 3n
      ? "Read your credit before withdrawing. Verify the balance afterward. A claim button can remain after full payment."
      : actions.length
        ? "Sign only after checking the auction and deadline."
        : "No action available. Refresh after the next change.";
  if (phase === 0n && s && before && held < lotUnits)
    $("hint").textContent =
      "Insufficient tLOT to open this sale. Restore the lot balance before the deadline.";
  if (!eligible && !s && phase === 1n && before)
    $("hint").textContent =
      "This address is outside the buyer list. Select the correct extension at the top, then Choose account and connect one of the three addresses above.";
  if (phase === 1n && before && count === 3n)
    $("hint").textContent =
      "All three slots are filled. Refresh after the deadline to compute the outcome.";
  if (phase === 1n && before && dep !== ZeroHash)
    $("hint").textContent =
      "Bid submitted. Read your deposit to check how much was funded. You cannot submit a second bid.";
  if (actions.includes("finalize"))
    $("hint").textContent =
      count < 2n
        ? "Fewer than two submissions. Compute outcome to return the lot and release refunds."
        : "Bidding has closed. Compute the outcome, then verify the proof before the refund deadline.";
  if (actions.includes("resolve"))
    $("hint").textContent =
      "Verify the proof before the refund deadline. If the result is still being prepared, retry shortly.";
  if (actions.includes("expire"))
    $("hint").textContent =
      "Settlement timed out. Trigger refunds before collecting the lot or withdrawing cash.";
  if (actions.includes("expire") && count === 0n)
    $("hint").textContent =
      "No bids arrived before the deadline. Select Refund after timeout to close the auction. The seller can then collect the lot.";
  if (phase === 3n && count === 0n)
    $("hint").textContent =
      owner === user
        ? "The auction closed without bids. Collect your " +
          quantity +
          " to return it to this wallet."
        : owner === ZeroAddress
          ? "The seller has collected the lot. No bids were submitted."
          : "The seller can now collect the lot.";
  $("amountBox").hidden = !actions.includes("open") && !actions.includes("bid");
  $("caption").textContent =
    (s ? "Private reserve" : "Sealed bid") + " in cUSDCMock";
  for (const el of $("actions").children) el.hidden = !actions.includes(el.id);
  $("caseStudy").hidden = true;
  $("desk").hidden = false;
  $("refresh").hidden = false;
  $("actionSlot").append($("desk"));
  $("terms").hidden = false;
  panel("join");
}
async function send(fn) {
  await verify();
  note("Confirm the transaction in your wallet.");
  const tx = await fn();
  receipt(tx.hash);
  note("Waiting for confirmation…");
  await tx.wait();
  clearPrivate();
  note("Confirmed. Check your balances and credits.");
  if (q) await refresh();
}
async function sdkAction(id) {
  const { makeSDK } = await import("./sdk.js");
  const source = eth,
    account = user;
  const sdk = makeSDK(
    new Proxy(source, {
      get(target, key) {
        if (key === "request")
          return async (req) => {
            if (["eth_accounts", "eth_requestAccounts"].includes(req.method)) {
              await verify();
              check(account === user, "Account changed");
              return [account];
            }
            return target.request(req);
          };
        const value = target[key];
        return typeof value === "function" ? value.bind(target) : value;
      },
    }),
  );
  try {
    if (id === "resolve") {
      const result = await sdk.decryption.decryptPublicValues([
        await q.outcome(),
        await q.domain(),
      ]);
      const [index, address] = AbiCoder.defaultAbiCoder().decode(
        ["uint8", "address"],
        result.abiEncodedClearValues,
      );
      check(address === q.target && index <= 3n, "Unexpected auction proof.");
      await send(() => q.resolve(index, result.decryptionProof));
      return;
    }
    if (id === "open" || id === "bid") {
      const str = $("amount").value.trim();
      $("amount").value = "";
      check(
        /^\d+(\.\d{1,6})?$/.test(str),
        "Enter a positive amount with up to six decimal places.",
      );
      const value = parseUnits(str, 6);
      check(value > 0n && value < 2n ** 64n, "Amount out of range.");
      const data = await sdk.encrypt({
        userAddress: user,
        contractAddress: q.target,
        values: [{ type: "euint64", value }],
      });
      await send(() =>
        q[id === "open" ? "createRFQ" : "submitBid"](
          data.encryptedValues[0],
          data.inputProof,
        ),
      );
      return;
    }
    const isCash = id === "balance",
      target = isCash ? cfg.wrapper : q.target;
    const fields = isCash
      ? [["Balance", await cash.confidentialBalanceOf(user)]]
      : [
          ["Deposit", await q.deposit(user)],
          ["Credit", await q.credit(user)],
        ];
    const handles = [
      ...new Set(fields.map((f) => f[1]).filter((h) => h !== ZeroHash)),
    ];
    check(handles.length, "No encrypted record yet.");
    await sdk.permits.grantPermit([target]);
    const mark = epoch;
    const values = await sdk.decryption.decryptValues(
      handles.map((encryptedValue) => ({
        encryptedValue,
        contractAddress: target,
      })),
    );
    await verify();
    check(mark === epoch && !document.hidden, "Private view cleared. Retry.");
    $(isCash ? "private" : "values").textContent = fields
      .map(([name, h]) => {
        if (h === ZeroHash) return name + " pending";
        check(typeof values[h] === "bigint", "Private read failed.");
        return name + " " + formatUnits(values[h], 6) + " cUSDCMock";
      })
      .join(" · ");
    note("Private values clear when this tab is hidden.");
  } finally {
    sdk.terminate();
  }
}
$("hash").oninput = () => {
  q = null;
  clearPrivate();
  $("desk").hidden = true;
  $("status").textContent = "";
  $("terms").hidden = true;
  $("refresh").hidden = true;
};
const jobs = {
  use: () => connect($("address").value),
  choose,
  connect,
  inspect,
  deploy,
  load,
  refresh: async () => {
    await refresh();
    note("Updated from chain.");
  },
  mint: () => send(() => base.mint(user, ten)),
  approve: () => send(() => base.approve(cfg.wrapper, ten)),
  wrap: () => send(() => cash.wrap(user, ten)),
  lot: () => send(() => lot.approve(q.target, lotUnits)),
  operator: () => send(() => cash.setOperator(q.target, end)),
};
for (const id of ["balance", "read", "resolve", "open", "bid"])
  jobs[id] = () => sdkAction(id);
for (const id of ["cancel", "expire", "claimCash", "claimLot", "finalize"])
  jobs[id] = () => send(() => q[id === "finalize" ? "finalizeRFQ" : id]());
$("hash").value = new URLSearchParams(location.search).get("tx") || "";
const tabs = [...document.querySelectorAll("[data-panel]")];
function panel(id) {
  for (const tab of tabs) {
    const selected = tab.dataset.panel === id;
    $(tab.dataset.panel).hidden = !selected;
    tab.setAttribute("aria-pressed", String(selected));
  }
  clearPrivate();
}
for (const tab of tabs) tab.onclick = () => panel(tab.dataset.panel);
function selectFromLink() {
  const key = location.hash.slice(1);
  if (tabs.some((t) => t.dataset.panel === key)) {
    panel(key);
    $("workspace").scrollIntoView();
  }
}
window.addEventListener("hashchange", selectFromLink);
document.querySelector(".feature a[href='#setup']").onclick = (event) => {
  event.preventDefault();
  panel("setup");
  $("workspace").scrollIntoView();
};
if ($("hash").value) {
  $("caseStudy").hidden = true;
  note(
    "Connect the wallet you want to use. Tacitum will verify this auction and show your role.",
  );
}
panel("join");
if (!$("hash").value && new URLSearchParams(location.search).get("resale") === "3") {
  $("caseStudy").hidden = true;
  $("quantity").value = "4";
  $("source").value = "existing";
  $("source").onchange();
  $("previous").value = resale.lot;
  $("previous").onchange();
  panel("setup");
  note("Round 03 resale. Connect the holder wallet and check its balance. No new tokens will be minted.");
}
selectFromLink();
for (const [id, fn] of Object.entries(jobs))
  $(id).onclick = async () => {
    if (busy) return;
    busy = true;
    clearOutput();
    note("Checking wallet and network…");
    try {
      if (id === "load" && !user) {
        await connect();
        return;
      }
      if (id !== "connect" && id !== "choose" && id !== "use") await verify();
      await fn();
    } catch (e) {
      $("feedback").scrollIntoView({ block: "nearest" });
      note(
        e.code === 4001 || e.code === "ACTION_REJECTED"
          ? "Wallet request declined."
          : ["open", "bid", "resolve", "read", "balance"].includes(id)
            ? "Request failed. Check the account, permissions, network and deadline. No private details displayed."
            : id === "prove" && e.code
              ? "Wallet check failed. Confirm the selected address and try again."
              : e.shortMessage || String(e.message).slice(0, 160),
        true,
      );
    } finally {
      busy = false;
      if ($("notice").classList.contains("warn"))
        $("notice").scrollIntoView({ block: "nearest" });
      for (const b of document.querySelectorAll("button,input,select"))
        b.disabled = false;
    }
  };
function clearOutput() {
  for (const b of document.querySelectorAll("button,input,select"))
    b.disabled = true;
  $("private").textContent = "";
  $("values").textContent = "";
}
