import assert from "node:assert/strict";
import { chromium } from "playwright-core";
import { enter, elect, pick, seedBrowser } from "./enter.mjs";

const browser = await chromium.launch({ channel: "chrome" });
try {
  const p = await browser.newPage({
    viewport: { width: 667, height: 375 },
    reducedMotion: "reduce",
    ignoreHTTPSErrors: true,
  });
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  await seedBrowser(p, 102);
  await p.addInitScript(() => {
    window.scoreEffects = 0;
    const startSound = OscillatorNode.prototype.start;
    OscillatorNode.prototype.start = function (...args) {
      window.scoreEffects++;
      return startSound.apply(this, args);
    };
    let now = performance.now(),
      frames = [];
    window.requestAnimationFrame = (fn) => frames.push(fn);
    Object.defineProperty(performance, "now", { value: () => now });
    Object.defineProperty(Event.prototype, "timeStamp", { get: () => now });
    window.advance = (seconds, selector) => {
      for (let i = 0; i < seconds * 40; i++) {
        now += 25;
        const batch = frames;
        frames = [];
        batch.forEach((fn) => fn(now));
        if (selector && document.querySelector(selector)) break;
      }
    };
  });
  await p.goto((process.env.BASE_URL || "http://localhost:4512") + "/");
  await enter(p);
  const click = (act) =>
    p.locator("[data-act=" + act + "]").evaluate((b) => {
      if (b.disabled) throw Error("Disabled " + b.dataset.act);
      b.click();
    });
  const step = (s, sel) => p.evaluate(([s, sel]) => advance(s, sel), [s, sel]);
  const rows = () =>
    p
      .locator(".stats tbody tr")
      .evaluateAll((rows) =>
        rows.map((r) => [
          Number(r.dataset.player),
          r.cells[0].textContent,
          Number(r.cells[r.cells.length - 1].textContent),
        ]),
      );
  async function ready(n) {
    await elect(p, n);
    for (const key of "asdjkl".slice(0, n)) await p.keyboard.press(key);
    await click("begin");
    await step(3.3);
  }
  async function grains(counts) {
    for (const [i, count] of counts.entries()) {
      const box = await p.locator('[data-seat="' + i + '"]').boundingBox();
      for (let j = 0; j < count; j++) {
        await p.mouse.click(box.x + box.width * 0.5, box.y + box.height / 2);
        await step(0.24);
      }
    }
  }
  const ranked = (totals, order = totals.map((_, i) => i)) =>
    order.map((seat, j) => [
      seat,
      ["1st", "2nd", "3rd", "4th", "5th", "6th"][j],
      totals[seat],
    ]);
  await click("n4");
  await click("ready");
  await ready(4);
  assert.equal(await p.locator("main h1").innerText(), "Rice Peck");
  await grains([1, 0, 0, 0]);
  await click("pause");
  await click("retry");
  await click("count");
  await step(3.3);
  await grains([8, 3, 2, 1]);
  await step(28, "tbody");
  assert.deepEqual(await rows(), ranked([10, 9, 8, 7]));
  assert.match(await p.locator("tbody tr").first().innerText(), /8 grains/);
  await click("next");
  await click("count");
  await step(3.3);
  for (let i = 0; i < 4; i++)
    for (let j = 0; j < i; j++) {
      await p.keyboard.press("asdj"[i]);
      await step(0.3);
    }
  await step(45, "tbody");
  assert.deepEqual(await rows(), ranked([17, 17, 17, 17], [3, 2, 1, 0]));
  await click("next");
  await click("count");
  await step(3.3);
  await step(40, "#gold-cue");
  for (let i = 0; i < 3; i++) {
    await step(14, ".gold-lit");
    await p.keyboard.press("a");
    await step(1.5);
  }
  assert.deepEqual(await rows(), [
    [0, "1st", 27],
    [1, "1st", 27],
    [2, "2nd", 26],
    [3, "2nd", 26],
  ]);
  assert.equal(await p.locator("td[rowspan='2']").count(), 2);
  await click("next");
  assert.deepEqual(await rows(), [
    [0, "1st", 27],
    [1, "1st", 27],
    [2, "3rd", 26],
    [3, "3rd", 26],
  ]);
  console.log(
    "Known-answer UI: 10/9/8/7, then 17/17/17/17, then 27/27/26/26. Final places 1/1/3/3.",
  );
  await click("lobby");
  for (const n of [2, 3, 4, 5, 6]) {
    await click("n" + n);
    await pick(p, 0);
    await ready(n);
    const counts = Array.from({ length: n }, (_, i) => n - i);
    if (n === 6) await p.locator("#mute").evaluate((b) => b.click());
    const effectsBefore = await p.evaluate(() => scoreEffects);
    await grains(counts);
    await step(28, "tbody");
    assert.deepEqual(await rows(), ranked(counts.map((_, i) => 10 - i)));
    if (n === 6) {
      const dimensions = await p.evaluate(() =>
        [...document.querySelectorAll("tbody tr,[data-act=next]")].map((el) => {
          const r = el.getBoundingClientRect();
          return [r.top, r.bottom, r.left, r.right];
        }),
      );
      assert.ok(
        dimensions.every(
          ([t, b, l, r]) => t >= 0 && b <= 375 && l >= 0 && r <= 667,
        ),
        JSON.stringify(dimensions),
      );
      assert.equal(
        await p.evaluate(() => scoreEffects),
        effectsBefore,
        "Muted input and score reveal",
      );
      const snapshot = await rows();
      await p.evaluate(() => {
        Object.defineProperty(document, "hidden", {
          value: true,
          configurable: true,
        });
        document.dispatchEvent(new Event("visibilitychange"));
        delete document.hidden;
        document.dispatchEvent(new Event("visibilitychange"));
      });
      await p.locator("#settings").evaluate((b) => b.click());
      await p
        .locator("dialog [data-act=close]")
        .first()
        .evaluate((b) => b.click());
      await step(180);
      assert.deepEqual(await rows(), snapshot);
    }
    await click("next");
    await click("lobby");
    assert.equal(await p.locator(".scores").count(), 0);
    assert.equal(
      await p.evaluate(
        () =>
          document
            .getAnimations()
            .filter((a) => a.animationName === "score-reveal").length,
      ),
      0,
    );
  }
  await click("n4");
  await pick(p, 0);
  await ready(4);
  await grains([3, 2, 2, 1]);
  await step(28, "#gold-cue");
  await step(4.7);
  await p.keyboard.down("s");
  await step(100, "tbody");
  await p.keyboard.up("s");
  assert.deepEqual(await rows(), [
    [0, "1st", 10],
    [1, "2nd", 8.5],
    [2, "2nd", 8.5],
    [3, "4th", 7],
  ]);
  assert.deepEqual(errors, []);
  console.log(
    "Standalone UI: exact awards for counts 2–6, all-miss tie for second, persistent results after Settings, six rows and Continue inside 667×375.",
  );
} finally {
  await browser.close();
}
