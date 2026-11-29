import { tuning } from "./config.ts";
import { random, clamp, sweep, type Outcome } from "./core.ts";
export type Action = {
  kind: "pulse" | "up" | "aim" | "pose" | "peck";
  x?: number;
  fromX?: number;
  fromY?: number;
  y?: number;
  pose?: number;
  camera?: boolean;
  at?: number;
};
export type Seat = {
  score: number;
  x: number;
  y: number;
  v: number;
  held: boolean;
  hitX: number;
  flash: string;
  until: number;
  grains: number[];
  next: number;
  dist: number;
  wobble: number;
  check: number;
  finish: number;
  wait: number;
  pose: number;
  stable: number;
  guess: number;
  bank: boolean;
};
export type Game = {
  cue?: (i: number, label: string) => void;
  t: number;
  n: number;
  seed: number;
  id: number;
  limit: number;
  seats: Seat[];
  done: boolean;
  phase: string;
  prompt: string;
  stage: number;
  seq: number[];
  team: Team[];
  chart: Note[];
  animals: boolean[][];
  offset: number;
  reduced: boolean;
};
export type Team = {
  score: number;
  x: number;
  v: number;
  dist: number;
  heading: number;
  gate: number;
  finish: number;
  last: number[];
  paddled: number[];
  actor: number;
  arrival: number;
  wait: number;
  rotation: number;
  landing: number;
  launch: number;
  caught: boolean;
};
export type Note = {
  time: number;
  role: number;
  phrase: number;
  hit: number[];
};
export type TrackingAction =
  | "dip"
  | "lean"
  | "flap"
  | "pose0"
  | "pose1"
  | "pose2"
  | "pose3";
export type Def = {
  format?: "2v2" | "3v3";
  tracking: TrackingAction | ((game: Game, seat: number) => TrackingAction);
  gesture?: "peck" | "pose";
  draw?: (
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number,
    game: Game,
  ) => void;
  id: string;
  name: string;
  goal: string;
  pad: string;
  cam: string;
  unit: string;
  time: number;
  icon: string;
  init?: (g: Game) => void;
  input: (g: Game, i: number, a: Action) => void;
  step?: (g: Game, dt: number) => void;
  role?: (g: Game, i: number) => string;
  result?: (g: Game, i: number) => Outcome;
};
export const feedback = (g: Game, i: number, msg: string) => {
  g.cue?.(i, msg);
  g.seats[i].flash = msg;
  g.seats[i].until = g.t + 0.55;
};
export const teamOf = (g: Game, i: number) => g.team[Math.floor(i / (g.n / 2))];
export const roleOf = (g: Game, i: number) =>
  ((i % (g.n / 2)) + teamOf(g, i).rotation) % (g.n / 2);
export const poses = [
  "Both wings up",
  "Left wing up",
  "Right wing up",
  "Wings out",
  "Duck down",
];
export function create(d: Def, id: number, n: number, seed: number): Game {
  const rng = random(seed);
  const g: Game = {
    t: 0,
    n,
    seed,
    id,
    limit: d.time,
    done: false,
    phase: "",
    prompt: d.goal,
    stage: 0,
    seq: Array.from({ length: 512 }, () => rng()),
    team: Array.from({ length: 2 }, () => ({
      score: 0,
      x: 0.5,
      v: 0,
      dist: 0,
      heading: 0,
      gate: 0,
      finish: 0,
      last: [-9, -9],
      paddled: [-9, -9],
      actor: 0,
      arrival: 0,
      wait: 0,
      rotation: 0,
      landing: 0.5,
      launch: -1,
      caught: false,
    })),
    chart: [],
    animals: [],
    offset: 0,
    reduced: false,
    seats: Array.from({ length: n }, () => ({
      score: 0,
      x: 0.5,
      y: 0.5,
      v: 0,
      held: false,
      hitX: 0.5,
      flash: "",
      until: 0,
      grains: [],
      next: 0,
      dist: 0,
      wobble: 0,
      check: 0,
      finish: 0,
      wait: 0,
      pose: -1,
      stable: 0,
      guess: 0,
      bank: false,
    })),
  };
  d.init?.(g);
  return g;
}
export function advance(d: Def, g: Game, dt: number) {
  if (g.done) return;
  g.t += dt;
  d.step?.(g, dt);
  if (g.t + 1e-8 >= g.limit) g.done = true;
}
export function input(d: Def, g: Game, i: number, a: Action) {
  const s = g.seats[i];
  if (!s || g.done) return;
  if (a.kind === "up") {
    s.held = false;
    return;
  }
  if (a.kind === "pulse" || a.kind === "peck") {
    if (s.held) return;
    s.held = true;
  }
  d.input(g, i, a);
}
export function outcome(d: Def, g: Game) {
  return g.seats.map(
    (s, i) =>
      d.result?.(g, i) ?? { metric: s.score + " " + d.unit, order: [s.score] },
  );
}
export const rice: Def = {
  tracking: "dip",
  id: "rice-peck",
  gesture: "peck",
  name: "Rice Peck",
  goal: "Collect the most rice before time runs out.",
  pad: "Tap a grain, or press your key as the beak passes over it. Lift to peck again.",
  cam: "Lean to aim, dip your beak through a grain, then lift.",
  unit: "grains",
  time: tuning.rice.seconds,
  icon: "grain",
  init(g) {
    for (const s of g.seats)
      s.grains = [0, 1, 2].map((j) => 0.13 + j * 0.32 + g.seq[j] * 0.1);
  },
  input(g, i, a) {
    const s = g.seats[i];
    if (a.kind === "aim") {
      s.x = a.x!;
      return;
    }
    if (a.kind !== "pulse" && a.kind !== "peck") return;
    const x = a.x ?? sweep(g.t),
      y = a.y ?? 1,
      px = a.fromX ?? x,
      py = a.fromY ?? 0;
    s.x = x;
    let near = -1,
      best = 1;
    for (const [j, v] of s.grains.entries()) {
      const dx = x - px,
        dy = y - py;
      const f = clamp(
        ((v - px) * dx + (0.8 - py) * dy) / (dx * dx + dy * dy || 1),
      );
      const dist = Math.hypot(px + f * dx - v, py + f * dy - 0.8);
      if (dist < tuning.rice.radius && dist < best) {
        best = dist;
        near = j;
      }
    }
    if (near >= 0) {
      s.score++;
      s.hitX = s.grains[near];
      s.grains[near] = 0.09 + near * 0.32 + 0.16 * g.seq[(3 + s.next++) % 512];
      feedback(g, i, "+1 grain");
    } else
      feedback(
        g,
        i,
        s.grains.some((v) => Math.abs(v - x) < tuning.rice.radius * 1.45)
          ? "So close"
          : "Miss",
      );
  },
};
