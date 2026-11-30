import { seedBrowser } from "./enter.mjs";
import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import { elect, pick } from "./enter.mjs";
const browser = await chromium.launch({ channel: "chrome" });
try {
  const p = await browser.newPage({ ignoreHTTPSErrors: true });
  await seedBrowser(p, 2);
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  await p.addInitScript(() => {
    const native = performance.now.bind(performance);
    let now = native(),
      frames = [];
    window.requestAnimationFrame = (fn) => (frames.push(fn), frames.length);
    Object.defineProperty(performance, "now", { value: () => now });
    Object.defineProperty(Event.prototype, "timeStamp", { get: () => now });
    window.advance = (seconds, until) => {
      for (let i = 0; i < seconds * 40; i++) {
        now += 25;
        const batch = frames;
        frames = [];
        batch.forEach((fn) => fn(now));
        if (until && document.querySelector(until)) break;
      }
    };
    window.music = [];
    window.effects = 0;
    const startEffect = OscillatorNode.prototype.start;
    OscillatorNode.prototype.start = function (...args) {
      window.effects++;
      return startEffect.apply(this, args);
    };
    const connect = AudioNode.prototype.connect;
    AudioNode.prototype.connect = function (...args) {
      if (this instanceof AudioBufferSourceNode) this.testBus = args[0];
      return connect.apply(this, args);
    };
    const start = AudioBufferSourceNode.prototype.start,
      stop = AudioBufferSourceNode.prototype.stop;
    AudioBufferSourceNode.prototype.start = function (...args) {
      window.music.push({
        seconds: this.buffer.duration,
        node: this,
        live: true,
      });
      return start.apply(this, args);
    };
    AudioBufferSourceNode.prototype.stop = function (...args) {
      window.music.find((s) => s.node === this).live = false;
      return stop.apply(this, args);
    };
  });
  await p.goto(
    (process.env.BASE_URL || "http://localhost:4191") +
      "/?seed=2&game=cloud-courier",
  );
  const button = (a) => p.locator("[data-act=" + a + "]");
  const click = (a) =>
    button(a).evaluate((b) => {
      assertEnabled(b);
      function assertEnabled(b) {
        if (b.disabled) throw Error("Disabled " + b.dataset.act);
      }
      b.click();
    });
  const step = (s, until) => p.evaluate(([s, u]) => advance(s, u), [s, until]);
  const music = async (seconds) =>
    p.waitForFunction(
      (sec) =>
        window.music.filter((x) => x.live).length === 1 &&
        Math.abs(window.music.find((x) => x.live).seconds - sec) < 0.02,
      seconds,
      { polling: 40 },
    );
  await button("enter").waitFor();
  await button("enter").focus();
  await p.keyboard.press("Enter");
  await music(8.406);
  await click("n2");
  await click("ready");
  await elect(p, 2);
  async function start() {
    for (const k of ["a", "s"]) await p.keyboard.press(k);
    await click("begin");
  }
  await start();
  await step(3.2);
  await music(15.238);
  const resultValues = () =>
    p
      .locator("tbody tr")
      .evaluateAll((rows) =>
        rows.map((r) => [
          r.cells[1].innerText,
          Number(r.cells[r.cells.length - 1].innerText),
        ]),
      );
  let testedSound = false;
  async function finishRound() {
    await step(100, "#gold-cue");
    await p.locator("#gold-cue").waitFor({ state: "attached" });
    await music(5.647);
    if (!testedSound) {
      testedSound = true;
      await p.locator("#mute").evaluate((b) => b.click());
      await p.waitForFunction(
        () => music.find((x) => x.live).node.testBus.gain.value < 0.01,
        null,
        { polling: 50 },
      );
      await p.locator("#mute").evaluate((b) => b.click());
      await p.waitForFunction(
        () => music.find((x) => x.live).node.testBus.gain.value > 0.03,
        null,
        { polling: 50 },
      );
      const count = await p.evaluate(() => music.length);
      await p.evaluate(() => {
        Object.defineProperty(document, "hidden", {
          value: true,
          configurable: true,
        });
        document.dispatchEvent(new Event("visibilitychange"));
        advance(12);
      });
      await p.waitForFunction(
        () => music.find((x) => x.live).node.context.state === "suspended",
        null,
        { polling: 40 },
      );
      await p.evaluate(() => {
        delete document.hidden;
        document.dispatchEvent(new Event("visibilitychange"));
        advance(0.05);
      });
      await p.waitForFunction(
        () => music.find((x) => x.live).node.context.state === "running",
        null,
        { polling: 40 },
      );
      assert.equal(await p.evaluate(() => music.length), count);
    }
    // A false start forfeits P2's first cue. P1 takes one valid hit on each cue.
    while (
      !(await p.locator("#gold-cue").textContent()).includes("Wait for gold")
    )
      await step(0.1);
    await p.keyboard.press("s");
    for (let i = 0; i < 3; i++) {
      await step(4, ".gold-lit");
      assert.ok(await p.locator(".gold-lit").count());
      await p.keyboard.press("a");
      await step(1.5);
    }
    await p.locator("tbody").waitFor();
    await music(15.238);
    await p.waitForFunction(()=>{
      const gain=music.find(s=>s.live).node.testBus.gain.value;
      return gain>0.04 && gain<0.10;
    },null,{polling:40});
  }
  async function full(already = 0) {
    for (let i = 0; i < 3; i++) {
      await finishRound();
      const vals = await resultValues();
      assert.equal(vals[0][1], already + 10 * (i + 1));
      await click("next");
      if (i < 2) {
        await click("count");
        await step(3.2);
        await music(15.238);
      }
    }
    await music(8.406);
  }
  // The help modal switches from active gameplay to the lobby score.
  await p.locator("#help").evaluate((b) => b.click());
  await music(8.406);
  await p
    .locator("dialog [data-act=close]")
    .first()
    .evaluate((b) => b.click());
  await click("resume");
  await step(3.2);
  await music(15.238);
  await full();
  await button("continue-match").evaluate((b) => {
    b.click();
    b.click();
  });
  await elect(p, 2);
  assert.match(await p.locator("main").innerText(), /Match 2/i);
  await start();
  await step(3.2);
  await full(30);
  await click("lobby");
  await click("standings");
  assert.match(await p.locator("dialog").innerText(), /60.0 points/);
  await p
    .locator("dialog [data-act=close]")
    .first()
    .evaluate((b) => b.click());
  await pick(p, 0);
  await start();
  await step(3.2);
  await finishRound();
  await click("next");
  assert.equal((await resultValues())[0][1], 10);
  await click("another");
  await click("back-lineup");
  await click("ready");
  await start();
  await step(3.2);
  await full(60);
  await click("reset-match");
  assert.ok(await p.locator("dialog").isVisible());
  await click("confirm-reset");
  assert.match(await p.locator("main").innerText(), /Match 1/i);
  await start();
  await step(3.2);
  await finishRound();
  assert.equal((await resultValues())[0][1], 10);
  await click("next");
  await click("count");
  await step(3.2);
  await finishRound();
  await click("next");
  await click("count");
  await step(3.2);
  await finishRound();
  await click("next");
  await click("lobby");
  await click("n3");
  await click("n2");
  await click("ready");
  await elect(p, 2);
  assert.match(await p.locator("main").innerText(), /Match 1/i);
  await click("lobby");
  async function standalone(count, game) {
    await click("n" + count);
    await pick(p, game);
    await elect(p, count);
    for (const k of "asdjkl".slice(0, count)) await p.keyboard.press(k);
    await click("begin");
    await step(3.2);
  }
  async function winCues(key) {
    for (let j = 0; j < 3; j++) {
      await step(14, ".gold-lit");
      await p.keyboard.press(key);
      await step(1.5);
    }
    await p.locator("tbody").waitFor();
  }
  await standalone(4, 0);
  for (const [seat, x] of [
    [0, 0.17],
    [0, 0.5],
    [1, 0.17],
    [2, 0.17],
  ]) {
    const box = await p
      .locator('main [data-seat="' + seat + '"]')
      .boundingBox();
    await p.mouse.click(box.x + box.width * x, box.y + box.height * 0.5);
    await step(0.3);
  }
  await step(30, "#gold-cue");
  assert.deepEqual(await p.locator(".grain-pad b").allTextContents(), [
    "P2",
    "P3",
  ]);
  await winCues("d");
  assert.deepEqual(
    (await resultValues()).map((r) => r[1]),
    [10, 9, 8, 7],
  );
  await click("next");
  await click("lobby");
  for (const [count, game] of [
    [4, 6],
    [6, 9],
  ]) {
    await standalone(count, game);
    if (game === 9) {
      await p.waitForFunction(
        () =>
          music
            .filter((x) => x.live)
            .every((x) => x.node.testBus.gain.value < 0.01),
        null,
        { polling: 40 },
      );
      await p.waitForTimeout(300);
      const before = await p.evaluate(() => effects);
      await step(1.3);
      assert.ok(
        (await p.evaluate(() => effects)) > before,
        "Band chart beats played",
      );
      await p.locator("#mute").evaluate((b) => b.click());
      const muted = await p.evaluate(() => effects);
      await step(2);
      assert.equal(await p.evaluate(() => effects), muted);
      await p.locator("#mute").evaluate((b) => b.click());
    }
    await step(80, "#gold-cue");
    assert.match(await p.locator("main").innerText(), /Team victory/);
    assert.equal(await p.locator(".grain-pad").count(), count);
    await winCues("asdjkl"[count - 1]);
    assert.deepEqual(
      (await resultValues()).map((r) => r[1]),
      [...Array(count / 2).fill(10), ...Array(count / 2).fill(9)],
    );
    await click("next");
    await click("lobby");
  }
  assert.deepEqual(errors, []);
  console.log(
    "Golden cue input, three music states, standalone isolation, double Continue, archived standings and confirmed score reset passed.",
  );
} finally {
  await browser.close();
}
