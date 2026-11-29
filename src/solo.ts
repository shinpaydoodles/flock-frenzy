import { random } from "./core.ts";
import { hoop } from "./individual.ts";
import { input, roleOf, teamOf, type Game, type Def } from "./game.ts";
import { gateX } from "./teams.ts";
export function gameSeats(def: Def) {
  return def.format === "2v2" ? 4 : def.format === "3v3" ? 6 : 1;
}
// One controller per course. Only the fixed-step simulation advances its clocks.
export function cpuDriver(def: Def, g: Game, ids: number[], seed: number) {
  const bots = ids.map((i) => {
    const rng = random(seed ^ Math.imul(i + 1, 0x9e3779b1));
    return { i, rng, next: 0.15 + rng() * 0.6, speed: 0.8 + rng() * 0.5 };
  });
  return () => {
    for (const bot of bots) {
      if (g.t < bot.next) continue;
      const { i, rng } = bot,
        s = g.seats[i];
      const delay = (0.14 + rng() * 0.18) * bot.speed;
      bot.next = g.t + delay;
      if (rng() < 0.09) continue;
      switch (def.id) {
        case "rice-peck": {
          const x =
            s.grains[Math.floor(rng() * s.grains.length)] +
            (rng() - 0.5) * 0.21;
          input(def, g, i, { kind: "aim", x });
          input(def, g, i, { kind: "peck", x, fromX: x, fromY: 0.45, y: 0.92 });
          bot.next += 0.28;
          break;
        }
        case "egg-spoon":
          if (s.wobble > 72 && rng() < 0.9) continue;
          input(def, g, i, { kind: "pulse" });
          break;
        case "cloud-courier":
          if (s.y < hoop(g, s.next).y - 0.03 || s.v < 0) continue;
          input(def, g, i, { kind: "pulse" });
          break;
        case "chicken-census":
          if (
            g.phase !== "answer" ||
            s.guess >=
              g.animals[g.stage].filter(Boolean).length + (rng() < 0.15 ? 1 : 0)
          )
            continue;
          input(def, g, i, { kind: "pulse" });
          break;
        case "greedy-gull":
          if (g.phase !== "collect" || g.t - g.team[0].wait < 1.4 + rng() * 4)
            continue;
          input(def, g, i, { kind: "pulse" });
          break;
        case "photo-flock":
          if (s.pose >= 0 || g.phase !== "pose") continue;
          input(def, g, i, {
            kind: "pose",
            pose: (g.seq[g.stage] + (rng() < 0.13 ? 1 : 0)) % 5,
          });
          break;
        default: {
          const team = teamOf(g, i),
            role = roleOf(g, i);
          if (g.id === 6 && role === 1) {
            input(def, g, i, {
              kind: "aim",
              x: team.landing + (rng() - 0.5) * 0.2,
              camera: true,
            });
            continue;
          }
          if (g.id === 6 && (team.launch >= 0 || g.t - g.stage * 4.5 < 0.8))
            continue;
          if (g.id === 7) {
            const delta = gateX(g, Math.min(team.gate, 5)) - team.x;
            if (Math.abs(delta) > 0.1 && delta > 0 !== (role === 0)) continue;
            bot.next += 0.16;
          }
          if (
            g.id === 8 &&
            (role !== [0, 1, 1, 2][team.actor] ||
              g.t < team.wait ||
              (team.actor % 2 && g.t < team.arrival))
          )
            continue;
          if (
            g.id === 9 &&
            !g.chart.some(
              (note) =>
                note.role === role &&
                note.hit[Math.floor(i / 3)] < 0 &&
                Math.abs(note.time - g.t) < 0.14,
            )
          )
            continue;
          input(def, g, i, { kind: "pulse" });
        }
      }
      input(def, g, i, { kind: "up" });
    }
  };
}
