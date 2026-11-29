import { input, roleOf, teamOf, type Game, type Def } from "./game.ts";
import { gateX } from "./teams.ts";
export function gameSeats(def: Def) {
  return def.format === "2v2" ? 4 : def.format === "3v3" ? 6 : 1;
}
export function playAssistants(def: Def, g: Game, human: number, dt: number) {
  if (!def.format) return;
  const beat = (interval: number) =>
    Math.floor(g.t / interval) !== Math.floor((g.t + dt) / interval);
  for (let i = 0; i < g.n; i++) {
    if (i === human) continue;
    const team = teamOf(g, i),
      role = roleOf(g, i);
    let pulse = false;
    if (g.id === 6) {
      if (role === 1)
        input(def, g, i, {
          kind: "aim",
          x: team.launch < 0 ? 0.5 : team.landing,
          camera: true,
        });
      else pulse = team.launch < 0 && g.t - g.stage * 4.5 > 1;
    } else if (g.id === 7) {
      const delta = gateX(g, Math.min(team.gate, 5)) - team.x;
      pulse =
        beat(0.48) && (Math.abs(delta) < 0.12 || delta > 0 === (role === 0));
    } else if (g.id === 8) {
      pulse =
        role === [0, 1, 1, 2][team.actor] &&
        beat(0.24) &&
        g.t >= team.wait &&
        (!(team.actor % 2) || g.t >= team.arrival);
    } else if (g.id === 9) {
      pulse = g.chart.some(
        (note) =>
          note.role === role &&
          note.hit[Math.floor(i / 3)] < 0 &&
          Math.abs(note.time - g.t) < 0.035,
      );
    }
    if (pulse) {
      input(def, g, i, { kind: "pulse" });
      input(def, g, i, { kind: "up" });
    }
  }
}
