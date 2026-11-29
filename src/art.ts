import { colors, clamp, sweep } from "./core.ts";
import type { Game, Def } from "./game.ts";
import type { newTrack } from "./tracking.ts";
export const images: Record<string, HTMLImageElement> = {};
export async function preload() {
  await Promise.all(
    ["bird", "actors", "pasture", "beak-0", "beak-1"].map(async (name) => {
      if (images[name]) return;
      let img = new Image();
      img.src = new URL("./assets/" + name + ".svg", document.baseURI).href;
      await img.decode();
      images[name] = img;
    }),
  );
}
export type Painter = { c: CanvasRenderingContext2D; w: number; h: number };
export function rect(
  c: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  color: string,
) {
  c.fillStyle = color;
  c.fillRect(x, y, w, h);
}
export function oval(
  c: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  color: string,
  line = true,
) {
  c.beginPath();
  c.ellipse(x, y, w, h, 0, 0, 7);
  c.fillStyle = color;
  c.fill();
  if (line) {
    c.strokeStyle = "#243f32";
    c.lineWidth = 2;
    c.stroke();
  }
}
export function label(
  c: CanvasRenderingContext2D,
  s: string,
  x: number,
  y: number,
  size = 18,
  color = "#203e32",
) {
  c.font = size + "px Lilita, sans-serif";
  c.fillStyle = color;
  c.textAlign = "center";
  c.fillText(s, x, y);
}
export function actor(
  c: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  frame = 0,
) {
  c.drawImage(
    images.actors,
    (Math.floor(frame) % 10) * 256,
    0,
    256,
    256,
    x - size / 2,
    y - size / 2,
    size,
    size,
  );
}
export function draw(
  canvas: HTMLCanvasElement,
  d: Def,
  g: Game,
  video?: HTMLVideoElement,
  tracks?: ReturnType<typeof newTrack>[],
  debug = false,
  seatIds?: number[],
) {
  let w = canvas.clientWidth,
    h = canvas.clientHeight;
  if (!w || !h || !images.actors) return;
  const scale = Math.min(devicePixelRatio, 2);
  if (
    canvas.width !== Math.round(w * scale) ||
    canvas.height !== Math.round(h * scale)
  ) {
    canvas.width = Math.round(w * scale);
    canvas.height = Math.round(h * scale);
  }
  const c = canvas.getContext("2d")!;
  c.setTransform(scale, 0, 0, scale, 0, 0);
  rect(c, 0, 0, w, h, "#b6ddc9");
  const live = video && video.readyState >= 2;
  if (live) {
    const k = Math.min(w / video.videoWidth, h / video.videoHeight);
    const fittedW = k * video.videoWidth,
      fittedH = k * video.videoHeight;
    c.translate((w - fittedW) / 2, (h - fittedH) / 2);
    w = fittedW;
    h = fittedH;
    c.save();
    c.translate(w, 0);
    c.scale(-1, 1);
    c.drawImage(video, 0, 0, w, h);
    c.restore();
  }
  if (!live && g.id === 0) {
    oval(
      c,
      w * 0.82,
      h * 0.27,
      Math.min(38, h * 0.12),
      Math.min(38, h * 0.12),
      "#f6d480",
      false,
    );
    for (let j = 0; j < 6; j++) {
      let x = (w * (j + 0.2)) / 6,
        y = h * (0.63 + 0.09 * Math.sin(j));
      oval(
        c,
        x,
        y + h * 0.16,
        w * 0.18,
        h * 0.2,
        j % 2 ? "#92b99a" : "#a1c4a4",
        false,
      );
    }
    for (let j = 0; j < 3; j++) {
      let x = (w * (j + 0.14)) / 3;
      oval(c, x, h * 0.21, 30, 7, "#eef0ce", false);
      oval(c, x + 8, h * 0.19, 15, 10, "#eef0ce", false);
    }
  }
  const lane = w / g.n;
  for (const [i, s] of g.seats.entries()) {
    const l = i * lane,
      tr = tracks?.[i];
    if (g.id !== 0 && g.id !== 5 && g.id !== -1) continue;
    const use = live && tr;
    const bw = Math.min(lane * 0.55, 82);
    const rootY = use ? tr.y * h : h * 0.47;
    const rootX = use ? tr.x * w : l + (s.held ? s.x : sweep(g.t)) * lane;
    const ground = use ? (tr.ny + tr.dip * 0.6) * h + bw * 0.61 : h * 0.76;
    if (g.id === 0) {
      rect(c, l, ground, lane, h - ground, "#b67d4b");
      rect(c, l, ground, lane, 5, "#815b38");
      for (let j = 0; j < 14; j++)
        rect(
          c,
          l + (((j * 47) % 97) / 100) * lane,
          ground + 10 + ((j * 17) % 47),
          4,
          2,
          "#8c603a",
        );
      for (const [j, v] of s.grains.entries()) {
        const x = use
          ? (tr.nx + ((v - 0.5) / 0.42) * (v < 0.5 ? tr.left : tr.right)) * w
          : l + v * lane;
        c.save();
        c.translate(x, ground);
        c.rotate(-0.4 + j * 0.25);
        const r = Math.min(
          12,
          (use ? ((v < 0.5 ? tr.left : tr.right) * w) / 0.42 : lane) * 0.078,
        );
        oval(
          c,
          0,
          0,
          r * (1 - j * 0.05),
          Math.min(5, r * (0.36 + j * 0.06)),
          "#fff3bf",
        );
        c.restore();
      }
    }
    if (g.id === 0 && s.until > g.t && s.flash === "+1 grain" && !g.reduced) {
      const x = use
        ? (tr.nx +
            ((s.hitX - 0.5) / 0.42) * (s.hitX < 0.5 ? tr.left : tr.right)) *
          w
        : l + s.hitX * lane;
      const f = 1 - (s.until - g.t) / 0.55;
      c.save();
      c.beginPath();
      c.rect(l, 0, lane, h);
      c.clip();
      c.globalAlpha = 1 - f;
      for (let k = 0; k < 5; k++)
        oval(
          c,
          x + (k - 2) * 13 * f,
          ground - Math.sin(f * Math.PI) * (16 + 4 * (k % 2)),
          3,
          1.5,
          "#fff2b8",
          false,
        );
      c.restore();
    }
    if (!use && g.id === 5)
      actor(
        c,
        l + lane * 0.5,
        h * 0.36,
        Math.min(lane * 0.8, h * 0.48),
        s.held ? 1 : 0,
      );
    if (
      (g.id === 0 || (use && g.id === 5)) &&
      (!use || tr.valid || performance.now() / 1000 - tr.seen < 0.3)
    ) {
      const y = use ? rootY : (s.held ? ground : ground - 36) - bw * 0.61;
      c.save();
      if (!use) {
        c.beginPath();
        c.rect(l, 28, lane, h - 28);
        c.clip();
        const r = bw * 0.57;
        oval(c, rootX, y - r * 0.42, r, r * 1.03, "#fff2ce");
        for (const side of [-1, 1]) {
          oval(
            c,
            rootX + side * r * 0.48,
            y - r * 0.45,
            r * 0.073,
            r * 0.115,
            "#263f32",
            false,
          );
          oval(
            c,
            rootX + side * r * 0.67,
            y - r * 0.12,
            r * 0.15,
            r * 0.075,
            "#e9a280",
            false,
          );
        }
        for (let j = 0; j < 3; j++)
          oval(
            c,
            rootX + (j - 1) * r * 0.22,
            y - r * (1.39 + 0.14 * (j % 2)),
            r * 0.17,
            r * 0.27,
            "#ef7153",
          );
      }
      if (use && !tr.valid)
        c.globalAlpha = clamp(1 - (performance.now() / 1000 - tr.seen) / 0.3);
      c.drawImage(
        images[
          "beak-" +
            (s.held && !(s.flash === "+1 grain" && s.until > g.t) ? 1 : 0)
        ],
        rootX - bw / 2,
        y - bw * 0.23,
        bw,
        bw,
      );
      c.restore();
    }
    rect(c, l, 0, 2, h, "#325b4980");
    rect(c, l + 3, 4, lane - 6, 23, colors[seatIds?.[i] ?? i]);
    label(c, "P" + ((seatIds?.[i] ?? i) + 1), l + lane / 2, 21, 15);
    if (use && g.id === -1 && tr.valid) {
      for (const j of [0, 15, 16])
        if ((tr.points[j]?.visibility ?? 0) > 0.55)
          oval(c, tr.points[j].x * w, tr.points[j].y * h, 5, 5, colors[i]);
      label(
        c,
        Math.round(tr.conf * 100) + "%",
        l + lane / 2,
        43,
        14,
        "#fff5cb",
      );
    }
    if (__TEST_SERVER__ && debug && tr?.valid) {
      for (const j of [0, 11, 12, 15, 16])
        if ((tr.points[j]?.visibility ?? 0) > 0.55)
          oval(c, tr.points[j].x * w, tr.points[j].y * h, 4, 4, "#ffef69");
      label(
        c,
        Math.round(tr.hz) +
          " Hz · " +
          Math.round(tr.conf * 100) +
          "% · " +
          (tr.depth > 0.6 ? "dip" : tr.wing ? "wing" : "neutral"),
        l + lane / 2,
        50,
        14,
      );
    }
    if (s.until > g.t) label(c, s.flash, l + lane / 2, h * 0.91, 16, "#fff9e2");
  }
  if (d.draw) d.draw(c, w, h, g);
  else if (g.id > 0) extra({ c, w, h }, g, d, !!live);
}
import { extra } from "./scenes.ts";
