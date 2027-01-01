import current from "../evidence/round-6.json" with { type: "json" };
import claims from "../evidence/round-3-claims.json" with { type: "json" };
import { chromium } from "playwright";
import { preview } from "vite";
import assert from "node:assert/strict";
import { nextAction } from "../packages/web/stage.mjs";
import snapshot from "../evidence/round-3.json" with { type: "json" };
import resale from "../evidence/round-4.json" with { type: "json" };
const { end, timeout } = snapshot;
for (const count of [0,1,2]) {
  assert.match(nextAction(1,end-1,end,timeout,count)[0], /BIDDING OPEN/);
  assert.match(nextAction(1,end,end,timeout,count)[0], count < 2 ? /READY TO CLOSE/ : /READY TO COMPUTE/);
}
for (const [p, time, label] of [
  [1, end - 1, "ALL SLOTS"],
  [1, end, "READY"],
  [2, end, "PROOF"],
  [2, timeout - 1, "PROOF"],
  [1, timeout, "REFUND"],
  [2, timeout, "REFUND"],
  [3, timeout + 1, "CLOSED"],
]) {
  assert(nextAction(p, time, end, timeout)[0].startsWith(label));
}
console.log("Seven phase and deadline checks passed");
const server = process.env.SITE
  ? null
  : await preview({
      root: "packages/web",
      preview: { host: "127.0.0.1", port: 4174, strictPort: true },
    });
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH,
});
try {
  const page = await browser.newPage();
  const errors = [];
  page.on("pageerror", (err) => errors.push(err.message));
  let offline = false;
  await page.route(/^https:/, async (route) => {
    const req = route.request();
    const url = new URL(req.url());
    if (url.hostname === "tacitum.onrender.com") {
      const res = await fetch(url);
      assert(res.ok);
      return route.fulfill({
        body: Buffer.from(await res.arrayBuffer()),
        contentType: res.headers.get("content-type"),
      });
    }
    assert(
      ["bsc-testnet-rpc.publicnode.com", "bsc-testnet.drpc.org"].includes(
        url.hostname,
      ),
    );
    if (offline) return route.abort();
    const body = req.postDataJSON();
    assert(
      ["eth_chainId", "eth_getBlockByNumber", "eth_call"].includes(body.method),
    );
    try {
      const result = await fetch(url, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Origin: "https://tacitum.onrender.com",
        },
        body: JSON.stringify(body),
      });
      return await route.fulfill({
        body: await result.text(),
        contentType: "application/json",
        headers: { "access-control-allow-origin": "*" },
      });
    } catch {
      return route.abort();
    }
  });
  await page.goto(
    (process.env.SITE || "http://127.0.0.1:4174") + "/watch.html",
  );
  await page.waitForFunction(
    () => !document.querySelector("#refresh").disabled,
  );
  const status = await page.textContent("#status");
  console.log(status);
  assert.match(status, /^Block /);
  assert.equal(
    await page.locator(".row").count(),
    snapshot.events.length + claims.events.length,
  );
  assert.equal(
    await page.locator("#desk").getAttribute("href"),
    "/?tx=" + snapshot.events[0].tx,
  );
  for (const width of [360, 1280]) {
    await page.setViewportSize({ width, height: 900 });
    assert(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
    await page.screenshot({
      path: "/tmp/watch" + width + ".png",
      fullPage: true,
    });
  }
  const currentURL = (process.env.SITE || "http://127.0.0.1:4174") + "/watch.html?round=6";
  await page.goto(currentURL);
  await page.waitForFunction(() => !document.querySelector("#refresh").disabled);
  assert.match(await page.textContent("#status"), /^Block /);
  assert.match(await page.textContent("#title"), /06 · 10 tLOT/);
  assert.match(await page.textContent("#bids"), /3 of 3/);
  assert.equal(await page.locator(".row").count(),11);
  assert.match(await page.textContent("#summary"), /remaining credits are private/);
  for (const event of current.events.slice(6))
    assert.equal(await page.locator('#timeline a[href$="' + event.tx + '"]').count(),1);
  assert.equal(await page.getAttribute("#desk","href"), "/?tx="+current.tx);
  console.log("Round 06 receipt timeline and settlement link passed");
  const resaleURL = (process.env.SITE || "http://127.0.0.1:4174") + "/watch.html?round=4";
  await page.goto(resaleURL);
  await page.waitForFunction(() => !document.querySelector("#refresh").disabled);
  assert.match(await page.textContent("#status"), /^Block /);
  assert.match(await page.textContent("#title"), /04 · 4 tLOT/);
  assert.match(await page.textContent("#bids"), /^[0-3] of 3/);
  assert.equal(await page.locator(".row").count(),4);
  assert.equal(await page.getAttribute("#desk","href"), "/?tx="+resale.events[0].tx);
  await page.setViewportSize({width:360,height:820});
  assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await page.goto(
    (process.env.SITE || "http://127.0.0.1:4174") + "/markets.html",
  );
  await page.waitForFunction(
    () => !document.querySelector("#refresh").disabled,
  );
  assert.match(await page.textContent("#stamp"), /^Block /);
  assert.equal(await page.locator("article").count(), 5);
  for (const width of [360, 1280]) {
    await page.setViewportSize({ width, height: 900 });
    assert(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
    await page.screenshot({
      path: "/tmp/markets" + width + ".png",
      fullPage: true,
    });
  }
  await page.click("#mine");
  await page.fill("#address", snapshot.events[3].actor);
  await page.click("#lookup button:first-of-type");
  assert.equal(await page.locator("article").count(), 3);
  assert.match(await page.textContent("#results"), /Seller.*Bidder/s);
  assert(!page.url().includes(snapshot.events[3].actor));
  await page.fill("#address", snapshot.seller);
  await page.click("#lookup button:first-of-type");
  assert((await page.locator("article").count()) >= 3);
  await page.selectOption("#filter", "invite");
  assert.equal(await page.locator("article").count(), 2);
  await page.click("#clear");
  assert.equal(await page.locator("article").count(), 0);
  console.log(
    "Portfolio roles, local address lookup, filters, mobile layout and clearing passed",
  );
  await page.goto(
    (process.env.SITE || "http://127.0.0.1:4174") + "/watch.html",
  );
  await page.waitForFunction(
    () => !document.querySelector("#refresh").disabled,
  );
  offline = true;
  await page.click("#refresh");
  await page.waitForFunction(
    () => !document.querySelector("#refresh").disabled,
  );
  assert.match(await page.textContent("#status"), /unavailable/);
  await page.goto(resaleURL);
  await page.waitForFunction(() => !document.querySelector("#refresh").disabled);
  assert.match(await page.textContent("#lot"), /4 tLOT at opening/);
  assert.equal(await page.textContent("#bids"), "");
  assert.deepEqual(errors, []);
  console.log(
    "Bidding and settlement receipts, auction link, 360px and desktop layouts, offline fallback passed",
  );
} finally {
  await browser.close();
  await server?.close();
}
