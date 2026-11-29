import fs from "node:fs";
import { catalog } from "../src/catalog.ts";
import { icon } from "../src/icons.ts";
const paper = [
  "#f1d08b",
  "#b6cfa8",
  "#a7d7da",
  "#e5ad88",
  "#b4d9cd",
  "#dcbfd2",
  "#efd0a3",
  "#a1cfc2",
  "#f1bc8f",
  "#c5b5d5",
];
const assets = JSON.parse(
  fs.readFileSync("public/assets/manifest.json", "utf8"),
);
assets.assets = assets.assets.filter((a) => !a.game);
for (const [i, d] of catalog.entries()) {
  const scene = [
    '<path d="M0 68Q130 50 260 67v33H0Z" fill="#cfab6c"/><path d="m0 82 75-10m100 22 85-15" stroke="#b38d5c" stroke-width="3"/>',
    '<path d="M0 62h260v8H0zM15 54h7v30h-7zm35 0h7v30h-7zm147 0h7v30h-7zm36 0h7v30h-7z" fill="#8faa86"/>',
    '<g fill="#f9f0d0"><path d="M-5 37q5-16 20-11 9-22 28-8 9-2 17 10l6 9Z"/><path d="M185 67q10-19 20-11 8-19 22-11 10-2 18 12l9 10Z"/></g>',
    '<path fill="#b88459" d="m0 82 56-22 45 7 47-19 112 22v30H0Z"/>',
    '<path fill="#7cb8ad" d="M0 53q37-9 64 0t64 0t64 0t68 0v48H0Z"/><path fill="none" stroke="#d8e9cc" stroke-width="3" d="m8 65 38-1m141 16 39-1"/>',
    '<path fill="none" stroke="#fff3cf" stroke-width="4" d="M16 31V12h29m169 0h30v19M16 69v19h29m169 0h30V69"/>',
    '<path fill="#c89f6e" d="M0 78q80-11 150-3t110-9v34H0Z"/>',
    '<path fill="#7ab2aa" d="M0 48Q47 35 84 56t95 7q57-26 81-14v34q-40-10-83 7t-95-6Q40 65 0 83Z"/>',
    '<circle cx="43" cy="59" r="18" fill="none" stroke="#d39d73" stroke-width="5"/><circle cx="212" cy="32" r="15" fill="none" stroke="#d39d73" stroke-width="4"/>',
    '<path d="M0 25h260M0 35h260M0 45h260M0 55h260" stroke="#b8a7c8" stroke-width="2"/>',
  ][i];
  const prop = icon(d.icon).replace(
    "<svg ",
    '<svg x="88" y="7" width="84" height="84" ',
  );
  const name = d.id + ".svg";
  fs.writeFileSync(
    "public/assets/" + name,
    '<svg xmlns="http://www.w3.org/2000/svg" width="260" height="100" viewBox="0 0 260 100"><rect width="260" height="100" fill="' +
      paper[i] +
      '"/>' +
      scene +
      prop +
      "</svg>",
  );
  assets.assets.push({
    game: d.id,
    path: name,
    width: 260,
    height: 100,
    pivot: [0.5, 0.5],
  });
}
fs.writeFileSync(
  "public/assets/manifest.json",
  JSON.stringify(assets, null, 2) + "\n",
);
