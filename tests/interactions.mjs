import { enter, elect, pick } from "./enter.mjs";
import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import fs from "node:fs";
const browser = await chromium.launch({
    channel: process.env.BROWSER_CHANNEL || "chrome",
  }),
  base = process.env.BASE_URL || "http://localhost:4173",
  ctx = await browser.newContext({
    ignoreHTTPSErrors: !!process.env.TEST_TLS,
    hasTouch: true,
    viewport: { width: 1440, height: 900 },
  });
try {
  const p = await ctx.newPage(),
    bad = [];
  p.on("response", (r) => {
    if (r.status() >= 400) bad.push(r.url());
  });
  await p.goto(base + "/");
  await enter(p);
  await p.click("#lineup");
  await p
    .locator(".card img")
    .evaluateAll((imgs) => Promise.all(imgs.map((img) => img.decode())));
  assert.equal(
    await p
      .locator(".card img")
      .evaluateAll(
        (imgs) => imgs.filter((i) => i.complete && i.naturalWidth > 0).length,
      ),
    10,
  );
  await p.click("[data-act=back-lineup]");
  fs.mkdirSync("docs/qa", { recursive: true });
  await p.screenshot({ path: "docs/qa/lobby.png" });
  await p.goto(base + "/?game=rice-peck");
  await enter(p);
  await p.click("#settings");
  await p.locator('[data-name="0"]').fill("Clover");
  await p.locator('[data-key="0"]').fill("q");
  await p.locator("#motion").check();
  await p.click("[data-act=apply]");
  await p.click("#mute");
  await pick(p, 0);
  await elect(p, 2);
  await p.click("[data-act=rollover]");
  for (let k of ["q", "s"]) await p.keyboard.down(k);
  for (let k of ["q", "s"]) await p.keyboard.up(k);
  await p.click("[data-act=rollover]");
  assert.match(await p.locator("#status").innerText(), /2 keys registered/);
  await p.click("[data-act=practice]");
  await p.click("[data-act=count]");
  await p.waitForSelector("[data-act=pause]");
  await ctx.setOffline(true);
  const cd = await ctx.newCDPSession(p),
    bounds = await p.locator("main canvas").boundingBox(),
    x = bounds.x + bounds.width * 0.25,
    y = bounds.y + bounds.height * 0.76;
  const touch = async (type, touchPoints = []) =>
    cd.send("Input.dispatchTouchEvent", { type, touchPoints });
  await touch("touchStart", [{ x, y, id: 0 }]);
  await touch("touchCancel");
  await p.waitForTimeout(250);
  await touch("touchStart", [{ x, y, id: 1 }]);
  await touch("touchEnd");
  assert.match(await p.locator(".pad small").first().innerText(), /2 grains/);
  await p.screenshot({ path: "docs/qa/rice-peck.png" });
  await p.evaluate(() => {
    Object.defineProperty(document, "hidden", {
      configurable: true,
      value: true,
    });
    document.dispatchEvent(new Event("visibilitychange"));
    delete document.hidden;
  });
  await p.waitForSelector("[data-act=resume]");
  await p.click("[data-act=resume]");
  await p.waitForSelector("[data-act=pause]");
  assert.match(await p.locator(".pad small").first().innerText(), /2 grains/);
  await ctx.setOffline(false);
  await p.goto(base + "/?game=photo-flock");
  await enter(p);
  await pick(p, 5);
  await elect(p, 2);
  await p.keyboard.press("q");
  await p.keyboard.press("s");
  await p.click("[data-act=practice]");
  await p.click("[data-act=count]");
  await p.waitForSelector("[data-act=pause]");
  for (let i = 0; i < 2; i++) {
    await p.selectOption('[data-pose="0"]', String(i + 1));
    assert.match(
      await p.locator(".pad small").first().innerText(),
      i ? /Right wing up/ : /Left wing up/,
    );
  }
  await p.setViewportSize({ width: 844, height: 390 });
  assert.ok(await p.locator("main .stage").isVisible());
  assert.deepEqual(bad, []);
  console.log(
    "Offline gameplay, pointer cancellation/rearm, key remap and rollover, mute, reduced motion, hide/resume, direct left/right pose selection and landscape resize passed.",
  );
} finally {
  await browser.close();
}
