import { chromium } from "playwright";
import { preview } from "vite";
import assert from "node:assert/strict";
import round5 from "../evidence/round-5.json" with { type: "json" };
import resale from "../evidence/round-4.json" with { type: "json" };
import launch from "../evidence/openfour-launch.json" with { type: "json" };
import { abi, example, inspectLaunch } from "../packages/web/openfour.mjs";
const server = process.env.SITE
  ? null
  : await preview({
      root: "packages/web",
      preview: { host: "127.0.0.1", port: 4177, strictPort: true },
    });
const site = process.env.SITE || "http://127.0.0.1:4177";
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH,
});
const allowed = new Set([
  "eth_chainId",
  "eth_getBlockByNumber",
  "eth_call",
  "eth_getTransactionByHash",
  "eth_getTransactionReceipt",
  "eth_getCode",
  "eth_blockNumber",
]);
const errors = [];
let seq = 0;
async function read(url, method, params) {
  assert(allowed.has(method), method);
  const response = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", id: ++seq, method, params }),
    signal: AbortSignal.timeout(18000),
  });
  const payload = await response.json();
  assert(!payload.error, payload.error?.message);
  return payload.result;
}
try {
  const page = await browser.newPage({ viewport: { width: 360, height: 850 } });
  page.setDefaultTimeout(65000);
  page.on("pageerror", (err) => errors.push(err.message));
  const records = new Map();
  await page.route(/^https:/, async (route) => {
    const req = route.request();
    const url = new URL(req.url());
    if (url.origin === site) {
      const res = await fetch(url);
      assert(res.ok);
      return route.fulfill({
        body: Buffer.from(await res.arrayBuffer()),
        contentType: res.headers.get("content-type"),
      });
    }
    assert.equal(url.origin, "https://bsc-dataseed.bnbchain.org");
    const { method, params, id } = req.postDataJSON();
    const result = await read(url, method, params);
    records.set(JSON.stringify([method, ...params]), result);
    await route.fulfill({
      json: { id, jsonrpc: "2.0", result },
      headers: { "access-control-allow-origin": "*" },
    });
  });
  await page.goto(site + "/openfour.html");
  await page.fill("#hash", "invalid");
  await page.click("button[type=submit]");
  await page.getByText(/Enter a full/).waitFor();
  assert.equal(records.size, 0);
  await page.click("#example");
  await page.waitForFunction(
    () => !document.querySelector("#example").disabled,
  );
  assert(await page.isVisible("#result"), await page.textContent("#status"));
  assert((await page.textContent("dl")).includes(launch.token));
  assert.match(await page.textContent("#limit"), /Unavailable for auction/);
  assert(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  );
  await page.fill("#hash", "another");
  assert(await page.isHidden("#result"));
  const replay = (method, ...params) =>
    structuredClone(records.get(JSON.stringify([method, ...params])));
  for (const [method, value, reason] of [
    ["eth_chainId", "0x61", /Wrong network/],
    ["eth_getTransactionReceipt", null, /No successful/],
    [
      "eth_getTransactionReceipt",
      { ...replay("eth_getTransactionReceipt", example), logs: [] },
      /Expected one/,
    ],
  ])
    await assert.rejects(
      inspectLaunch(example, (m, ...p) =>
        m === method ? value : replay(m, ...p),
      ),
      reason,
    );
  await assert.rejects(
    inspectLaunch(example, (method, ...params) =>
      method === "eth_call" && params[0].data === abi.encodeFunctionData("tradeModule")
        ? abi.encodeFunctionResult("tradeModule", [launch.creator])
        : replay(method, ...params)),
    /links disagree/,
  );
  const original = replay("eth_getTransactionReceipt", example);
  const wrongIssuer = structuredClone(original);
  for (const log of wrongIssuer.logs) log.address = launch.creator;
  await assert.rejects(
    inspectLaunch(example, (m, ...p) =>
      m === "eth_getTransactionReceipt" ? wrongIssuer : replay(m, ...p),
    ),
    /Expected one/,
  );
  await assert.rejects(
    inspectLaunch(example, (m, ...p) => {
      const response = replay(m, ...p);
      if (
        m !== "eth_call" ||
        !p[0].data.startsWith(abi.getFunction("tokens").selector)
      )
        return response;
      const fields = [...abi.decodeFunctionResult("tokens", response)];
      fields[17] = false;
      return abi.encodeFunctionResult("tokens", fields);
    }),
    /record disagree/,
  );
  console.log(
    "Live OpenFour receipt, changed input, wrong network, missing receipt and missing event passed",
  );
  await page.exposeFunction("testRead", (method, params) =>
    read("https://bsc-testnet-rpc.publicnode.com", method, params),
  );
  // Simulate a wallet with no historical transaction index.
  await page.addInitScript((seller) => {
    window.ethereum = {
      on() {},
      request: ({ method, params = [] }) =>
        ["eth_accounts", "eth_requestAccounts"].includes(method)
          ? Promise.resolve([seller])
          : ["eth_getTransactionByHash","eth_getTransactionReceipt"].includes(method)
            ? Promise.resolve(null)
            : window.testRead(method, params),
    };
  }, resale.seller);
  await page.goto(site + "/?resale=3&quantity=99#setup");
  assert(await page.isVisible("#setup"));
  assert.equal(await page.inputValue("#source"), "existing");
  assert.equal(await page.inputValue("#asset"), resale.lot);
  assert.equal(await page.inputValue("#quantity"), "4");
  assert.equal(await page.textContent("#deploy"), "Deploy resale · 4 tLOT");
  await page.click("#connect");
  await page.waitForFunction(() => !document.querySelector("#connect").disabled);
  await page.click("#inspect");
  await page.waitForFunction(() => !document.querySelector("#inspect").disabled);
  assert.match(await page.textContent("#details"), /Your balance is/);
  console.log(await page.textContent("#details"));
  await page.goto(site + "/?tx=" + resale.events[0].tx);
  await page.click("#connect");
  await page.waitForFunction(
    () => !document.querySelector("#connect").disabled,
  );
  assert(await page.isVisible("#desk"), await page.textContent("#notice"));
  assert.equal(await page.textContent("#role"), "Seller");
  assert.match(await page.textContent("#saleSize"), /^4\.0 tLOT$/);
  assert.match(await page.textContent("#submissions"), /^[0-3] of 3$/);
  console.log(
    "Round 04",
    await page.textContent("#submissions"),
    await page.textContent("#timer"),
  );
  for (const width of [360, 1280]) {
    await page.setViewportSize({ width, height: 850 });
    assert(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
  }
  if ((await page.textContent("#timer")) === "Refund available")
    assert(await page.isVisible("#expire"));
  await page.evaluate(() => {
    const original = window.ethereum.request;
    window.ethereum.request = req =>
      req.method === "eth_getCode" && req.params[0].toLowerCase() ===
        "0x20da35eebfb7ff32808dd567dcff3c7465632956"
        ? Promise.resolve("0xabcd") : original(req);
  });
  await page.click("#load");
  await page.getByText(/Round 04 contract code could not be verified/).waitFor();
  assert(await page.isHidden("#desk"));
  console.log("Missing deployment history handled and mismatched runtime rejected");
  await page.goto(site + "/?tx=" + round5.tx);
  await page.click("#connect");
  await page.waitForFunction(() => !document.querySelector("#connect").disabled);
  assert(await page.isVisible("#desk"), await page.textContent("#notice"));
  assert.equal(await page.textContent("#role"), "Seller");
  assert.match(await page.textContent("#notice"), /Round 05 verified/);
  assert((await page.textContent("#status")).includes(round5.auction));
  console.log("Round 05", await page.textContent("#timer"), await page.innerText("#actions"));
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
  await server?.close();
}
