import { enter, elect } from "./enter.mjs";
import { chromium } from "playwright-core";
import assert from "node:assert/strict";
const base = process.env.BASE_URL || "http://localhost:4173";
const browser = await chromium.launch({
  channel: process.env.BROWSER_CHANNEL || "chrome",
  args: [
    "--use-fake-device-for-media-stream",
    "--use-fake-ui-for-media-stream",
  ],
});
try {
  for (const scenario of [
    "working",
    "model",
    "busy",
    "absent",
    "denied",
    "video",
  ]) {
    const p = await browser.newPage({
      ignoreHTTPSErrors: !!process.env.TEST_TLS,
    });
    await p.addInitScript((scenario) => {
      window.streams = [];
      const native = navigator.mediaDevices.getUserMedia.bind(
        navigator.mediaDevices,
      );
      navigator.mediaDevices.getUserMedia = async (arg) => {
        if (arg.audio) throw Error("Audio requested");
        const code = {
          busy: "NotReadableError",
          absent: "NotFoundError",
          denied: "NotAllowedError",
        }[scenario];
        if (code) throw new DOMException(code, code);
        const s = await native(arg);
        window.streams.push(s);
        return s;
      };
      if (scenario === "video")
        HTMLMediaElement.prototype.play = async () => {
          throw new Error("Video playback failed");
        };
    }, scenario);
    if (scenario === "model") await p.route("**/*.task", (r) => r.abort());
    let errors = [];
    p.on("pageerror", (e) => errors.push(String(e)));
    const responses = [];
    p.on("response", (r) => {
      if (r.url().includes("/models/"))
        responses.push([
          r.url().split("/").pop(),
          r.status(),
          r.headers()["content-type"],
        ]);
    });
    await p.goto(base);
    await enter(p);
    await p.click("[data-act=camera]");
    await p.click("[data-act=ready]");
    const msg = p.locator("#status");
    if (scenario === "working") {
      await p.waitForFunction(
        () =>
          document
            .querySelector("#status")
            ?.textContent.includes("Face the screen"),
        null,
        { timeout: 60000 },
      );
      await p.waitForTimeout(1200);
      assert.ok(
        responses.some(
          (r) =>
            r[0].endsWith(".wasm") &&
            r[1] === 200 &&
            r[2].includes("application/wasm"),
        ),
      );
      assert.ok(responses.some((r) => r[0].endsWith(".task") && r[1] === 200));
      await p.evaluate(() =>
        streams[0].getTracks()[0].dispatchEvent(new Event("ended")),
      );
      assert.match(await msg.innerText(), /disconnected/);
      console.log("Local fake-device model and WASM", responses);
    } else
      await p.waitForFunction(() =>
        document.querySelector("#status")?.textContent.includes("unavailable"),
      );
    await p.click("[data-act=fallback]");
    assert.ok(
      await p.evaluate(() =>
        streams.every((s) =>
          s.getTracks().every((t) => t.readyState === "ended"),
        ),
      ),
    );
    await elect(p, 2);
    await p.keyboard.press("a");
    await p.keyboard.press("s");
    await p.click("[data-act=practice]");
    assert.equal(await p.locator("[data-act=count]").count(), 1);
    assert.deepEqual(errors, []);
    console.log(scenario, "→ playable fallback");
    await p.close();
  }
} finally {
  await browser.close();
}
