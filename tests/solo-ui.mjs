import { enter, elect } from "./enter.mjs";
import { chromium } from "playwright-core";
import assert from "node:assert/strict";

const base = process.env.BASE_URL || "http://localhost:4173",
  browser = await chromium.launch({
    channel: process.env.BROWSER_CHANNEL || "chrome",
  }),
  ctx = await browser.newContext({
    viewport: { width: 1060, height: 740 },
    hasTouch: true,
  });
const errors = [];
ctx.on("page", (p) => p.on("pageerror", (e) => errors.push(String(e))));
await ctx.addInitScript(() => {
  let frames = [],
    time = performance.now();
  window.requestAnimationFrame = (fn) => (frames.push(fn), frames.length);
  window.tick = (seconds) => {
    time = Math.max(time, performance.now());
    for (let i = 0; i < Math.ceil(seconds * 60); i++) {
      time += 1000 / 60;
      const batch = frames;
      frames = [];
      batch.forEach((fn) => fn(time));
    }
  };
});
const keys = "asdjkl";
async function click(p, a) {
  await p.locator('[data-act="' + a + '"]').evaluate((el) => {
    if (el.disabled) throw Error("Disabled " + el.dataset.act);
    el.click();
  });
}
async function pulse(p, i, mode, x = 0.52) {
  if (mode === "keys") await p.keyboard.press(keys[i]);
  else {
    const b = await p.locator('[data-seat="' + i + '"]').boundingBox();
    await p.touchscreen.tap(b.x + b.width * x, b.y + b.height * 0.5);
  }
}
async function ready(p, n, mode) {
  await elect(p, n);
  for (let i = 0; i < n; i++) await pulse(p, i, mode);
  await p
    .waitForFunction(
      () => document.querySelector("[data-act=begin]")?.disabled === false,
      undefined,
      { polling: 50, timeout: 3000 },
    )
    .catch(async (e) => {
      throw Error((await p.locator("main").innerText()) + " " + e);
    });
  await click(p, "practice");
}
try {
  for (let j = 0; j < 10; j++) {
    const p = await ctx.newPage();
    await p.goto(base + "/?lab=1");
    await enter(p);
    await p.locator("#test-game").evaluate((el, j) => {
      el.value = String(j);
      el.dispatchEvent(new Event("change", { bubbles: true }));
    }, j);
    const count = j < 6 ? 1 : j < 8 ? 4 : 6;
    if (count > 1)
      await p.locator("#test-seat").evaluate((el, i) => {
        el.value = String(i);
        el.dispatchEvent(new Event("change", { bubbles: true }));
      }, count - 1);
    await click(p, "ready");
    await ready(p, 1, "keys");
    await click(p, "count");
    await p.evaluate(() => tick(3.3));
    await pulse(p, 0, "keys");
    await p.evaluate(() => tick(160));
    const rows = p.locator("tbody tr");
    assert.equal(await rows.count(), count);
    const results = await rows.allTextContents();
    assert.ok(results.every((s) => !s.includes("NaN")));
    assert.ok(results.some((s) => s.includes("You")));
    await click(p, "next");
    assert.match(await p.locator("h1").innerText(), /Solo test complete/);
    await p.close();
  }
  assert.deepEqual(errors, []);
  console.log(
    "All ten solo games reached finite scores and the final scoreboard, including the final seat of each team game.",
  );
} finally {
  await browser.close();
}
