import { elect } from "./enter.mjs";
import { chromium } from "playwright-core";
import assert from "node:assert/strict";
const base = process.env.BASE_URL || "http://localhost:4173",
  browser = await chromium.launch({ channel: "chrome" });
try {
  for (const mode of ["sound", "muted", "blocked"]) {
    const p = await browser.newPage({
      ignoreHTTPSErrors: !!process.env.TEST_TLS,
      viewport: {
        width: mode === "muted" ? 844 : 1280,
        height: mode === "muted" ? 390 : 800,
      },
    });
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    const requests = [];
    p.on("request", (r) => requests.push(r.url()));
    await p.addInitScript((mode) => {
      window.musicSources = [];
      const connect = AudioNode.prototype.connect;
      AudioNode.prototype.connect = function (...args) {
        if (this instanceof AudioBufferSourceNode) this.testGain = args[0];
        return connect.apply(this, args);
      };
      const start = AudioBufferSourceNode.prototype.start,
        resume = AudioContext.prototype.resume;
      window.deny = mode === "blocked";
      AudioContext.prototype.resume = function () {
        return window.deny
          ? Promise.reject(new Error("Playback denied by fixture"))
          : resume.call(this);
      };
      AudioBufferSourceNode.prototype.start = function (...args) {
        window.musicSources.push(this);
        return start.apply(this, args);
      };
    }, mode);
    const time = Date.now();
    await p.goto(base + "/");
    await p.locator(".opening").waitFor();
    assert.equal(await p.locator("[data-act=enter]").count(), 0);
    await p.locator("[data-act=enter]").waitFor();
    assert.ok(Date.now() - time >= 4900);
    assert.equal(await p.evaluate(() => musicSources.length), 0);
    assert.ok(
      requests.some((r) => r.endsWith("short-plingy-loop.wav")) &&
        !requests.some((r) => r.includes("/models/")),
    );
    if (mode === "muted") await p.click("[data-act=opening-mute]");
    if (mode === "sound") await p.screenshot({ path: "docs/qa/title.png" });
    await p.locator("[data-act=enter]").focus();
    await p.keyboard.press("Enter");
    await p.locator("[data-act=ready]").waitFor();
    if (mode === "muted") {
      assert.match(await p.locator("#mute").innerText(), /off/);
      assert.equal(await p.evaluate(() => musicSources.length), 0);
      await p.click("#mute");
    }
    if (mode === "blocked") {
      assert.match(await p.locator("#mute").innerText(), /Enable sound/);
      await p.evaluate(() => (window.deny = false));
      await p.click("#mute");
    }
    await p.waitForFunction(
      () =>
        musicSources.length === 1 &&
        musicSources[0].context.state === "running",
    );
    if (mode === "sound") {
      await p.evaluate(() => {
        Object.defineProperty(document, "hidden", {
          configurable: true,
          value: true,
        });
        document.dispatchEvent(new Event("visibilitychange"));
      });
      await p.waitForFunction(
        () => musicSources[0].context.state === "suspended",
      );
      await p.evaluate(() => {
        delete document.hidden;
        document.dispatchEvent(new Event("visibilitychange"));
      });
      await p.waitForFunction(
        () => musicSources[0].context.state === "running",
      );
    }
    await p.click("#lineup");
    await p.click("[data-act=filter-3v3]");
    assert.equal(await p.locator(".card").count(), 2);
    await p.locator('[data-card="9"]').click();
    await p.locator(".preview").waitFor();
    await p.click("[data-act=set-count]");
    await p.click("[data-act=single]");
    await elect(p, 6);
    await p.locator("[data-act=begin]").waitFor();
    for (const k of "asdjkl") await p.keyboard.press(k);
    await p.click("[data-act=practice]");
    assert.match(await p.locator("h1").innerText(), /Band Battle/);
    await p.click("[data-act=count]");
    await p.waitForSelector("[data-act=pause]");
    await p.waitForFunction(() => musicSources[0].testGain.gain.value < 0.001);
    await p.keyboard.press("a");
    if (mode === "muted") {
      const layout = await p
        .locator(".pad")
        .evaluateAll((els) =>
          els.map((el) => el.getBoundingClientRect().toJSON()),
        );
      assert.equal(layout.length, 6);
      assert.ok(
        layout.every(
          (r) =>
            r.x >= 0 && r.right <= 845 && r.height >= 44 && r.bottom <= 391,
        ),
      );
    }
    await p.click("[data-act=pause]");
    await p.click("[data-act=exit]");
    await p.click("[data-act=leave]");
    await p.click("#settings");
    assert.equal(await p.locator("input[type=range]").count(), 2);
    await p.click("[data-act=apply]");
    await p.click("#help");
    await p.locator("dialog [data-act=close]").first().click();
    assert.equal(await p.evaluate(() => musicSources.length), 1);
    const info = await p.evaluate(() => {
      const s = musicSources[0],
        a = s.buffer.getChannelData(0);
      return {
        loop: s.loop,
        seconds: s.buffer.duration,
        seam: Math.abs(a[0] - a[a.length - 1]),
        running: s.context.state,
      };
    });
    assert.ok(info.loop && info.seconds > 8 && info.seam < 0.0001);
    assert.deepEqual(errors, []);
    console.log(mode, info);
    await p.close();
  }
  const retry = await browser.newPage({
    ignoreHTTPSErrors: !!process.env.TEST_TLS,
  });
  await retry.route("**/assets/actors.svg", (r) => r.abort());
  await retry.goto(base + "/");
  await retry.locator("[data-act=load-title]").waitFor();
  assert.equal(await retry.locator("[data-act=enter]").count(), 0);
  await retry.unroute("**/assets/actors.svg");
  await retry.click("[data-act=load-title]");
  await retry.locator("[data-act=enter]").waitFor();
  await retry.close();
  console.log("Artwork failure and retry passed");
} finally {
  await browser.close();
}
