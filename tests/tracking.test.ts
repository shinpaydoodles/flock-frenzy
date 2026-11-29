import test from "node:test";
import assert from "node:assert/strict";
import { fit, newTrack, track, type Pose } from "../src/tracking.ts";
function skeleton(x: number, y = 0.3, wing = -1): Pose {
  let p = Array.from({ length: 33 }, () => ({
    x,
    y: y + 0.2,
    visibility: 0.95,
  }));
  p[0] = { x, y, visibility: 0.95 };
  for (let j of [11, 12, 15, 16]) {
    p[j].x = x + (j % 2 ? -0.02 : 0.02);
    p[j].y = j <= 12 ? 0.46 : 0.62;
  }
  if (wing >= 0) p[wing].y = 0.37;
  return p;
}
test("mirrored contain preserves letterbox and leftmost displayed seat after rotation", () => {
  assert.ok(fit({ x: 0.99, y: 0.5 }, 1280, 720, 1280, 720).x < 1 / 6);
  assert.deepEqual(fit({ x: 1, y: 0 }, 400, 800, 800, 400), { x: 0.375, y: 0 });
  assert.equal(fit({ x: 0.5, y: 0.5 }, 800, 400, 400, 800).y, 0.5);
});
test("six tracks survive result reordering, ambiguity, jitter, occlusion, neutral reacquisition and held wing", () => {
  let ss = Array.from({ length: 6 }, () => ({
    ...newTrack(),
    learned: new Set(["baseline", "dip", "flap"]),
    ny: 0.3,
    left: 0.025,
    right: 0.025,
    dip: 0.1,
    nx: 0,
  }));
  ss.forEach((s, i) => (s.nx = (i + 0.5) / 6));
  let events: string[] = [],
    t = 0;
  function frames(
    k: number,
    opt: {
      dip?: boolean;
      wing?: boolean;
      lost?: boolean;
      duplicate?: boolean;
    } = {},
  ) {
    for (let f = 0; f < k; f++) {
      t += 0.05;
      const p = ss.map((s, i) =>
        skeleton(
          s.nx,
          i === 2 && opt.dip ? 0.39 : 0.3 + (f % 2) * 0.0008,
          i === 3 && opt.wing ? 15 : -1,
        ),
      );
      if (opt.lost) p.splice(2, 1);
      if (opt.duplicate) p.push(skeleton(ss[0].nx + 0.003));
      track(
        ss,
        f % 2 ? p : p.reverse(),
        t,
        false,
        (i, k) => {
          if (k === "peck" || k === "pulse") events.push(i + k);
        },
        (i) => (i === 2 ? "dip" : "flap"),
      );
    }
  }
  frames(20);
  frames(20, { dip: true, wing: true });
  assert.deepEqual(events.sort(), ["2peck", "3pulse"]);
  frames(10, { lost: true, duplicate: true });
  assert.equal(ss[2].valid, false);
  assert.equal(ss[0].valid, false);
  frames(10, { dip: true });
  assert.equal(events.length, 2);
  frames(20);
  frames(12, { dip: true });
  assert.equal(events.filter((s) => s === "2peck").length, 2);
  assert.equal(ss[3].points[0].x, ss[3].nx);
});
test("seated neutral, dip, lean and wing complete; asymmetric poses follow mirrored screen", () => {
  let ss = [newTrack()],
    t = 0;
  let action = "dip";
  function frames(x: number, y: number, k: number, w = -1) {
    for (let i = 0; i < k; i++) {
      t += 0.05;
      track(
        ss,
        [skeleton(x, y, w)],
        t,
        true,
        () => {},
        () => action,
      );
    }
  }
  frames(0.5, 0.3, 26);
  frames(0.5, 0.34, 12);
  frames(0.5, 0.3, 12);
  action = "lean";
  frames(0.47, 0.3, 12);
  frames(0.5, 0.3, 12);
  frames(0.53, 0.3, 12);
  frames(0.5, 0.3, 12);
  action = "flap";
  frames(0.5, 0.3, 10, 15);
  assert.deepEqual([...ss[0].learned], ["baseline", "dip", "lean", "flap"]);
  frames(0.5, 0.3, 10, 15);
  assert.equal(ss[0].pose, 1);
  frames(0.5, 0.3, 10, 16);
  assert.equal(ss[0].pose, 2);
  frames(0.5, 0.34, 16);
  assert.equal(ss[0].pose, 4);
});

test("nose-only Rice Peck registers, verifies, rearms and scores a stroke after returning to neutral", () => {
  const s = newTrack();
  let t = 0,
    pecks = 0;
  const frame = (y: number, cal: boolean) => {
    t += 0.05;
    track(
      [s],
      [[{ x: 0.5, y, visibility: 1 }]],
      t,
      cal,
      (_, k) => {
        if (k === "peck") pecks++;
      },
      () => "dip",
    );
  };
  for (const y of [0.3, 0.38, 0.3]) for (let i = 0; i < 18; i++) frame(y, true);
  assert.ok(s.learned.has("dip") && s.valid);
  for (const y of [0.3, 0.4, 0.4, 0.3])
    for (let i = 0; i < 15; i++) frame(y, false);
  assert.equal(pecks, 1);
  assert.equal(s.requiredSince, -1);
});

test("Photo Flock uses the prompted wing and releases that requirement on a duck prompt", () => {
  const s = newTrack();
  let t = 0;
  const frames = (req: string, y: number, wing: number) => {
    for (let f = 0; f < 16; f++) {
      const pose = skeleton(0.5, y, wing);
      for (const wrist of [15, 16])
        if (wrist !== wing) pose[wrist].visibility = 0;
      t += 0.05;
      track(
        [s],
        [pose],
        t,
        true,
        () => {},
        () => req,
      );
    }
  };
  frames("pose1", 0.3, -1);
  frames("pose1", 0.3, 15);
  assert.ok(s.learned.has("pose1"));
  assert.equal(s.requiredSince, -1);
  frames("pose1", 0.3, -1);
  assert.ok(s.requiredSince >= 0);
  assert.ok(s.valid);
  frames("dip", 0.3, -1);
  frames("dip", 0.37, -1);
  frames("dip", 0.3, -1);
  assert.equal(s.requiredSince, -1);
  assert.ok(s.learned.has("dip"));
});
