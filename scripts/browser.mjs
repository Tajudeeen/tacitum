import pilot from "../packages/contracts/artifacts/src/Pilot.sol/PilotLot.json" with { type: "json" };
import { chromium } from "playwright";
import { preview } from "vite";
import { Interface } from "ethers";
import assert from "node:assert/strict";
import cfg from "../deployments/97.json" with { type: "json" };
const server = process.env.SITE
  ? null
  : await preview({
      root: "packages/web",
      preview: { host: "127.0.0.1", port: 4173, strictPort: true },
    });
const url = process.env.SITE || "http://127.0.0.1:4173";
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH,
});
try {
  const page = await browser.newPage();
  page.setDefaultTimeout(12000);
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto(url);
  for (const width of [360, 1280]) {
    await page.setViewportSize({ width, height: 820 });
    assert(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
  }
  await page.click("#connect");
  await page.getByText(/injected wallet/).waitFor();
  console.log("360px and desktop layout, absent wallet passed");
  const abi = new Interface([
    "function underlying() view returns(address)",
    "function rate() view returns(uint256)",
    "function decimals() view returns(uint8)",
  ]);
  const responses = Object.fromEntries(
    [
      ["underlying", cfg.mock],
      ["rate", 1],
      ["decimals", 6],
    ].map(([f, v]) => [
      abi.encodeFunctionData(f),
      abi.encodeFunctionResult(f, [v]),
    ]),
  );
  responses["0x70a08231" + "0".repeat(24) + "1".repeat(40)] =
    abi.encodeFunctionResult("rate", [10000000]);
  await page.addInitScript(
    ({ replies, address, code }) => {
      window.calls = [];
      window.ethereum = {
        on() {},
        request: async ({ method, params }) => {
          calls.push(method);
          if (method === "eth_accounts" || method === "eth_requestAccounts")
            return ["0x1111111111111111111111111111111111111111"];
          if (method === "eth_chainId") return window.chain || "0x61";
          if (method === "eth_getCode")
            return params[0].toLowerCase() === address.toLowerCase()
              ? code
              : "0xabcd";
          if (method === "eth_call") return replies[params[0].data];
          if (method === "wallet_switchEthereumChain")
            throw Object.assign(new Error("Declined"), { code: 4001 });
          throw Error("Unexpected " + method);
        },
      };
    },
    {
      replies: responses,
      address: cfg.auctions[2].lot,
      code: pilot.deployedBytecode,
    },
  );
  await page.reload();
  await page.evaluate(() => (window.chain = "0x1"));
  await page.click("#connect");
  await page.getByText(/Wallet request declined/).waitFor();
  await page.evaluate(() => (window.chain = "0x61"));
  await page.click("#connect");
  await page.getByText(/Connected ·/).waitFor();
  await page.fill("#hash", "invalid");
  await page.click("#load");
  await page.getByText(/Enter a deployment/).waitFor();
  await page.click("[data-panel=setup]");
  assert.equal(await page.inputValue("#access"), "open");
  assert(await page.isHidden("#invites"));
  assert.equal(await page.locator("#prove").count(), 0);
  await page.selectOption("#source", "existing");
  await page.fill("#asset", cfg.mock);
  await page.click("#inspect");
  await page.getByText(/Unsupported token/).waitFor();
  await page.selectOption("#previous", cfg.auctions[2].lot);
  await page.click("#inspect");
  await page.getByText(/Your balance is 10.0 tLOT/).waitFor();
  await page.setViewportSize({ width: 360, height: 820 });
  assert(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  );
  for (const [quantity, message] of [
    ["0", /positive quantity/],
    ["0.0000001", /six decimal/],
    ["11", /Insufficient tLOT/],
  ]) {
    await page.fill("#quantity", quantity);
    await page.click("#deploy");
    await page.getByText(message).waitFor();
  }
  await page.fill("#asset", cfg.auctions[0].lot);
  await page.click("#deploy");
  await page.getByText(/Check token and balance first/).waitFor();
  await page.selectOption("#source", "mint");
  console.log(
    "Reviewed token, mobile layout, quantity and stale review guards passed",
  );
  await page.selectOption("#access", "invite");
  assert(await page.isVisible("#invites"));
  for (const id of ["a", "b", "c"])
    await page.fill("#" + id, "0x2222222222222222222222222222222222222222");
  await page.click("#deploy");
  await page.getByText(/three distinct buyers/).waitFor();
  await page.evaluate(() => (window.chain = "0x38"));
  await page.click("[data-panel=fund]");
  await page.click("#mint");
  await page.getByText(/Switch to BSC testnet/).waitFor();
  assert(!(await page.evaluate(() => calls.includes("eth_sendTransaction"))));
  await page.evaluate(() => {
    window.chain = "0x61";
    const provider = {
      on() {},
      async request(req) {
        if (req.method === "wallet_requestPermissions") return [];
        if (["eth_accounts", "eth_requestAccounts"].includes(req.method))
          return [
            "0x3333333333333333333333333333333333333333",
            "0x4444444444444444444444444444444444444444",
          ];
        return window.ethereum.request(req);
      },
    };
    window.dispatchEvent(
      new CustomEvent("eip6963:announceProvider", {
        detail: {
          provider,
          info: { name: "Second wallet", rdns: "test.wallet" },
        },
      }),
    );
  });
  await page.click("[data-panel=join]");
  await page.fill("#hash", "");
  await page.selectOption("#wallet", { label: "Second wallet" });
  await page.click("#choose");
  await page.getByText(/Connected · 0x3333/).waitFor();
  console.log("Selected second wallet and verified its active address");
  await page.selectOption("#address", { index: 1 });
  await page.click("#use");
  await page.getByText(/Connected · 0x4444/).waitFor();
  console.log("Second account selected and verified");
  await page.click("[data-panel=setup]");
  await page.selectOption("#access", "open");
  assert(await page.isHidden("#invites"));
  console.log("Open by default, optional invitations, no buyer signatures");
  assert.deepEqual(errors, []);
  console.log(
    "Mock wallet: switch rejection, connection, invalid hash, duplicate roster and wrong-chain write guard passed",
  );
} finally {
  await browser.close();
  await server?.close();
}
