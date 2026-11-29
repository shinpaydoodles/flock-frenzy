import test from "node:test";
import assert from "node:assert/strict";
import { Ballot, cursorPoint, Dwell } from "../src/host.ts";
import type { Point } from "../src/tracking.ts";

test("a split ballot gets exactly one runoff, then draws only from tied candidates", () => {
  const b = new Ballot([0, 1, 2, 3], () => 0.75);
  for (const candidate of [1, 1, 3, 3]) {
    b.selected = candidate;
    b.confirm();
  }
  assert.deepEqual(b.choices, [1, 3]);
  assert.equal(b.voter, 0);
  assert.equal(b.winner, -1);
  for (const candidate of [1, 3, 1, 3]) {
    b.selected = candidate;
    b.confirm();
  }
  assert.equal(b.winner, 3);
  assert.ok(b.randomTie);
});
test("edge seats reach both menu corners; foreign or ambiguous wrists cannot point", () => {
  for (const host of [0, 5])
    for (const edge of [0, 1]) {
      const x = (host + (edge ? 0.84 : 0.16)) / 6,
        y = edge ? 0.7 : 0.1;
      const hand = Array.from({ length: 21 }, () => ({ x, y: y + 0.08 }));
      for (const t of [8, 12]) {
        hand[t].y = y;
        hand[t - 2].y = y + 0.05;
      }
      for (const t of [16, 20]) hand[t - 2].y = y + 0.04;
      const bodies: Point[][] = Array.from({ length: 6 }, () => []);
      bodies[host][0] = { x, y: 0.31 };
      bodies[host][15] = { ...hand[0], visibility: 1 };
      assert.deepEqual(cursorPoint(hand, bodies, host, 1.77), {
        x: edge,
        y: edge,
      });
      bodies[5 - host][16] = { ...hand[0], visibility: 1 };
      assert.equal(cursorPoint(hand, bodies, host, 1.77), undefined);
      assert.equal(cursorPoint(hand, bodies, 5 - host, 1.77), undefined);
      hand[20].y = y;
      assert.equal(cursorPoint(hand, bodies, host, 1.77), undefined);
    }
});
test("dwell resets on loss, fires once, and cannot click through a screen", () => {
  let clicks = 0;
  const button = {
    click() {
      clicks++;
    },
  } as unknown as Element;
  const d = new Dwell();
  d.sample(button, 0);
  d.sample(null, 600);
  d.sample(button, 700);
  d.sample(button, 1400);
  assert.equal(clicks, 0);
  d.sample(button, 1450);
  d.sample(button, 3000);
  assert.equal(clicks, 1);
  d.reset(true);
  d.sample(button, 4000);
  d.sample(button, 5000);
  assert.equal(clicks, 1);
  d.sample(null, 5100);
  d.sample(button, 5200);
  d.sample(button, 5950);
  assert.equal(clicks, 2);
});
