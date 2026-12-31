import { chromium } from "playwright";
import { preview } from "vite";
import { Interface, Wallet, getBytes } from "ethers";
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
  await page.addInitScript((replies) => {
    window.calls = [];
    window.ethereum = {
      on() {},
      request: async ({ method, params }) => {
        calls.push(method);
        if (method === "eth_accounts" || method === "eth_requestAccounts")
          return ["0x1111111111111111111111111111111111111111"];
        if (method === "eth_chainId") return window.chain || "0x61";
        if (method === "eth_getCode") return "0xabcd";
        if (method === "eth_call") return replies[params[0].data];
        if (method === "wallet_switchEthereumChain")
          throw Object.assign(new Error("Declined"), { code: 4001 });
        throw Error("Unexpected " + method);
      },
    };
  }, responses);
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
  for (const id of ["a", "b", "c"])
    await page.fill("#" + id, "0x2222222222222222222222222222222222222222");
  await page.click("#deploy");
  await page.getByText(/three distinct buyers/).waitFor();
  await page.evaluate(() => (window.chain = "0x38"));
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
  await page.fill("#hash", "");
  await page.selectOption("#wallet", { label: "Second wallet" });
  await page.click("#choose");
  await page.getByText(/Connected · 0x3333/).waitFor();
  console.log("Selected second wallet and verified its active address");
  await page.selectOption("#address", { index: 1 });
  await page.click("#use");
  await page.getByText(/Connected · 0x4444/).waitFor();
  console.log("Second account selected and verified");
  const buyers = Array.from({ length: 3 }, () => Wallet.createRandom());
  await page.exposeFunction("signCheck", (i, msg) =>
    buyers[i].signMessage(getBytes(msg)),
  );
  await page.evaluate(
    (addresses) => {
      const original = window.ethereum.request;
      window.ethereum.request = async (req) => {
        if (["eth_accounts", "eth_requestAccounts"].includes(req.method))
          return addresses;
        if (req.method === "personal_sign")
          return window.signCheck(
            window.wrong
              ? 1
              : addresses.findIndex(
                  (a) => a.toLowerCase() === req.params[1].toLowerCase(),
                ),
            req.params[0],
          );
        return original(req);
      };
    },
    buyers.map((b) => b.address),
  );
  await page.selectOption("#wallet", { index: 0 });
  await page.click("#resetChecks");
  await page.click("#connect");
  await page.evaluate(() => (window.wrong = true));
  await page.click("#prove");
  await page.getByText(/signing address differs/).waitFor();
  assert.equal(await page.inputValue("#a"), "");
  await page.evaluate(() => (window.wrong = false));
  for (let i = 0; i < 3; i++) {
    await page.selectOption("#address", { index: i });
    await page.click("#use");
    await page.click("#prove");
    await page
      .getByText("Buyer " + (i + 1) + " verified", { exact: false })
      .waitFor();
    assert.equal(await page.inputValue("#" + "abc"[i]), buyers[i].address);
  }
  await page.reload();
  assert.equal(
    (await page.textContent("#checks")).match(/verified until/g).length,
    3,
  );
  await page.click("#connect");
  await page.fill("#b", "0x2222222222222222222222222222222222222222");
  await page.click("#deploy");
  await page.getByText(/Check all three buyer wallets/).waitFor();
  assert(!(await page.evaluate(() => calls.includes("eth_sendTransaction"))));
  console.log(
    "Three disposable signatures, mismatched signer, reload and edited roster checked without transactions",
  );
  assert.deepEqual(errors, []);
  console.log(
    "Mock wallet: switch rejection, connection, invalid hash, duplicate roster and wrong-chain write guard passed",
  );
} finally {
  await browser.close();
  await server?.close();
}
