import { seedBrowser } from "./enter.mjs";
import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import { enter, elect } from "./enter.mjs";
import { cameraFixture } from "./camera-fixture.mjs";
const browser = await chromium.launch({ channel: "chrome" });
try {
  for (const [seed, name] of [
    [1, "Greedy Gull"],
    [2, "Rice Peck"],
    [3, "Cloud Courier"],
  ]) {
    for (const mode of ["pads", "camera"]) {
      const p = await browser.newPage({ ignoreHTTPSErrors: true });
      await seedBrowser(p, seed);
      if (mode === "camera") await cameraFixture(p, 2);
      await p.goto(
        (process.env.BASE_URL || "http://localhost:4191") +
          "/?seed=" +
          seed +
          "&game=rice-peck",
      );
      await enter(p);
      const click = (a) => p.locator("[data-act=" + a + "]").click();
      await click("n2");
      await click(mode);
      await click("ready");
      if (mode === "camera") await p.locator("[data-act=vote-0]").waitFor();
      await elect(p, 2);
      await p.locator("[data-act=begin]").waitFor();
      const actual = await p.locator("main h1").innerText();
      console.log({ mode, seed, ready: actual });
      assert.equal(actual, name);

      if (mode === "camera") {
        await p.waitForTimeout(400);
        await p.evaluate((isRice) => {
          if (isRice) sim.dy = [0.1, 0.1];
          else sim.wing = [true, true];
        }, seed === 2);
        await p.waitForTimeout(400);
        await p.evaluate(() => {
          sim.dy = [0, 0];
          sim.wing = [false, false];
        });
      } else {
        await p.keyboard.press("a");
        await p.keyboard.press("s");
      }
      await click("practice");
      assert.equal(await p.locator("main h1").innerText(), name);
      await click("count");
      await p.locator("[data-act=pause]").waitFor();
      assert.equal(await p.locator("main h1").innerText(), name);
      await p.close();
    }
  }
} finally {
  await browser.close();
}
