import { seedBrowser } from "./enter.mjs";
import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import { enter, elect } from "./enter.mjs";
import { cameraFixture } from "./camera-fixture.mjs";
const browser = await chromium.launch({ channel: "chrome" });
try {
  for (const [seed, name, n] of [
    [1, "Greedy Gull", 2],
    [2, "Rice Peck", 6],
    [3, "Cloud Courier", 3],
    [6, "Photo Flock", 4],
    [9, "Chicken Census", 5],
    [10, "Egg on a Spoon", 2],
  ]) {
    for (const mode of ["pads", "camera"]) {
      const p = await browser.newPage({ ignoreHTTPSErrors: true });
      await seedBrowser(p, seed);
      if (mode === "camera") await cameraFixture(p, n);
      await p.goto(
        (process.env.BASE_URL || "http://localhost:4191") +
          "/?seed=" +
          seed +
          "&game=rice-peck",
      );
      await enter(p);
      const click = (a) => p.locator("[data-act=" + a + "]").click();
      await click("n" + n);
      await click(mode);
      await click("ready");
      if (mode === "camera") await p.locator("[data-act=vote-0]").waitFor();
      await elect(p, n);
      await p.locator("[data-act=begin]").waitFor();
      const actual = await p.locator("main h1").innerText();
      console.log({ mode, seed, n, ready: actual });
      assert.equal(actual, name);

      if (mode === "camera") {
        await p.waitForTimeout(400);
        await p.evaluate((seed) => {
          const prompt = document.querySelector(".pad small").textContent;
          if (seed === 6)
            sim.pose = [
              "Raise both wings",
              "Raise your left wing",
              "Raise your right wing",
              "Spread both wings",
            ].indexOf(prompt);
          if (seed === 2 || prompt.includes("Dip")) sim.dy.fill(0.1);
          else sim.wing.fill(true);
        }, seed);
        await p.waitForTimeout(400);
        await p.evaluate(() => {
          sim.dy.fill(0);
          sim.wing.fill(false);
        });
      } else {
        for (const key of "asdjkl".slice(0, n)) await p.keyboard.press(key);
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
