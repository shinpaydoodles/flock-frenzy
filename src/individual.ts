import { tuning as cfg } from "./config.ts";
import { clamp } from "./core.ts";
import { feedback, poses, type Def, type Game } from "./game.ts";
export const egg: Def = {
  tracking: "flap",
  id: "egg-spoon",
  name: "Egg on a Spoon",
  icon: "egg",
  time: cfg.spoon.seconds,
  unit: "units",
  goal: "Reach the finish first with your egg intact.",
  pad: "Tap or press to step. Let the wobble settle between bursts.",
  cam: "Lift and lower a wing to step. Rest to steady the egg.",
  input(g, i, a) {
    const s = g.seats[i];
    if (a.kind !== "pulse" || s.finish || g.t < s.wait) return;
    s.wobble += cfg.spoon.wobble;
    if (s.wobble >= cfg.spoon.dropAt) {
      s.dist = s.check;
      s.wobble = 0;
      s.wait = g.t + cfg.spoon.recovery;
      feedback(g, i, "Crack!");
      return;
    }
    feedback(g, i, s.wobble >= 75 ? "Wobble!" : "Step");
    s.dist = Math.min(s.dist + cfg.spoon.step, cfg.spoon.distance);
    s.check = cfg.spoon.checkpoint * Math.floor(s.dist / cfg.spoon.checkpoint);
    if (s.dist === 100) s.finish = g.t || 0.00001;
  },
  step(g, dt) {
    g.seats.forEach(
      (s) => (s.wobble = Math.max(0, s.wobble - cfg.spoon.decay * dt)),
    );
    if (g.seats.every((s) => s.finish)) g.done = true;
  },
  result(g, i) {
    const s = g.seats[i];
    return {
      metric: s.finish ? s.finish.toFixed(2) + " s" : s.dist + " units",
      order: s.finish ? [1, -s.finish] : [0, s.dist],
    };
  },
};
export function hoop(g: Game, j: number) {
  return {
    time: cfg.cloud.first + j * cfg.cloud.spacing,
    y: 0.36 + g.seq[j] * 0.28,
    r: cfg.cloud.radius,
  };
}
export const cloud: Def = {
  tracking: "flap",
  id: "cloud-courier",
  name: "Cloud Courier",
  icon: "cloud",
  time: cfg.cloud.seconds,
  unit: "hoops",
  goal: "Fly through the most mail hoops.",
  pad: "Tap or press for lift. Let gravity bring your bird down.",
  cam: "Lift and lower a wing for each upward boost.",
  input(g, i, a) {
    if (a.kind === "pulse") {
      g.seats[i].v = -cfg.cloud.lift;
      feedback(g, i, "Lift");
    }
  },
  step(g, dt) {
    for (const s of g.seats) {
      const before = s.y,
        prior = g.t - dt;
      s.y = clamp(
        s.y + s.v * dt + cfg.cloud.gravity * 0.5 * dt * dt,
        0.08,
        0.92,
      );
      s.v += cfg.cloud.gravity * dt;
      if (s.y === 0.08 || s.y === 0.92) s.v = 0;
      while (s.next < cfg.cloud.hoops && g.t >= hoop(g, s.next).time) {
        const h = hoop(g, s.next++);
        const y = before + (s.y - before) * clamp((h.time - prior) / dt);
        if (Math.abs(y - h.y) <= h.r) {
          s.score++;
          feedback(g, g.seats.indexOf(s), "Delivered!");
        } else
          feedback(
            g,
            g.seats.indexOf(s),
            Math.abs(y - h.y) < h.r + 0.055 ? "So close" : "Miss",
          );
      }
    }
  },
};
export function paradeLength(g: Game) {
  return (
    cfg.census.crossing + (g.animals[g.stage].length - 1) * cfg.census.spacing
  );
}
export const census: Def = {
  tracking: "flap",
  id: "chicken-census",
  name: "Chicken Census",
  icon: "census",
  time: 90,
  unit: "error",
  goal: "Count only the chickens. Lowest total error wins.",
  pad: "Watch the parade. When the door closes, tap or press once per chicken.",
  cam: "Watch first. During the answer window, flap once per chicken.",
  init(g) {
    let j = 0;
    g.animals = [3, 5, 6].map((lo, k) => {
      const count = lo + Math.floor(g.seq[j++] * (k === 2 ? 4 : 3)),
        ducks = 1 + Math.floor(g.seq[j++] * 4),
        a = Array.from({ length: count + ducks }, (_, i) => i < count);
      for (let i = a.length - 1; i > 0; i--) {
        const q = Math.floor(g.seq[j++] * (i + 1));
        [a[i], a[q]] = [a[q], a[i]];
      }
      return a;
    });
    g.phase = "watch";
    g.team[0].wait = 0;
    g.limit = g.animals.reduce(
      (s, a) =>
        s +
        cfg.census.crossing +
        (a.length - 1) * cfg.census.spacing +
        cfg.census.answer +
        cfg.census.reveal,
      0,
    );
    g.prompt = "Parade 1 of 3 · Count the chickens";
  },
  input(g, i, a) {
    if (a.kind === "pulse" && g.phase === "answer") {
      g.seats[i].guess++;
      feedback(g, i, "Counted");
    }
  },
  step(g) {
    let t = g.t - g.team[0].wait,
      p = paradeLength(g),
      truth = g.animals[g.stage].filter(Boolean).length;
    if (t >= p + cfg.census.answer + cfg.census.reveal - 1e-8) {
      if (g.stage === 2) {
        g.done = true;
        return;
      }
      g.stage++;
      g.team[0].wait += p + cfg.census.answer + cfg.census.reveal;
      g.phase = "watch";
      g.seats.forEach((s) => (s.guess = 0));
      g.prompt = "Parade " + (g.stage + 1) + " of 3 · Watch the barn";
    } else if (t >= p + cfg.census.answer && g.phase === "answer") {
      g.phase = "reveal";
      for (const s of g.seats) s.score += Math.abs(s.guess - truth);
      g.prompt = truth + " chickens · Check your guess";
    } else if (t >= p && t < p + cfg.census.answer) {
      if (g.phase !== "answer") g.cue?.(0, "Door closed");
      g.phase = "answer";
      g.prompt =
        "Door closed · Enter your count · " +
        Math.ceil(p + cfg.census.answer - t) +
        "s";
    }
  },
  result(g, i) {
    let v = g.seats[i].score;
    return { metric: v + " total error", order: [-v] };
  },
};
export const dive = (g: Game) =>
  cfg.gull.earliest + g.seq[g.stage] * cfg.gull.range;
export const fries = (g: Game) =>
  Math.max(0, Math.floor((g.t - g.team[0].wait + 1e-9) / cfg.gull.interval));
export const gull: Def = {
  tracking: "flap",
  id: "greedy-gull",
  name: "Greedy Gull",
  icon: "gull",
  time: 38,
  unit: "fries",
  goal: "Bank the most fries before the gull dives.",
  pad: "Tap or press once to bank your basket. Wait longer for more fries.",
  cam: "Flap once to bank your basket before the shared dive.",
  init(g) {
    g.phase = "collect";
    g.limit = g.seq
      .slice(0, cfg.gull.baskets)
      .reduce(
        (s, v) => s + cfg.gull.earliest + cfg.gull.range * v + cfg.gull.reveal,
        0,
      );
  },
  input(g, i, a) {
    const s = g.seats[i];
    if (
      a.kind === "pulse" &&
      !s.bank &&
      g.t - g.team[0].wait < dive(g) - 1e-9
    ) {
      s.bank = true;
      s.guess = fries(g);
      s.score += s.guess;
      feedback(g, i, "Banked!");
    }
  },
  step(g) {
    const t = g.t - g.team[0].wait,
      d = dive(g);
    if (t >= d + cfg.gull.reveal - 1e-8) {
      if (g.stage === 4) {
        g.done = true;
        return;
      }
      g.stage++;
      g.team[0].wait += d + cfg.gull.reveal;
      g.seats.forEach((s) => {
        s.bank = false;
        s.guess = 0;
      });
      g.phase = "collect";
    } else {
      if (t >= d && g.phase !== "dive")
        g.seats.forEach((s, i) => {
          if (!s.bank) feedback(g, i, "Stolen!");
        });
      g.phase = t >= d ? "dive" : "collect";
    }
    g.prompt =
      "Basket " +
      (g.stage + 1) +
      " of 5 · " +
      (g.phase === "dive"
        ? "Gull dive!"
        : d - t < 0.6
          ? "Shadow overhead!"
          : "Collect or bank");
  },
};
export const choice = (g: Game) => Math.floor(g.t / 0.56) % 5;
export const photoFlock: Def = {
  tracking: (g) =>
    (["pose0", "pose1", "pose2", "pose3", "dip"] as const)[g.seq[g.stage]],
  id: "photo-flock",
  gesture: "pose",
  name: "Photo Flock",
  icon: "photo",
  time: cfg.photo.shutters * (cfg.photo.pose + cfg.photo.reveal),
  unit: "poses",
  goal: "Match the example pose at each of five shutters.",
  pad: "Watch the pose selector. Press to lock the shown pose. Press again to choose another.",
  cam: "Copy the example as seen on screen. Hold it steady for the shutter.",
  init(g) {
    const order = [0, 1, 2, 3, 4];
    for (let i = 4; i > 0; i--) {
      const j = Math.floor(g.seq[i] * (i + 1));
      [order[i], order[j]] = [order[j], order[i]];
    }
    g.seq = order;
    g.phase = "pose";
    g.prompt = poses[order[0]];
  },
  input(g, i, a) {
    if (g.phase !== "pose") return;
    const s = g.seats[i];
    if (a.kind === "pose") s.pose = a.pose ?? -1;
    if (a.kind === "pulse" && !a.camera) s.pose = s.pose < 0 ? choice(g) : -1;
  },
  step(g, dt) {
    const stage = Math.min(4, Math.floor((g.t + 1e-8) / 4));
    if (stage !== g.stage) {
      g.stage = stage;
      g.phase = "pose";
      g.seats.forEach((s) => {
        s.pose = -1;
        s.stable = 0;
        s.bank = false;
      });
    }
    const t = g.t - 4 * g.stage,
      target = g.seq[g.stage];
    if (t >= cfg.photo.pose - cfg.photo.window && t <= cfg.photo.pose + 0.00001)
      for (const s of g.seats) {
        s.stable = s.pose === target ? s.stable + dt : 0;
        if (s.stable >= cfg.photo.stable - 1e-8) s.bank = true;
      }
    if (t >= 3 - 1e-8 && g.phase !== "reveal") {
      g.phase = "reveal";
      g.seats.forEach((s) => {
        if (s.bank) s.score++;
        feedback(g, g.seats.indexOf(s), s.bank ? "Pose matched" : "Miss");
      });
    }
    g.prompt =
      "Shutter " +
      (g.stage + 1) +
      " of 5 · " +
      poses[target] +
      " · " +
      (g.phase === "reveal"
        ? "Photo reveal"
        : Math.max(1, Math.ceil(3 - t)) + "s");
  },
};
