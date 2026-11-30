import test from "node:test";
import assert from "node:assert/strict";
import { catalog } from "../src/catalog.ts";
import {
  create,
  advance,
  input,
  outcome,
  roleOf,
  type Action,
  type Game,
} from "../src/game.ts";
import { dive, hoop, paradeLength } from "../src/individual.ts";
import { gateX } from "../src/teams.ts";
import { points } from "../src/core.ts";
const game = (id: number) =>
  create(catalog[id], id, id < 6 ? 2 : id < 8 ? 4 : 6, 4512);
const step = (g: Game, dt: number) => advance(catalog[g.id], g, dt),
  run = (g: Game, sec: number) => {
    for (let k = 0; k < Math.ceil(sec * 60); k++) step(g, 1 / 60);
  };
function press(g: Game, i: number, a: Action = { kind: "pulse" }) {
  input(catalog[g.id], g, i, { kind: "up" });
  input(catalog[g.id], g, i, a);
}
test("all ten end, zero-input ties, terminal actions inert, seeded scores repeat", () => {
  for (let id = 0; id < 10; id++) {
    const g = game(id),
      h = game(id);
    run(g, 100);
    run(h, 100);
    assert.ok(g.done);
    const result = outcome(catalog[id], g);
    assert.deepEqual(result, outcome(catalog[id], h));
    assert.ok(points(result, id >= 6).every((p) => Math.abs(p - 9.5) < 1e-7));
    press(g, 0);
    assert.deepEqual(result, outcome(catalog[id], g));
  }
});
test("rice swept stroke collects nearest once and each seat advances independently", () => {
  const g = game(0),
    s = g.seats[0],
    old = [...g.seats[1].grains];
  const hit: Action = { kind: "peck", fromX: 0.1, fromY: 0.8, x: 0.92, y: 0.8 };
  press(g, 0, hit);
  input(catalog[0], g, 0, hit);
  assert.equal(s.score, 1);
  assert.deepEqual(old, g.seats[1].grains);
  press(g, 0, hit);
  assert.equal(s.score, 2);
  press(g, 0, { kind: "pulse", x: 0 });
  assert.equal(s.score, 2);
});
test("drop wins over checkpoint or finish, locks recovery, unfinished ranks by distance", () => {
  const g = game(1),
    s = g.seats[0];
  for (let k = 0; k < 2; k++) {
    Object.assign(s, { dist: 96, wobble: 90, check: 75 });
    press(g, 0);
    assert.equal(s.dist, 75);
    assert.equal(s.finish, 0);
    press(g, 0);
    assert.equal(s.dist, 75);
    run(g, 0.81);
  }
  s.dist = 96;
  press(g, 0);
  assert.ok(s.finish);
  assert.equal(points(outcome(catalog[1], g))[0], 10);
  g.seats[1].dist = 96;
  press(g, 1);
  step(g, 0.01);
  assert.ok(g.done);
});
test("cloud boundaries, missed then hit plane, all hoop centers reachable by pulse simulation", () => {
  const g = game(2),
    s = g.seats[0];
  run(g, 3.1);
  assert.equal(s.next, 1);
  assert.equal(s.score, 0);
  g.t = hoop(g, 1).time - 0.03;
  s.y = hoop(g, 1).y;
  s.v = 0;
  step(g, 0.09);
  assert.equal(s.score, 1);
  s.y = 0.081;
  press(g, 0);
  step(g, 0.1);
  assert.equal(s.y, 0.08);
  for (let seed = 0; seed < 20; seed++) {
    const h = create(catalog[2], 2, 2, seed);
    let last = -9;
    while (!h.done) {
      let b = h.seats[0],
        target = hoop(h, Math.min(11, b.next));
      if (h.t - last > 0.18 && b.y > target.y - 0.022 && b.v >= 0) {
        press(h, 0);
        last = h.t;
      }
      step(h, 1 / 60);
    }
    assert.equal(h.seats[0].score, 12);
  }
});
test("three census parades and equal under/over errors, isolated answer window", () => {
  const g = game(3);
  for (let i = 0; i < 3; i++) {
    press(g, 0);
    assert.equal(g.seats[0].guess, 0);
    run(g, paradeLength(g) + 0.02);
    let truth = g.animals[g.stage].filter(Boolean).length;
    for (let k = 0; k < truth + 1; k++) {
      press(g, 1);
      if (k < truth - 1) press(g, 0);
    }
    run(g, 7);
    press(g, 0);
    assert.equal(g.seats[0].score, i + 1);
    run(g, 2);
  }
  assert.equal(g.seats[1].score, 3);
  assert.ok(g.done);
});
test("gull decisions before, at and after dive; early banks and zero banks", () => {
  const g = game(4);
  g.t = 1.5;
  press(g, 0);
  press(g, 0);
  assert.equal(g.seats[0].score, 3);
  g.t = dive(g);
  press(g, 1);
  assert.equal(g.seats[1].score, 0);
  run(g, 100);
  assert.equal(g.seats[0].score, 3);
  const h = game(4);
  h.t = 1;
  press(h, 0);
  press(h, 1);
  assert.equal(h.seats[1].score, 2);
});
test("all poses correct, incorrect, stable evidence required", () => {
  const g = game(5);
  while (!g.done) {
    const s = g.stage;
    const t = g.t - 4 * s;
    if (t > 0.01 && t < 3) {
      input(catalog[5], g, 0, { kind: "pose", pose: g.seq[s] });
      input(catalog[5], g, 1, { kind: "pose", pose: t > 2.9 ? g.seq[s] : -1 });
    }
    step(g, 1 / 60);
  }
  assert.deepEqual(
    g.seats.map((x) => x.score),
    [5, 0],
  );
});
test("catcher can move at landing, cannot throw; missed launch and duties swap", () => {
  const g = game(6);
  press(g, 1);
  assert.equal(g.team[0].launch, -1);
  press(g, 0);
  run(g, 0.98);
  input(catalog[6], g, 1, { kind: "aim", x: g.team[0].landing });
  run(g, 0.05);
  assert.equal(g.team[0].score, 1);
  run(g, 2.1);
  press(g, 2);
  assert.equal(g.team[1].launch, -1);
  run(g, 15);
  assert.equal(roleOf(g, 0), 1);
  press(g, 1);
  assert.ok(g.team[0].launch > 0);
});
test("canoe pairs, turns, bank recovery, gate miss and finish", () => {
  const g = game(7),
    t = g.team[0];
  press(g, 0);
  run(g, 0.1);
  press(g, 1);
  assert.equal(t.heading, 0);
  assert.ok(t.v > 5);
  for (const s of [0, 1]) {
    t.heading = 0;
    press(g, s);
    run(g, 0.2);
    assert.ok(s ? t.heading < 0 : t.heading > 0);
  }
  Object.assign(t, { x: 0.94, heading: 0.8, dist: 9.99 });
  step(g, 0.04);
  assert.ok(t.x <= 0.92);
  assert.equal(t.gate, 0);
  assert.ok(t.dist < 10);
  for (let j = 0; j < 6; j++) {
    Object.assign(t, {
      dist: (j + 1) * 10 - 0.001,
      x: gateX(g, j),
      heading: 0,
    });
    step(g, 0.03);
  }
  t.dist = 70;
  step(g, 0.02);
  assert.ok(t.finish);
  assert.equal(points(outcome(catalog[7], g), true)[0], 10);
});
test("relay ignores non-actors, early drop penalty, three role rotations, timeout", () => {
  const g = game(8),
    t = g.team[0];
  press(g, 1);
  assert.equal(t.actor, 0);
  press(g, 0);
  press(g, 1);
  assert.ok(t.wait > 0);
  run(g, 1.1);
  for (let j = 0; j < 3; j++) {
    const actor = (r: number) => (r - t.rotation + 3) % 3;
    press(g, actor(0));
    run(g, 1);
    press(g, actor(1));
    assert.equal(t.actor, 2);
    press(g, actor(1));
    run(g, 1);
    press(g, actor(2));
    assert.equal(t.score, j + 1);
  }
  assert.equal(t.rotation, 0);
  press(g, 0);
  run(g, 1.3);
  assert.equal(t.actor, 0);
});
test("band nearest unique notes, all four phrase bonuses, miss and shared chart", () => {
  const g = game(9);
  press(g, 0);
  assert.equal(g.team[0].score, 0);
  for (const note of [...g.chart].sort((a, b) => a.time - b.time)) {
    g.t = note.time;
    for (const i of [note.role, note.role + 3]) {
      press(g, i);
      press(g, i);
    }
  }
  assert.deepEqual(
    g.team.map((t) => t.score),
    [108, 108],
  );
  const h = game(9);
  h.t = 2.56;
  press(h, 0);
  assert.equal(h.team[0].score, 1);
  run(h, 2);
  assert.ok(h.chart.some((n) => n.hit[1] === 0));
});

test("all ten raw comparators including rounded race ties and unfinished progress", () => {
  for (const [id, def] of catalog.entries()) {
    const g = game(id),
      team = !!def.format,
      opponents = team ? g.team : g.seats;
    const [a, b] = opponents;
    const awards = () => points(outcome(def, g), team);
    if (id === 1 || id === 7) {
      a.finish = 10.002;
      b.finish = 10.004;
      const rows = outcome(def, g);
      assert.equal(rows[0].metric, rows[team ? g.n / 2 : 1].metric);
      assert.equal(awards()[0], 10);
      a.finish = 0;
      assert.equal(awards()[0], 9);
      b.finish = 0;
      a.dist = 19;
      b.dist = 18;
      assert.equal(awards()[0], 10);
      if (id === 7) {
        g.team[1].gate++;
        assert.equal(awards()[0], 9);
      }
    } else {
      a.score = 0;
      b.score = 4;
      assert.equal(awards()[0], id === 3 ? 10 : 9, def.name);
    }
  }
});
