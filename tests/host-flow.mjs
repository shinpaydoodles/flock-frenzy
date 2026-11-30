import { cameraFixture } from "./camera-fixture.mjs";
import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import { enter, elect } from "./enter.mjs";
const browser = await chromium.launch({
  channel: "chrome",
  args: [
    "--use-fake-device-for-media-stream",
    "--use-fake-ui-for-media-stream",
  ],
});
const base = process.env.BASE_URL || "http://localhost:4173";
async function scenario(game, n, failHand = false) {
  const p = await browser.newPage({
    viewport: { width: 1200, height: 850 },
    ignoreHTTPSErrors: !!process.env.TEST_TLS,
  });
  const errors = [];
  p.on("pageerror", (e) => errors.push(String(e)));
  await cameraFixture(p, n, failHand);
  const set = async (k, v) => p.evaluate(([k, v]) => (sim[k] = v), [k, v]);
  const click = (a) => p.locator("[data-act=" + a + "]").click();
  const nod = async (i) => {
    let y = Array(n).fill(0);
    y[i] = 0.09;
    await set("dy", y);
    await p.waitForTimeout(350);
    await set("dy", Array(n).fill(0));
    await p.waitForTimeout(350);
  };
  try {
    await p.goto(base + "/");
    await enter(p);
    await click("n" + n);
    await click("camera");
    await p.locator("#lineup").click();
    const card = { "rice-peck": 0, "egg-spoon": 1, "egg-toss-doubles": 6 }[
      game
    ];
    await p.locator('[data-card="' + card + '"]').click();
    await click("single");
    await p.locator("[data-act=vote-0]").waitFor();
    if (game === "rice-peck" && n === 2) {
      await nod(1);
      assert.match(await p.locator("main h2").innerText(), /P1/);
      assert.equal(await p.locator("[data-act^=vote-].primary").count(), 0);
      await p.waitForFunction(() =>
        document
          .querySelector("[data-act=vote-0]")
          .classList.contains("vote-highlight"),
      );
      await nod(0);
      const selected = await p
        .locator("[data-act^=vote-].primary")
        .getAttribute("data-act");
      await nod(0);
      await p.locator("main h2").filter({ hasText: "P2" }).waitFor();
      await click(selected);
      await click(selected);
      const host = Number(selected.slice(5));
      await p.waitForFunction(() =>
        [...document.querySelectorAll(".pad small")].every((el) =>
          el.textContent.includes("Dip and lift"),
        ),
      );
      await nod(0);
      await nod(1);
      await p.waitForFunction(
        () => !document.querySelector("[data-act=begin]").disabled,
      );
      await set("owner", 1 - host);
      await set("point", true);
      await p.waitForTimeout(1050);
      assert.ok(await p.locator(".host-cursor").isHidden());
      await set("owner", host);
      await p.locator(".host-cursor").waitFor();
      await p.waitForTimeout(250);
      await set("point", false);
      await p.waitForTimeout(850);
      assert.equal(await p.evaluate(() => sim.clicks), 0);
      await set("point", true);
      await p.locator("#countdown").waitFor();
      await set("point", false);
      assert.equal(await p.evaluate(() => sim.liveHands), 0);
      assert.equal(await p.evaluate(() => sim.clicks), 1);
    } else {
      await elect(p, n);
      await p.locator("[data-act=begin]").waitFor();
      if (game === "egg-spoon") {
        await set("wing", [true, false]);
        await p.waitForTimeout(250);
        await set("wing", [false, false]);
        await p.waitForTimeout(450);
        assert.match(
          await p.locator(".pad small").first().innerText(),
          /Ready/,
        );
        assert.ok(await p.locator("[data-act=begin]").isDisabled());
        await set("wing", [false, true]);
        await p.waitForTimeout(250);
        await set("wing", [false, false]);
      } else if (game === "egg-toss-doubles") {
        await set("wing", [true, false, true, false]);
        await set("dx", [0, 0.026, 0, 0.026]);
        await p.waitForTimeout(400);
        await set("wing", Array(n).fill(false));
        await set("dx", Array(n).fill(0));
        await p.waitForTimeout(400);
        assert.match(
          await p.locator(".pad small").nth(1).innerText(),
          /Catcher.*Ready/,
        );
        await p.waitForFunction(() => sim.loadedHand === true);
      } else {
        await p.waitForFunction(() =>
          [...document.querySelectorAll(".pad small")].every((el) =>
            el.textContent.includes("Dip and lift"),
          ),
        );
        await set("dy", Array(n).fill(0.1));
        await p.waitForTimeout(400);
        await set("dy", Array(n).fill(0));
      }
      await p.waitForFunction(
        () => !document.querySelector("[data-act=begin]").disabled,
      );
      await p.locator("[data-act=begin]").focus();
      await p.keyboard.press("Enter");
    }
    await p.locator("[data-act=pause]").waitFor();
    assert.equal(await p.evaluate(() => sim.liveHands), 0);
    if (game === "rice-peck") {
      await p.waitForTimeout(450);
      await set("dy", Array(n).fill(0.12));
      await p.waitForTimeout(450);
      await set("dy", Array(n).fill(0));
      assert.ok(
        (await p.locator(".pad small").allTextContents()).every((s) =>
          s.includes("1 grains"),
        ),
      );
      await p.locator(".gold-lit").first().waitFor({ timeout: 36000 });
      if (n === 6) await set("lost", 5);
      await set("dy", Array(n).fill(0.12));
      await p.waitForTimeout(370);
      assert.match(
        await p.locator(".grain-pad small").first().innerText(),
        /ms/,
      );
      await set("dy", Array(n).fill(0));
      await set("lost", -1);
      await p.locator("tbody").waitFor({ timeout: 45000 });
      if (n === 2) {
        await set("target", "next");
        await set("point", true);
        await p.locator("[data-act=again]").waitFor();
        await p.waitForTimeout(950);
        assert.equal(await p.evaluate(() => sim.nextClicks), 1);
        await set("point", false);
      } else await click("next");
      await click("again");
      await p.waitForFunction(
        () => document.querySelector("[data-act=begin]")?.disabled === false,
      );
      assert.equal(await p.locator("[data-act^=vote-]").count(), 0);
    } else if (game === "egg-toss-doubles") {
      assert.ok(
        await p.evaluate(() => sim.loadedHand),
        "Production hand model initialized in a real worker",
      );
      await p.locator("[data-act=begin]").waitFor({ timeout: 24000 });
      assert.match(
        await p.locator(".pad small").first().innerText(),
        /Catcher/,
      );
      await set("wing", [false, true, false, true]);
      await set("dx", [0.026, 0, 0.026, 0]);
      await p.waitForTimeout(450);
      await set("wing", Array(n).fill(false));
      await set("dx", Array(n).fill(0));
      await p.waitForTimeout(350);
      await click("begin");
      await p.locator("[data-act=pause]").waitFor();
      assert.match(
        await p.locator(".pad small").first().innerText(),
        /Catcher/,
      );
    } else if (game === "egg-spoon") {
      await set("lost", 0);
      await p.locator("[data-act=new-host]").waitFor();
      await click("new-host");
      await click("vote-1");
      await click("vote-1");
      await p.locator("[data-act=resume]").waitFor();
    }
    assert.deepEqual(errors, []);
    console.log(
      game,
      n,
      "passed",
      failHand ? "with unavailable hand tracker" : "",
    );
  } catch (error) {
    throw new Error(
      game + " with " + n + " seats: " + (await p.locator("main").innerText()),
      { cause: error },
    );
  } finally {
    await p.close();
  }
}
async function splitVote() {
  const p = await browser.newPage({
    hasTouch: true,
    ignoreHTTPSErrors: !!process.env.TEST_TLS,
  });
  let requests = 0;
  p.on("request", (r) => {
    if (r.url().includes("/models/")) requests++;
  });
  await p.goto(base + "/");
  await enter(p);
  await p.locator("[data-act=n2]").tap();
  await p.locator("[data-act=ready]").tap();
  await p.locator("[data-act=registered]").tap();
  for (let round = 0; round < 2; round++) {
    for (let i = 0; i < 2; i++) {
      await p.locator("[data-act=vote-" + i + "]").tap();
      await p.keyboard.press(i ? "s" : "a");
    }
    if (!round)
      assert.match(await p.locator("main").innerText(), /Host runoff/i);
  }
  assert.match(
    await p.locator("main").innerText(),
    /Runoff tied.*P[12] is your host/i,
  );
  assert.equal(requests, 0);
  await p.close();
  console.log(
    "Touch and keyboard split ballot, runoff, random tie resolution, zero camera requests",
  );
}
try {
  await splitVote();
  for (const [game, n, fail] of [
    ["rice-peck", 2, false],
    ["rice-peck", 6, true],
    ["egg-spoon", 2, true],
    ["egg-toss-doubles", 4, false],
  ])
    await scenario(game, n, fail);
} finally {
  await browser.close();
}
