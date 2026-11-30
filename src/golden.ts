import { compare, type Outcome } from "./core.ts";
type Contest = { units: number[][]; place: number; final: boolean };
function groups(units: number[][], order: (unit: number[]) => number[]) {
  const ranked = [...units].sort((a, b) => compare(order(a), order(b)));
  const result: number[][][] = [];
  for (const unit of ranked) {
    const group = result.at(-1);
    if (group && compare(order(group[0]), order(unit)) === 0) group.push(unit);
    else result.push([unit]);
  }
  return result;
}
// Original raw metrics stay intact. Only ordering inside an equal placement can change.
export class GoldenGrain {
  rows: Outcome[];
  queue: Contest[] = [];
  contest?: Contest;
  participants: number[] = [];
  scores = new Map<number, number[]>();
  attempts = new Map<number, number | null>();
  cue = 0;
  startAt = 0;
  revealAt = Infinity;
  shownAt = Infinity;
  closeAt = Infinity;
  private rng: () => number;
  constructor(raw: Outcome[], team: boolean, rng: () => number) {
    this.rng = rng;
    this.rows = raw.map((r) => ({
      ...r,
      rawOrder: [...(r.rawOrder ?? r.order)],
    }));
    const seats = raw.map((_, i) => i),
      units = team
        ? [seats.slice(0, seats.length / 2), seats.slice(seats.length / 2)]
        : seats.map((i) => [i]);
    let place = 1;
    for (const tied of groups(units, (unit) => raw[unit[0]].order)) {
      for (const i of tied.flat()) this.rows[i].order = [-place];
      if (tied.length > 1)
        this.queue.push({ units: tied, place, final: false });
      place += tied.length;
    }
  }
  next(now: number, practice = false) {
    this.contest = this.queue.shift();
    if (!this.contest) return false;
    this.participants = this.contest.units.flat();
    this.scores.clear();
    this.cue = 1;
    this.startAt = now + (practice ? 6200 : 1600) + 3000;
    this.schedule(this.startAt);
    return true;
  }
  shift(delta: number) {
    this.startAt += delta;
    this.shownAt += delta;
    this.closeAt += delta;
    this.revealAt += delta;
    this.acceptAt += delta;
  }
  private acceptAt = 0;
  private schedule(start: number) {
    this.acceptAt = start - (this.cue === 1 || this.contest?.final ? 3000 : 0);
    this.attempts.clear();
    this.revealAt = start + 650 + this.rng() * 1150;
    this.shownAt = this.closeAt = Infinity;
  }
  press(seat: number, at: number) {
    if (
      !this.participants.includes(seat) ||
      at < this.acceptAt ||
      this.attempts.has(seat) ||
      at > this.closeAt
    )
      return;
    this.attempts.set(seat, at < this.shownAt ? null : at - this.shownAt);
  }
  update(now: number): "cue" | "next" | "wait" {
    if (now >= this.revealAt && this.shownAt === Infinity) {
      this.shownAt = now;
      this.closeAt = now + 1100;
      return "cue";
    }
    // Allow already-captured pose frames to arrive after the reaction window.
    if (now < this.closeAt + 350) return "wait";
    for (const i of this.participants) {
      const hit = this.attempts.get(i);
      if (hit != null) {
        const list = this.scores.get(i) ?? [];
        // Sum integral microseconds so teammate iteration order cannot break a tie.
        list.push(Math.round(hit * 1000));
        this.scores.set(i, list);
      }
    }
    if (!this.contest!.final && this.cue < 3) {
      this.cue++;
      this.startAt = now;
      this.schedule(now);
      return "wait";
    }
    for (const unit of this.contest!.units) {
      const times = unit.flatMap((i) => this.scores.get(i) ?? []);
      const text =
        (this.contest!.final ? "Final cue" : "Golden Grain") +
        " · " +
        times.length +
        " hit" +
        (times.length === 1 ? "" : "s") +
        (times.length
          ? " · " +
            Math.round(times.reduce((a, b) => a + b, 0) / 1000) +
            " ms total"
          : "");
      for (const i of unit)
        this.rows[i].resolution = [this.rows[i].resolution, text]
          .filter(Boolean)
          .join(" / ");
    }
    const ranked = groups(this.contest!.units, (unit) => {
      const hits = unit.flatMap((i) => this.scores.get(i) ?? []);
      return [hits.length, -hits.reduce((a, b) => a + b, 0)];
    });
    let place = this.contest!.place;
    const extra: Contest[] = [];
    for (const tied of ranked) {
      for (const i of tied.flat()) {
        this.rows[i].order = [-place];
      }
      if (tied.length > 1 && !this.contest!.final)
        extra.push({ units: tied, place, final: true });
      place += tied.length;
    }
    this.queue.unshift(...extra);
    return "next";
  }
}
