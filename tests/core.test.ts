import test from "node:test";
import assert from "node:assert/strict";
import { Ledger, points } from "../src/core.ts";
import { catalog, matchBags } from "../src/catalog.ts";
test("6/2/2 roster, 600 matches per count, unique and fair across refills", () => {
  assert.equal(catalog.length, 10);
  for (let n = 2; n <= 6; n++)
    for (let seed = 1; seed <= 6; seed++) {
      const bags = matchBags(seed),
        copy = matchBags(seed),
        stream: number[][] = [[], [], []];
      for (let m = 0; m < 100; m++) {
        const draw = bags.draw(n);
        assert.deepEqual(draw, copy.draw(n));
        assert.equal(new Set(draw).size, 3);
        assert.ok(draw[0] < 6 && draw[1] < 6);
        assert.ok(
          n === 4
            ? draw[2] >= 6 && draw[2] < 8
            : n === 6
              ? draw[2] >= 8
              : draw[2] < 6,
        );
        for (const id of draw) stream[id < 6 ? 0 : id < 8 ? 1 : 2].push(id);
      }
      for (const [i, list] of stream.entries()) {
        const size = i ? 2 : 6;
        for (let k = 0; k + size <= list.length; k += size) {
          assert.equal(new Set(list.slice(k, k + size)).size, size);
          if (k) assert.notEqual(list[k], list[k - 1]);
        }
      }
    }
});
test("placement, teams, fractional ties and exactly once awards", () => {
  const metric = (a: number[]) =>
    a.map((v) => ({ metric: String(v), order: [v] }));
  assert.deepEqual(points(metric([9, 4, 4, 0])).map(Math.round), [10, 5, 5, 0]);
  assert.deepEqual(points(metric([0, 0])), [5, 5]);
  assert.deepEqual(points(metric([1, 1, 0, 0]), true), [10, 10, 0, 0]);
  assert.deepEqual(points(metric([1, 1, 1, 1]), true), [5, 5, 5, 5]);
  const l = new Ledger();
  for (let id = 0; id < 3; id++) {
    l.record(id, metric([0, 0]), false, []);
    l.record(id, metric([99, 0]), false, []);
  }
  assert.equal(l.total(0), 15);
  assert.equal(l.total(1), 15);
});
