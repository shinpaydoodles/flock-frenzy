import { tuning as cfg } from "./config.ts";
import { clamp, sweep } from "./core.ts";
import {
  feedback,
  roleOf,
  teamOf,
  type Game,
  type Def,
  type Team,
} from "./game.ts";
const results = (unit: string) => (g: Game, i: number) => {
  const v = teamOf(g, i).score;
  return { metric: v + " " + unit, order: [v] };
};
export const landing = (g: Game) =>
  sweep((g.t - g.stage * 4.5) * 1.12 + g.seq[g.stage] * 2);
export const toss: Def = {
  tracking: (g, i) => (roleOf(g, i) ? "lean" : "flap"),
  id: "egg-toss-doubles",
  format: "2v2",
  name: "Egg Toss Doubles",
  icon: "toss",
  time: 36,
  unit: "catches",
  goal: "Land the most eggs in your teammate’s nest.",
  pad: "Thrower presses to launch at the marker. Catcher drags or holds a key to lock the scanning nest.",
  cam: "Thrower flaps to launch. Catcher leans to position the nest.",
  role(g, i) {
    return roleOf(g, i) ? "Catcher" : "Thrower";
  },
  input(g, i, a) {
    const team = teamOf(g, i),
      r = roleOf(g, i);
    if (
      r === 0 &&
      a.kind === "pulse" &&
      team.launch < 0 &&
      g.t - g.stage * 4.5 < 3
    ) {
      feedback(g, i, "Toss");
      team.launch = g.t;
      team.landing = landing(g);
    }
    if (r === 1 && (a.kind === "aim" || a.kind === "pulse")) {
      team.x = a.x ?? 0.5 + 0.44 * Math.sin((g.t - g.stage * 4.5) * Math.PI);
      g.seats[i].bank = !!a.camera;
    }
  },
  step(g) {
    let stage = Math.min(7, Math.floor((g.t + 1e-8) / 4.5));
    if (stage !== g.stage) {
      g.stage = stage;
      g.team.forEach((t) => {
        t.launch = -1;
        t.caught = false;
        t.rotation = stage >= 4 ? 1 : 0;
        t.x = 0.5;
      });
      g.seats.forEach((s) => (s.bank = false));
    }
    g.team.forEach((t, j) => {
      const i = j * 2 + (t.rotation ? 0 : 1);
      if (!g.seats[i].bank && !g.seats[i].held)
        t.x = 0.5 + 0.44 * Math.sin((g.t - g.stage * 4.5) * Math.PI);
      if (t.launch >= 0 && !t.caught && g.t >= t.launch + 1) {
        const delta = Math.abs(t.x - t.landing);
        if (delta <= cfg.toss.radius) t.score++;
        feedback(
          g,
          i,
          delta <= cfg.toss.radius
            ? "Caught!"
            : delta < cfg.toss.radius * 1.5
              ? "So close"
              : "Dropped!",
        );
        t.caught = true;
      }
    });
    g.prompt =
      "Toss " +
      (stage + 1) +
      " of 8 · " +
      (stage === 4 && g.t - stage * 4.5 < 1
        ? "Swap roles!"
        : g.t - stage * 4.5 < 3
          ? "Throw and catch"
          : stage === 3 && g.t - stage * 4.5 >= 4
            ? "Swap thrower and catcher next"
            : "Landing");
  },
  result: results("catches"),
};
export function gateX(g: Game, gate: number) {
  return 0.31 + 0.38 * g.seq[gate];
}
function stroke(t: Team, side: number) {
  t.v += side === 2 ? 6 : 2;
  t.heading = clamp(
    t.heading + (side === 2 ? -t.heading * 0.65 : side === 0 ? 0.32 : -0.32),
    -0.85,
    0.85,
  );
}
export const canoe: Def = {
  tracking: "flap",
  id: "coop-canoe",
  format: "2v2",
  name: "Coop Canoe",
  icon: "canoe",
  time: cfg.canoe.seconds,
  unit: "gates",
  goal: "Paddle through six gates and cross the finish first.",
  pad: "Tap or press your assigned paddle. Stroke together for a straight boost.",
  cam: "Flap for your paddle. Match your partner’s timing to go straight.",
  role(g, i) {
    return i % 2 ? "Right paddle" : "Left paddle";
  },
  input(g, i, a) {
    if (a.kind !== "pulse") return;
    const t = teamOf(g, i),
      side = i % 2,
      other = 1 - side;
    if (t.finish) return;
    t.paddled[side] = g.t;
    if (t.last[side] >= 0) {
      stroke(t, side);
      feedback(g, i, "Splash");
      t.last[side] = -9;
    }
    if (t.last[other] >= 0 && g.t - t.last[other] <= 0.180001) {
      stroke(t, 2);
      feedback(g, i, "In sync!");
      feedback(g, i % 2 ? i - 1 : i + 1, "In sync!");
      t.last[other] = -9;
    } else t.last[side] = g.t;
  },
  step(g, dt) {
    for (const t of g.team) {
      if (t.finish) continue;
      for (let s = 0; s < 2; s++)
        if (t.last[s] >= 0 && g.t - t.last[s] > 0.18) {
          stroke(t, s);
          feedback(g, g.team.indexOf(t) * 2 + s, "Splash");
          t.last[s] = -9;
        }
      t.heading *= Math.exp(-0.7 * dt);
      t.v = clamp(t.v * Math.exp(-1.05 * dt), 0, 16);
      t.dist += (1.5 + t.v) * dt * Math.cos(t.heading);
      t.x += Math.sin(t.heading) * (0.25 + t.v * 0.025) * dt;
      if (t.x < 0.08 || t.x > 0.92) {
        t.x = clamp(t.x, 0.08, 0.92);
        t.v *= 0.55;
        t.heading *= -0.45;
      }
      if (t.gate < 6 && t.dist >= (t.gate + 1) * 10) {
        if (Math.abs(t.x - gateX(g, t.gate)) <= 0.19) t.gate++;
        else {
          t.dist = (t.gate + 1) * 10 - 2;
          t.heading = 0;
          t.v *= 0.4;
        }
      }
      if (t.gate === 6 && t.dist >= 70) t.finish = g.t;
    }
    if (g.team.every((t) => t.finish)) g.done = true;
  },
  result(g, i) {
    const t = teamOf(g, i);
    return {
      metric: t.finish
        ? t.finish.toFixed(2) + " s"
        : t.gate + "/6 · " + t.dist.toFixed(1) + " m",
      order: t.finish ? [1, -t.finish] : [0, t.gate, t.dist],
    };
  },
};
const drop = (t: Team, time: number) => {
  t.actor = 0;
  t.wait = time + cfg.relay.penalty;
  t.arrival = 0;
};
export const relay: Def = {
  tracking: "flap",
  id: "pass-the-egg",
  format: "3v3",
  name: "Pass the Egg",
  icon: "relay",
  time: cfg.relay.seconds,
  unit: "deliveries",
  goal: "Send each egg through all three stations.",
  pad: "Launcher presses to throw. Middle presses on arrival and again to throw. Anchor presses on arrival.",
  cam: "Launcher flaps to send. Middle flaps to catch then flaps again to send. Anchor flaps to deliver.",
  role(g, i) {
    return ["Launcher", "Middle", "Anchor"][roleOf(g, i)];
  },
  input(g, i, a) {
    if (a.kind !== "pulse") return;
    let t = teamOf(g, i),
      r = roleOf(g, i);
    if (g.t < t.wait || r !== [0, 1, 1, 2][t.actor]) return;
    if (t.actor === 0 || t.actor === 2) {
      t.arrival = g.t + cfg.relay.flight;
      t.actor++;
      return;
    }
    if (Math.abs(g.t - t.arrival) > 0.250001) {
      feedback(g, i, "Dropped!");
      drop(t, g.t);
      return;
    }
    if (t.actor === 1) {
      t.actor = 2;
      feedback(g, i, "Caught!");
    } else {
      t.score++;
      feedback(g, i, "Delivery!");
      t.actor = 0;
      t.rotation = (t.rotation + 1) % 3;
    }
  },
  step(g) {
    for (const t of g.team)
      if (
        (t.actor === 1 || t.actor === 3) &&
        g.t > t.arrival + cfg.relay.window
      ) {
        const r = t.actor === 1 ? 1 : 2;
        feedback(
          g,
          g.team.indexOf(t) * 3 + ((r - t.rotation + 3) % 3),
          "Dropped!",
        );
        drop(t, g.t);
      }
  },
  result: results("deliveries"),
};
export const band: Def = {
  tracking: "flap",
  id: "barnyard-band",
  format: "3v3",
  name: "Barnyard Band Battle",
  icon: "band",
  time: 21.6 + 0.22,
  unit: "music points",
  goal: "Hit your instrument’s notes as they reach the line.",
  pad: "Tap or press when your note meets the line. Complete a phrase together for a bonus.",
  cam: "Flap as your instrument’s note reaches the line.",
  role(g, i) {
    return ["Bucket drums", "Washtub bass", "Tin whistle"][i % 3];
  },
  init(g) {
    for (let p = 0; p < 4; p++)
      for (let r = 0; r < 3; r++)
        for (const b of [
          [0, 2, 4, 6],
          [1, 3, 5, 7],
          [0, 3, 4, 7],
        ][r])
          g.chart.push({
            phrase: p,
            role: r,
            time: (4 + p * 8 + b) * 0.6,
            hit: [-1, -1],
          });
  },
  input(g, i, a) {
    if (a.kind !== "pulse") return;
    const team = Math.floor(i / 3),
      t = g.t - g.offset;
    const notes = g.chart
      .filter(
        (n) =>
          n.role === i % 3 &&
          n.hit[team] === -1 &&
          Math.abs(n.time - t) <= 0.220001,
      )
      .sort((a, b) => Math.abs(a.time - t) - Math.abs(b.time - t));
    if (notes.length) {
      const note = notes[0],
        v = Math.abs(note.time - t) <= 0.100001 ? 2 : 1;
      feedback(g, i, v === 2 ? "Perfect" : "On beat");
      note.hit[team] = v;
      g.team[team].score += v;
      g.seats[i].score += v;
      if (
        g.chart
          .filter((n) => n.phrase === note.phrase)
          .every((n) => n.hit[team] > 0)
      ) {
        g.team[team].score += cfg.band.bonus;
        feedback(g, i, "Full phrase!");
      }
    } else feedback(g, i, "Off beat");
  },
  step(g) {
    for (const note of g.chart)
      if (g.t - g.offset > note.time + 0.22)
        for (let j = 0; j < 2; j++)
          if (note.hit[j] < 0) {
            note.hit[j] = 0;
            feedback(g, j * 3 + note.role, "Miss");
          }
    g.prompt =
      g.t < 2.4
        ? "Count in · " + (1 + Math.floor(g.t / 0.6))
        : "Phrase " +
          Math.min(4, 1 + Math.floor((g.t - 2.4) / 4.8)) +
          " of 4 · Hit the line";
  },
  result: results("music points"),
};
