import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import { cameraFixture } from "./camera-fixture.mjs";
import { enter } from "./enter.mjs";

const base = process.env.BASE_URL || "http://localhost:4393";
const total = Number(process.argv[2] || 6),
  human = Number(process.argv[3] || 1);
const production = process.argv.includes("--production");
const browser = await chromium.launch({ channel: "chrome" });
try {
  const p = await browser.newPage();
  const errors = [];
  p.on("pageerror", (error) => errors.push(error.message));
  await cameraFixture(p, 1);
  await p.addInitScript(() => {
    localStorage.setItem(
      "flock-settings",
      JSON.stringify({ fill: true, humanCount: 1, debug: true, seed: 2 }),
    );
    localStorage.setItem("cpu-fill", "true");
    localStorage.setItem("primary-seat", "6");
  });
  await p.goto(base + "/?seed=2&lab=1&cpu=5&humans=1&game=rice-peck");
  await enter(p);
  const button = (a) => p.locator("[data-act=" + a + "]");
  await button("camera").click();
  await button("n" + total).click();
  if (!production) {
    await p.locator("#cpu-fill").check();
    await p.locator("#primary-seat").selectOption(String(human));
    assert.match(
      await p.locator(".lab").innerText(),
      new RegExp("P" + human + " Human"),
    );
  } else {
    assert.equal(
      await p.locator("#cpu-fill,#test-game,[data-act=n1],#force-tie").count(),
      0,
    );
  }
  await button("ready").click();
  if (production) {
    await p.waitForTimeout(3500);
    assert.equal(await p.evaluate(() => sim.requestedCount), 6);
    assert.equal(await button("begin").count(), 0);
    assert.equal(await button("vote-0").count(), 0);
    console.log(
      "Production required six tracked humans despite saved preferences and test query.",
    );
  } else {
    for (let round = 0; round < 3; round++) {
      await button("begin").waitFor();
      assert.equal(await p.evaluate(() => sim.requestedCount), 1);
      assert.match(
        await p.locator("main").innerText(),
        new RegExp("P" + human + " is your host", "i"),
      );
      assert.equal(
        await p.locator(".pad").filter({ hasText: "CPU" }).count(),
        total - 1,
      );
      const name = await p.locator("main h1").innerText();
      if (round === 0) {
        assert.equal(name, "Rice Peck");
        assert.equal(await button("begin").isEnabled(), false);
      }
      const gesture = async () => {
        await p.evaluate(() => {
          sim.dy[0] = 0;
          sim.wing[0] = false;
          sim.dx[0] = 0;
        });
        await p.waitForTimeout(400);
        await p.evaluate(() => {
          sim.dy[0] = 0.1;
          sim.wing[0] = true;
          sim.dx[0] = 0.03;
        });
        await p.waitForTimeout(450);
        await p.evaluate(() => {
          sim.dy[0] = 0;
          sim.wing[0] = false;
          sim.dx[0] = 0;
        });
        await p.waitForTimeout(450);
      };
      await gesture();
      await button("begin").click();
      await button("pause").waitFor();
      await gesture();
      if (round === 0) {
        await p.evaluate(() => {
          sim.dy[0] = 0.12;
        });
        await p.waitForTimeout(450);
        await p.evaluate(() => {
          sim.dy[0] = 0;
        });
        assert.match(
          await p
            .locator('[data-seat="' + (human - 1) + '"] small')
            .innerText(),
          /[1-9]\d* grains/,
        );
      }
      const deadline = Date.now() + 150000;
      while (!(await button("next").count()) && Date.now() < deadline) {
        if (await button("begin").count()) {
          await gesture();
          await button("begin").click();
        }
        await p.waitForTimeout(350);
      }
      assert.equal(
        await p.locator("tbody tr").count(),
        total,
        await p.locator("main").innerText(),
      );
      console.log(
        "P" + human,
        name,
        await p.locator("tbody tr td:last-child").allTextContents(),
      );
      await button("next").click();
    }
    assert.match(await p.locator("main").innerText(), /Final scoreboard/i);
  }
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
