export function random(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const sweep = (t: number) => 0.5 - 0.44 * Math.cos(t * Math.PI);
export const symbols = ["●", "▲", "■", "◆", "★", "⬢"],
  colors = ["#ff835c", "#f1c444", "#75bcb2", "#ba9bdd", "#8cbb66", "#eea2be"];
export function roundCount(value: unknown) {
  return typeof value === "number" && Number.isInteger(value)
    ? clamp(value, 3, 10)
    : 3;
}
export class Bags {
  bags: number[][] = [[], [], []];
  last = [-1, -1, -1];
  rng: () => number;
  groups: number[][];
  constructor(seed: number, groups: number[][]) {
    this.groups = groups;
    this.rng = random(seed);
  }
  draw(n: number, length = 3) {
    const match: number[] = [];
    const count = roundCount(length);
    for (let slot = 0; slot < count; slot++) {
      const group = slot === count - 1 ? (n === 4 ? 1 : n === 6 ? 2 : 0) : 0;
      let bag = this.bags[group];
      if (!bag.length) {
        bag.push(...this.groups[group]);
        for (let i = bag.length - 1; i > 0; i--) {
          let j = Math.floor(this.rng() * (i + 1));
          [bag[i], bag[j]] = [bag[j], bag[i]];
        }
      }
      let i = bag.findIndex(
        (g) => !match.includes(g) && g !== this.last[group],
      );
      if (i < 0) i = bag.findIndex((g) => g !== this.last[group]);
      if (i < 0) i = 0;
      const g = bag.splice(i, 1)[0];
      match.push(g);
      this.last[group] = g;
    }
    return match;
  }
}
export type Outcome = {
  metric: string;
  order: number[];
  rawOrder?: number[];
  resolution?: string;
};
export function compare(a: number[], b: number[]) {
  for (let i = 0; i < a.length; i++)
    if (a[i] !== b[i]) return Math.sign(b[i] - a[i]);
  return 0;
}
export function points(rows: Outcome[], team = false) {
  const teamSize = team ? rows.length / 2 : 1;
  return rows.map((r) => {
    const ahead =
      rows.filter((other) => compare(other.order, r.order) < 0).length /
      teamSize;
    const tied =
      rows.filter((other) => compare(other.order, r.order) === 0).length /
      teamSize;
    return 10 - ahead - (tied - 1) / 2;
  });
}
export class Ledger {
  rounds = new Map<
    number,
    { rows: Outcome[]; pts: number[]; roles: string[] }
  >();
  record(id: number, rows: Outcome[], team: boolean, roles: string[]) {
    if (!this.rounds.has(id))
      this.rounds.set(id, { rows, pts: points(rows, team), roles });
  }
  total(seat: number) {
    return [...this.rounds.values()].reduce((s, r) => s + r.pts[seat], 0);
  }
}
