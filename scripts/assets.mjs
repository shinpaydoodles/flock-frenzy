import fs from "node:fs";
import { createHash } from "node:crypto";
const dir = "public/models/wasm";
fs.mkdirSync(dir, { recursive: true });
for (const f of [
  "vision_wasm_internal.js",
  "vision_wasm_internal.wasm",
  "vision_wasm_nosimd_internal.js",
  "vision_wasm_nosimd_internal.wasm",
])
  fs.copyFileSync(
    "node_modules/@mediapipe/tasks-vision/wasm/" + f,
    dir + "/" + f,
  );
const model = fs.readFileSync("public/models/pose_landmarker_lite.task");
if (
  createHash("sha256").update(model).digest("hex") !==
  "59929e1d1ee95287735ddd833b19cf4ac46d29bc7afddbbf6753c459690d574a"
)
  throw Error("Model checksum mismatch");
if (
  createHash("sha256")
    .update(fs.readFileSync("public/models/hand_landmarker.task"))
    .digest("hex") !==
  "fbc2a30080c3c557093b5ddfc334698132eb341044ccee322ccf8bcf3607cde1"
)
  throw Error("Hand model checksum mismatch");
const art = JSON.parse(fs.readFileSync("public/assets/manifest.json"));
for (const a of art.assets) {
  if (!fs.statSync("public/assets/" + a.path).size)
    throw Error("Missing " + a.path);
  if (
    a.frames?.some(
      (f) =>
        f.rect[0] + f.rect[2] > a.width || f.rect[1] + f.rect[3] > a.height,
    )
  )
    throw Error("Atlas bounds");
}
for (const name of [
  "bird.svg",
  "actors.svg",
  "pasture.svg",
  "beak-0.svg",
  "beak-1.svg",
  "lilita.ttf",
  "barlow.ttf",
  "NOTICE.txt",
  "barlow-license.txt",
  "lilita-license.txt",
]) {
  if (!fs.existsSync("public/assets/" + name)) throw Error("Missing " + name);
}
if (art.assets.filter((a) => a.game).length !== 10)
  throw Error("Expected ten game cards");
for (const name of fs.readdirSync("public/assets"))
  if (!fs.statSync("public/assets/" + name).size) throw Error(name);

for (const name of ["short-plingy-loop", "hayloft-hop", "last-kernel"]) {
  const music = fs.readFileSync("public/assets/" + name + ".wav");
  if (
    music.toString("ascii", 0, 4) !== "RIFF" ||
    music.toString("ascii", 8, 12) !== "WAVE"
  )
    throw Error("Invalid bundled music");
}
