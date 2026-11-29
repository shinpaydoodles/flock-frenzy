import type { Point } from "./tracking.ts";
import { clamp } from "./core.ts";
export class Ballot {
  choices: number[];
  votes: number[] = [];
  selected = -1;
  runoff = false;
  winner = -1;
  randomTie = false;
  voters: number[];
  private draw: () => number;
  constructor(voters: number[], draw = Math.random) {
    this.voters = voters;
    this.draw = draw;
    this.choices = [...voters];
  }
  get voter() {
    return this.voters[this.votes.length];
  }
  confirm() {
    if (!this.choices.includes(this.selected) || this.winner >= 0) return;
    this.votes.push(this.selected);
    this.selected = -1;
    if (this.votes.length < this.voters.length) return;
    const scores = this.choices.map(
      (c) => this.votes.filter((v) => v === c).length,
    );
    const tied = this.choices.filter(
      (_, i) => scores[i] === Math.max(...scores),
    );
    if (tied.length === 1 || this.runoff) {
      this.randomTie = tied.length > 1;
      this.winner = tied[Math.floor(this.draw() * tied.length)];
    } else {
      this.runoff = true;
      this.choices = tied;
      this.votes = [];
    }
  }
}
export function peace(hand: Point[]) {
  if (hand.length < 21) return false;
  const distance = (a: number, b: number) =>
    Math.hypot(hand[a].x - hand[b].x, hand[a].y - hand[b].y);
  return (
    [8, 12].every((t) => distance(t, 0) > distance(t - 2, 0) * 1.18) &&
    [16, 20].every((t) => distance(t, 0) < distance(t - 2, 0) * 1.06)
  );
}
export function cursorPoint(
  hand: Point[],
  bodies: Point[][],
  host: number,
  aspect: number,
) {
  if (!peace(hand)) return;
  const wrist = hand[0],
    n = bodies.length;
  if (Math.floor(wrist.x * n) !== host) return;
  const distances = bodies.map((body) =>
    Math.min(
      ...[15, 16]
        .filter((j) => (body[j]?.visibility ?? 0) > 0.55)
        .map((j) =>
          Math.hypot((wrist.x - body[j].x) * aspect, wrist.y - body[j].y),
        ),
    ),
  );
  const own = distances[host];
  if (!(own < 0.13) || distances.some((d, i) => i !== host && d < own + 0.035))
    return;
  const finger = hand[8],
    nose = bodies[host][0];
  return {
    x: clamp((finger.x * n - host - 0.18) / 0.64),
    y: clamp((finger.y - nose.y + 0.2) / 0.53),
  };
}
export class Dwell {
  target: Element | null = null;
  since = 0;
  locked = false;
  reset(lock = false) {
    this.target = null;
    this.since = 0;
    this.locked = lock;
  }
  sample(target: Element | null, t: number) {
    if (!target) {
      this.reset();
      return 0;
    }
    if (target !== this.target) {
      if (this.target) this.locked = false;
      this.target = target;
      this.since = t;
    }
    if (this.locked) return 0;
    const progress = clamp((t - this.since) / 750);
    if (progress === 1) {
      this.locked = true;
      (target as HTMLElement).click();
    }
    return progress;
  }
}
