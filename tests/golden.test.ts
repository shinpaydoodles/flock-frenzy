import test from "node:test";
import assert from "node:assert/strict";
import { GoldenGrain } from "../src/golden.ts";
import { Ledger, points } from "../src/core.ts";
import { matchBags } from "../src/catalog.ts";
const raw = (scores: number[]) =>
  scores.map((x) => ({ order: [x], metric: String(x) }));
function run(
  scores: number[],
  team: boolean,
  hit: (seat: number, cue: number, final: boolean) => number | null,
) {
  const g = new GoldenGrain(raw(scores), team, () => 0.42);
  let t = 0;
  const contests: number[][] = [];
  while (g.next(t)) {
    contests.push(g.participants);
    for (;;) {
      t = g.revealAt;
      for (const i of g.participants) {
        if (hit(i, g.cue, g.contest!.final) === -1) g.press(i, t - 50);
      }
      assert.equal(g.update(t), "cue");
      for (const i of [...scores.keys()].reverse()) {
        const delay = hit(i, g.cue, g.contest!.final);
        if (delay !== null) {
          g.press(i, t + Math.max(1, delay));
          g.press(i, t + 900);
        }
      }
      t += 2000;
      if (g.update(t) === "next") break;
    }
  }
  return { rows: g.rows, contests, pts: points(g.rows, team) };
}
test("precise raw ranks, unchanged first and independent second-place resolution", () => {
  assert.deepEqual(run([0.100000001, 0.1], false, () => null).contests, []);
  const r = run([6, 4, 4, 0], false, (i) => 300 - 100 * i);
  assert.deepEqual(r.contests, [[1, 2]]);
  assert.deepEqual(
    r.rows.map((row) => row.rawOrder),
    [[6], [4], [4], [0]],
  );
  assert.deepEqual(r.pts, [10, 8, 9, 7]);
  const ledger = new Ledger();
  ledger.record(0, r.rows, false, []);
  ledger.record(0, r.rows, false, []);
  assert.equal(ledger.total(1), r.pts[1]);
});
test("multiple places, six-way tie, only unresolved finalists, all misses terminate", () => {
  assert.deepEqual(run([5, 5, 2, 1, 1, 0], false, (i) => 100 + i).contests, [
    [0, 1],
    [3, 4],
  ]);
  assert.deepEqual(
    run([0, 0, 0, 0, 0, 0], false, (i) => (i < 2 ? 80 : 100 + i)).contests,
    [
      [0, 1, 2, 3, 4, 5],
      [0, 1],
    ],
  );
  const r = run([0, 0, 0, 0, 0, 0], false, () => null);
  assert.equal(r.contests.length, 2);
  assert.deepEqual(r.pts, Array(6).fill(7.5));
});
test("false start forfeits the cue, extra taps ignored; teams aggregate every seat", () => {
  assert.deepEqual(
    run([0, 0], false, (i, c) => (i === 0 && c === 1 ? -1 : i === 0 ? 10 : 500))
      .pts,
    [9, 10],
  );
  for (const n of [4, 6]) {
    const r = run(Array(n).fill(0), true, (i) => (i === 0 ? null : 100));
    assert.deepEqual(r.pts, [
      ...Array(n / 2).fill(9),
      ...Array(n / 2).fill(10),
    ]);
    assert.deepEqual(
      run(Array(n).fill(1), true, () => 120).pts,
      Array(n).fill(9.5),
    );
  }
});
test("registry bag yields every individual opener for all player counts", () => {
  for (let n = 2; n <= 6; n++) {
    const first = new Set();
    for (let seed = 0; seed < 64; seed++) {
      const a = matchBags(seed),
        b = matchBags(seed);
      for (let i = 0; i < 8; i++) {
        const draw = a.draw(n);
        assert.deepEqual(draw, b.draw(n));
        if (i === 0) first.add(draw[0]);
      }
    }
    assert.equal(first.size, 6);
  }
});
