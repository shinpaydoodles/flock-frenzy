import assert from "node:assert/strict";
import { chromium } from "playwright-core";
import { enter, pick } from "./enter.mjs";

const base = process.env.BASE_URL || "http://localhost:4393";
const browser = await chromium.launch({ channel: "chrome" });
try {
  const p = await browser.newPage();
  const errors = [];
  p.on("pageerror", (error) => errors.push(error.message));
  await p.addInitScript(() => {
    let now = 0,
      frames = [];
    window.requestAnimationFrame = (fn) => frames.push(fn);
    Object.defineProperty(performance, "now", { value: () => now });
    Object.defineProperty(Event.prototype, "timeStamp", { get: () => now });
    window.stepUntil = (selector) => {
      for (let i = 0; i < 6000 && !document.querySelector(selector); i++) {
        now += 25;
        const batch = frames;
        frames = [];
        batch.forEach((fn) => fn(now));
      }
      if (!document.querySelector(selector))
        throw Error(
          "Missing " +
            selector +
            " at " +
            document.querySelector("main").innerText,
        );
    };
  });
  await p.goto(base + "/?seed=2");
  await enter(p);
  const click = (a) =>
    p.locator("[data-act=" + a + "]").evaluate((b) => {
      if (b.disabled) throw Error("Disabled " + b.innerText);
      b.click();
    });
  const until = (selector) =>
    p.evaluate((selector) => stepUntil(selector), selector);
  async function ready() {
    const reg = p.locator("[data-act=registered]");
    if (await reg.count()) await click("registered");
    await p.keyboard.press("a");
    await click("begin");
  }
  async function finish(n, forced) {
    if (forced) {
      await until(".gold-lit");
      await p.keyboard.press("a");
    }
    await until("tbody");
    const rows = p.locator("tbody tr");
    assert.equal(await rows.count(), n);
    assert.equal(await rows.filter({ hasText: "CPU" }).count(), n - 1);
    if (forced) assert.match(await rows.first().innerText(), /Golden Grain/);
    const totals = await rows.evaluateAll((rows) =>
      Object.fromEntries(
        rows.map((r) => [
          r.cells[0].innerText.match(/P\d+/)[0],
          Number(r.cells[r.cells.length - 1].innerText),
        ]),
      ),
    );
    await click("next");
    return totals;
  }
  await click("n4");
  await p.locator("#cpu-fill").check();
  await p.locator("#force-tie").check();
  await click("ready");
  const finales = new Set();
  let prior = {};
  for (let match = 0; match < 3; match++) {
    await ready();
    for (let round = 0; round < 3; round++) {
      if (round > 0) await click("count");
      if (round === 2) finales.add(await p.locator("main h1").innerText());
      const totals = await finish(4, true);
      const delta = Object.keys(totals).reduce(
        (sum, k) => sum + totals[k] - (prior[k] || 0),
        0,
      );
      assert.ok(Math.abs(delta - 20) < 0.21, String(delta));
      prior = totals;
    }
    if (match === 0) await click("continue-match");
    if (match === 1) {
      await click("reset-match");
      await click("confirm-reset");
      prior = {};
    }
  }
  assert.deepEqual([...finales].sort(), ["Coop Canoe", "Egg Toss Doubles"]);
  await click("lobby");
  await p.locator("#force-tie").uncheck();
  for (let i = 0; i < 10; i++) {
    const n = i < 6 ? 2 : i < 8 ? 4 : 6;
    await click("n" + n);
    await pick(p, i);
    await ready();
    await finish(n, false);
    await click("lobby");
  }
  assert.deepEqual(errors, []);
  console.log(
    "All ten CPU standalones, both doubles finales, forced ties, four-seat continue and reset passed.",
  );
} finally {
  await browser.close();
}
