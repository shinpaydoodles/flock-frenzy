import test from "node:test";
import assert from "node:assert/strict";
import { catalog } from "../src/catalog.ts";
import { advance, create, outcome, type Def } from "../src/game.ts";
import { cpuDriver } from "../src/solo.ts";

function simulate(id: number, seed: number) {
  const original = catalog[id];
  const n = original.format === "2v2" ? 4 : 6;
  const events: string[] = [];
  const def: Def = {
    ...original,
    input(game, seat, action) {
      assert.notEqual(seat, n - 1, "input on human seat");
      events.push([seat, game.t.toFixed(3), action.kind].join("/"));
      original.input?.(game, seat, action);
    },
  };
  const game = create(def, id, n, 23);
  const driver = cpuDriver(
    def,
    game,
    Array.from({ length: n - 1 }, (_, i) => i),
    seed,
  );
  while (!game.done) {
    driver();
    advance(def, game, 1 / 60);
  }
  assert.ok(events.length > 0);
  return { events, rows: outcome(def, game) };
}
test("seeded CPU actions exercise all ten simulations and never drive the human seat", () => {
  for (let id = 0; id < catalog.length; id++) {
    const result = simulate(id, 571);
    assert.deepEqual(simulate(id, 571), result);
    assert.notDeepEqual(simulate(id, 572).events, result.events);
  }
});
