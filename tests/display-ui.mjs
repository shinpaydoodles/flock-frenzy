import { enter } from "./enter.mjs";
import { chromium } from "playwright-core";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  channel: "chrome",
  args: [
    "--use-fake-device-for-media-stream",
    "--use-fake-ui-for-media-stream",
  ],
});
try {
  const p = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  await p.goto((process.env.BASE_URL || "http://localhost:4173") + "/?lab=1");
  await enter(p);
  await p.locator("#settings").click();
  await p.locator("#motion").check();
  await p.locator('[data-name="0"]').fill("Robin");
  await p.locator("[data-act=apply]").click();
  await p.locator("#settings").click();
  assert.equal(await p.locator('[data-name="0"]').inputValue(), "Robin");
  assert.ok(await p.locator("#motion").isChecked());
  await p.locator("[data-act=close]").click();
  await p.locator("#present").click();
  assert.ok(
    await p.getByRole("heading", { name: "Present to TV" }).isVisible(),
  );
  await p.locator("[data-display=current]").click();
  assert.equal(
    await p.locator("#maximize").getAttribute("aria-pressed"),
    "true",
  );
  await p.locator("#maximize").click();
  const widths = [];
  for (const n of [1, 2, 4, 6]) {
    await p.locator("[data-act=n" + n + "]").click();
    await p.locator("[data-act=camera]").click();
    await p.locator("[data-act=ready]").click();
    await p.waitForFunction(
      () =>
        document
          .querySelector("#status")
          ?.textContent.includes("Face the screen"),
      null,
      { timeout: 45000 },
    );
    const frame = await p.locator("canvas").evaluate((c) => ({
      width: c.clientWidth,
      height: c.clientHeight,
      ratio: parseFloat(
        c.parentElement.style.getPropertyValue("--camera-ratio"),
      ),
    }));
    assert.ok(
      Math.abs(frame.width / frame.height - frame.ratio) < 0.02,
      JSON.stringify(frame),
    );
    widths.push(frame.width);
    const padSize = await p.locator(".pads").boundingBox();
    assert.ok(Math.abs(padSize.width - frame.width) <= 5);
    await p.locator("[data-act=lobby]").click();
  }
  assert.ok(
    widths.every((w, i) => !i || w > widths[i - 1]),
    widths.join(","),
  );
  console.log(
    "Verified settings, HDMI presentation current-display path, maximize/restore, and camera/pad alignment. Frame widths for 1/2/4/6 seats:",
    widths,
  );
} finally {
  await browser.close();
}
