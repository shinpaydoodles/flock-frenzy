import { seedBrowser } from "./enter.mjs";
import { enter, elect, pick } from "./enter.mjs";
import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import fs from "node:fs";
const base = process.env.BASE_URL || "http://localhost:4173",
  browser = await chromium.launch({
    channel: process.env.BROWSER_CHANNEL || "chrome",
  }),
  ctx = await browser.newContext({
    ignoreHTTPSErrors: !!process.env.TEST_TLS,
    viewport: { width: 1060, height: 740 },
    hasTouch: true,
  });
await seedBrowser(ctx, 571);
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
const keys = "asdjkl",
  solo = [
    "rice-peck",
    "egg-spoon",
    "cloud-courier",
    "chicken-census",
    "greedy-gull",
    "photo-flock",
  ],
  teams = ["egg-toss-doubles", "coop-canoe", "pass-the-egg", "barnyard-band"];
let checked = 0;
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
async function round(p, n, mode, recover = false) {
  const title = await p.locator("h1").innerText();
  for (let i = 0; i < n; i++) await pulse(p, i, mode);
  await click(p, "count");
  await p.evaluate(() => tick(3.15));
  if (recover) {
    await click(p, "pause");
    await p.evaluate(() => tick(10));
    await click(p, "resume");
    await p.evaluate(() => tick(3.15));
  }
  for (let turn = 0; turn < 5; turn++) {
    for (let i = 0; i < n; i++)
      await pulse(p, i, mode, [0.17, 0.49, 0.81, 0.49, 0.17][turn]);
    await p.evaluate(() => tick(0.3));
  }
  await p.evaluate(() => tick(95));
  if (await p.locator("#gold-cue").count()) await p.evaluate(() => tick(100));
  assert.equal(await p.locator("tbody tr").count(), n);
  const result = await p.locator("tbody").innerText();
  await click(p, "next");
  checked++;
  return { title, result };
}
async function open(n, game = "") {
  const p = await ctx.newPage();
  await p.goto(base + "/?seed=571" + (game ? "&game=" + game : ""));
  await enter(p);
  await click(p, "n" + n);
  if (game) await pick(p, [...solo, ...teams].indexOf(game));
  else await click(p, "ready");
  return p;
}
try {
  for (const mode of ["touch", "keys"])
    for (const [j, id] of [...solo, ...teams].entries()) {
      let n = j < 6 ? 2 : j < 8 ? 4 : 6,
        p = await open(n, id);
      await ready(p, n, mode);
      await round(p, n, mode, j === 0);
      assert.equal(await p.locator("[data-act=again]").count(), 1);
      await p.close();
    }
  let firstDraw;
  for (const n of [2, 3, 4, 5, 6]) {
    const p = await open(n);
    await ready(p, n, "keys");
    const finales = new Set();
    for (let match = 0; match < (n === 6 ? 6 : n === 4 ? 2 : 1); match++) {
      let names = [];
      for (let i = 0; i < 3; i++)
        names.push((await round(p, n, i % 2 ? "touch" : "keys")).title);
      assert.equal(new Set(names).size, 3);
      if (n === 2) firstDraw = names;
      finales.add(names[2]);
      if (match + 1 < (n === 6 ? 6 : n === 4 ? 2 : 1)) {
        await click(p, "continue-match");
        await ready(p, n, "touch");
      }
    }
    if (n === 4 || n === 6) assert.equal(finales.size, 2);
    await click(p, "lobby");
    await p.close();
  }
  const selected = await ctx.newPage();
  await selected.goto(base + "/?seed=571");
  await enter(selected);
  await click(selected, "n2");
  await selected.locator("#lineup").evaluate((el) => el.click());
  await selected.locator('[data-card="0"]').evaluate((el) => el.click());
  await click(selected, "single");
  await ready(selected, 2, "keys");
  assert.match((await round(selected, 2, "keys")).title, /Rice Peck/);
  await click(selected, "lobby");
  await click(selected, "ready");
  await ready(selected, 2, "keys");
  const afterStandalone = [];
  for (let i = 0; i < 3; i++)
    afterStandalone.push((await round(selected, 2, "keys")).title);
  assert.deepEqual(afterStandalone, firstDraw);
  await selected.close();
  const p = await ctx.newPage();
  await p.setViewportSize({ width: 390, height: 844 });
  await p.goto(base);
  await enter(p);
  await click(p, "n6");
  await click(p, "camera");
  await click(p, "ready");
  await p.waitForFunction(
    () =>
      document.querySelector("#status")?.textContent.includes("unavailable"),
    undefined,
    { polling: 50 },
  );
  await click(p, "fallback");
  await elect(p, 6);
  const boxes = await p.locator(".pad").evaluateAll((els) =>
    els.map((el) => {
      let b = el.getBoundingClientRect();
      return [b.x, b.y, b.width, b.height];
    }),
  );
  assert.equal(boxes[0][1], boxes[2][1]);
  assert.ok(boxes[3][1] > boxes[0][1]);
  assert.ok(boxes.every((b) => b[2] >= 44 && b[3] >= 44));
  await ready(p, 6, "touch");
  await click(p, "count");
  await p.evaluate(() => tick(3.2));
  await p.evaluate(() => window.dispatchEvent(new Event("blur")));
  await click(p, "exit");
  await click(p, "leave");
  await p.reload();
  await enter(p);
  await p.locator("#lineup").evaluate((el) => el.click());
  assert.equal(await p.locator(".card").count(), 10);
  assert.deepEqual(errors, []);
  console.log(
    JSON.stringify(
      {
        browser: browser.version(),
        rounds: checked,
        fullCounts: [2, 3, 4, 5, 6],
        bothFinales: true,
        allTenTouchAndKeyboard: true,
        compactPads: boxes,
        errors,
      },
      null,
      2,
    ),
  );
} finally {
  await browser.close();
}
