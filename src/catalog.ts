import { Bags } from "./core.ts";
import { rice, type Def } from "./game.ts";
import { egg, cloud, census, gull, photoFlock } from "./individual.ts";
import { toss, canoe, relay, band } from "./teams.ts";
export const catalog: Def[] = [
  rice,
  egg,
  cloud,
  census,
  gull,
  photoFlock,
  toss,
  canoe,
  relay,
  band,
];

// A seat needs only its current action. Photo prompts and doubles roles change during play.
export function requirement(game: import("./game.ts").Game, seat: number) {
  const def = catalog[game.id];
  return typeof def.tracking === "function"
    ? def.tracking(game, seat)
    : def.tracking;
}

export function matchBags(seed: number) {
  return new Bags(
    seed,
    [undefined, "2v2", "3v3"].map((format) =>
      catalog.flatMap((game, i) => (game.format === format ? [i] : [])),
    ),
  );
}
