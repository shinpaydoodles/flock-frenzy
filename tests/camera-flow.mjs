import { enter, elect, pick } from "./enter.mjs";
import { chromium } from "playwright-core";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  channel: process.env.BROWSER_CHANNEL || "chrome",
  args: [
    "--use-fake-device-for-media-stream",
    "--use-fake-ui-for-media-stream",
  ],
});
try {
  const p = await browser.newPage({
    ignoreHTTPSErrors: !!process.env.TEST_TLS,
    viewport: { width: 1180, height: 820 },
  });
  await p.addInitScript(() => {
    window.fixture = { x: 0, y: 0, wing: false, lost: -1 };
    window.live = [];
    const media = navigator.mediaDevices.getUserMedia.bind(
      navigator.mediaDevices,
    );
    navigator.mediaDevices.getUserMedia = async (opts) => {
      let stream = await media(opts);
      live.push(stream);
      return stream;
    };
    const Real = Worker;
    window.Worker = class {
      constructor(url, options) {
        if (!String(url).includes("pose.worker")) return new Real(url, options);
      }
      terminate() {}
      postMessage(msg) {
        if (msg.kind === "init") {
          this.n = msg.count;
          queueMicrotask(() => this.onmessage({ data: { kind: "ready" } }));
          return;
        }
        msg.bitmap.close();
        let poses = [];
        for (let i = 0; i < this.n; i++) {
          if (i === fixture.lost) continue;
          let x = 1 - (i + 0.5) / this.n - fixture.x;
          let a = Array.from({ length: 33 }, () => ({
            x,
            y: 0.65,
            visibility: 1,
          }));
          a[0] = { x, y: 0.31 + fixture.y, visibility: 1 };
          for (const j of [11, 12, 15, 16]) {
            if (j >= 15) a[j].visibility = 0;
            a[j].x = x + (j % 2 ? 0.025 : -0.025);
            a[j].y = j <= 12 ? 0.51 : fixture.wing ? 0.4 : 0.68;
          }
          poses.push(a);
        }
        if (Math.floor(msg.t) % 2) poses.reverse();
        queueMicrotask(() =>
          this.onmessage({ data: { kind: "frame", t: msg.t, poses } }),
        );
      }
    };
  });
  await p.goto(
    (process.env.BASE_URL || "http://localhost:4173") + "/?game=rice-peck",
  );
  await enter(p);
  const act = (a) => p.click('[data-act="' + a + '"]');
  await act("n6");
  await act("camera");
  await pick(p, 0);
  const stage = async (text) =>
    p.waitForFunction(
      (text) =>
        Array.from(document.querySelectorAll(".pad small")).every(
          (el) => el.textContent === text,
        ),
      text,
      { timeout: 12000 },
    );
  const set = async (obj) =>
    p.evaluate((obj) => Object.assign(fixture, obj), obj);
  await p.waitForSelector("[data-act=vote-0]");
  await elect(p, 6);
  await stage("Dip and lift");
  await set({ y: 0.1 });
  await p.waitForTimeout(450);
  await set({ y: 0 });
  await stage("✓ Ready");
  await p.locator("[data-act=begin]").focus();
  await p.keyboard.press("Enter");
  await p.waitForSelector("[data-act=pause]");
  await p.waitForTimeout(450);
  await set({ y: 0.12 });
  await p.waitForTimeout(500);
  await set({ y: 0 });
  let stats = await p.locator(".pad small").allTextContents();
  assert.ok(
    stats.every((s) => s.includes("1 grains")),
    stats.join(" | "),
  );
  await set({ lost: 2 });
  await p.waitForSelector("[data-act=resume]");
  assert.match(await p.locator("main").innerText(), /P3/);
  await set({ lost: -1 });
  await p.waitForTimeout(650);
  await act("resume");
  await p.waitForSelector("[data-act=pause]");
  assert.deepEqual(await p.locator(".pad small").allTextContents(), stats);
  await p.evaluate(() =>
    live[0].getTracks()[0].dispatchEvent(new Event("ended")),
  );
  await p.waitForSelector("[data-act=fallback]");
  await act("fallback");
  assert.ok(
    await p.evaluate(() =>
      live.every((s) => s.getTracks().every((t) => t.readyState === "ended")),
    ),
  );
  for (let key of "asdjkl") await p.keyboard.press(key);
  await act("practice");
  assert.equal(await p.locator("h1").innerText(), "Rice Peck");
  assert.ok(
    (await p.locator(".pad small").allTextContents()).every((s) =>
      s.includes("0 grains"),
    ),
  );
  console.log(
    "Synthetic six-seat camera UI: calibration, six independent pecks, reversed detections, P3 loss/pause, neutral reacquisition, resume, ended stream and same-round fallback passed.",
  );
} finally {
  await browser.close();
}
