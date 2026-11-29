export async function enter(p) {
  await p.waitForFunction(
    () => !!document.querySelector("[data-act=enter]"),
    null,
    { polling: 50 },
  );
  await p.locator("[data-act=enter]").evaluate((b) => b.click());
}

// Exercise registration and one ballot per seat using shared-device controls.
export async function elect(p, n) {
  const registered = p.locator("[data-act=registered]");
  if (await registered.count()) await registered.evaluate((b) => b.click());
  const candidate = p.locator("[data-act=vote-0]");
  if (await candidate.count())
    for (let i = 0; i < n; i++) {
      await candidate.evaluate((b) => b.click());
      await candidate.evaluate((b) => b.click());
    }
}

export async function pick(p, index) {
  await p.locator("#lineup").evaluate((b) => b.click());
  await p.locator('[data-card="' + index + '"]').evaluate((b) => b.click());
  await p.locator("[data-act=single]").evaluate((b) => b.click());
}

// Control entropy in the browser harness without a seed override in the public game.
export async function seedBrowser(pageOrContext, seed) {
  await pageOrContext.addInitScript(seed => {
    const native = crypto.getRandomValues.bind(crypto);
    crypto.getRandomValues = values => values instanceof Uint32Array && values.length === 1
      ? (values[0] = seed, values) : native(values);
  }, seed);
}
