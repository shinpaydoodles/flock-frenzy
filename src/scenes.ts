import { actor, label, oval, rect, type Painter } from "./art.ts";
import { colors, symbols, clamp } from "./core.ts";
import { poses, roleOf, type Def, type Game } from "./game.ts";
import { hoop, dive, fries, choice } from "./individual.ts";
import { gateX, landing } from "./teams.ts";
type C = CanvasRenderingContext2D;
const ink = "#263f32";
function line(
  c: C,
  x: number,
  y: number,
  X: number,
  Y: number,
  color = ink,
  width = 2,
) {
  c.strokeStyle = color;
  c.lineWidth = width;
  c.beginPath();
  c.moveTo(x, y);
  c.lineTo(X, Y);
  c.stroke();
}
function poly(c: C, pts: number[][], fill: string) {
  c.beginPath();
  pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
  c.closePath();
  c.fillStyle = fill;
  c.fill();
  c.strokeStyle = ink;
  c.lineWidth = 2;
  c.stroke();
}
function egg(c: C, x: number, y: number, size: number) {
  oval(c, x, y, size * 0.72, size, "#fff5ce");
}
function nest(c: C, x: number, y: number, s: number) {
  oval(c, x, y, s, s * 0.35, "#875839");
  poly(
    c,
    [
      [x - s, y],
      [x - s * 0.72, y + s * 0.5],
      [x + s * 0.7, y + s * 0.5],
      [x + s, y],
    ],
    "#ce9051",
  );
  line(c, x - s * 0.7, y + 3, x + s * 0.7, y + 4, "#f3bd77", 2);
}
function boat(
  c: C,
  x: number,
  y: number,
  s: number,
  heading: number,
  t: number,
  paddled: number[],
) {
  c.save();
  c.translate(x, y);
  c.rotate(heading);
  oval(c, 0, 0, s * 0.42, s, "#af7042");
  oval(c, 0, 0, s * 0.31, s * 0.79, "#e2b976");
  for (const side of [-1, 1]) {
    const elapsed = clamp((t - paddled[side === -1 ? 0 : 1]) / 0.33);
    let py = (0.22 - 0.48 * Math.sin(elapsed * Math.PI)) * s;
    line(c, side * s * 0.1, 0, side * s * 0.55, py, ink, 3);
    oval(c, side * s * 0.59, py, s * 0.09, s * 0.22, "#ebbd6b");
    oval(c, 0, side * s * 0.34, s * 0.16, s * 0.18, "#ffebbc");
    oval(
      c,
      0,
      side * s * 0.34 - s * 0.13,
      s * 0.08,
      s * 0.06,
      "#e96b49",
      false,
    );
  }
  c.restore();
}
function booth(c: C, x: number, y: number, size: number, pose: number) {
  const h = size * (pose === 4 ? 0.7 : 1);
  oval(c, x, y + size * 0.16, size * 0.27, h * 0.32, "#fff1ca");
  oval(
    c,
    x,
    y - size * 0.1 + (pose === 4 ? size * 0.12 : 0),
    size * 0.2,
    size * 0.19,
    "#fff1ca",
  );
  poly(
    c,
    [
      [x - 5, y - 4],
      [x + 6, y - 4],
      [x, y + 4],
    ],
    "#f7a048",
  );
  for (let j = 0; j < 2; j++) {
    const dir = j ? 1 : -1,
      up = pose === 0 || pose === j + 1;
    line(
      c,
      x + dir * size * 0.17,
      y + size * 0.12,
      x + dir * size * (pose === 3 ? 0.46 : 0.35),
      y + (up ? -0.31 : pose === 3 ? 0.09 : 0.28) * size,
      ink,
      7,
    );
    line(
      c,
      x + dir * size * 0.17,
      y + size * 0.12,
      x + dir * size * (pose === 3 ? 0.46 : 0.35),
      y + (up ? -0.31 : pose === 3 ? 0.09 : 0.28) * size,
      "#ecbb78",
      4,
    );
  }
  oval(
    c,
    x,
    y - size * 0.3 + (pose === 4 ? size * 0.12 : 0),
    size * 0.1,
    size * 0.055,
    "#ed7650",
  );
}
function duck(c: C, x: number, y: number, s: number, step: number) {
  for (const dir of [-1, 1]) {
    const foot = x + dir * s * 0.12,
      dy = y + s * 0.21;
    line(
      c,
      foot,
      dy,
      foot + dir * step * s * 0.08,
      dy + s * 0.08,
      "#b08442",
      2,
    );
    line(
      c,
      foot + dir * step * s * 0.08,
      dy + s * 0.08,
      foot + dir * step * s * 0.08 + s * 0.1,
      dy + s * 0.09,
      "#e0a33c",
      3,
    );
  }
  oval(c, x, y, s * 0.36, s * 0.21, "#c39860");
  oval(c, x + s * 0.22, y - s * 0.18, s * 0.15, s * 0.15, "#4f8974");
  poly(
    c,
    [
      [x + s * 0.3, y - s * 0.19],
      [x + s * 0.54, y - s * 0.17],
      [x + s * 0.33, y - s * 0.12],
    ],
    "#e5b642",
  );
  oval(c, x + s * 0.24, y - s * 0.22, 1.8, 1.8, ink, false);
}
export function extra({ c, w, h }: Painter, g: Game, d: Def, live: boolean) {
  const lane = w / g.n;
  if (g.id === 1 || g.id === 2) {
    const rh = h / g.n;
    for (const [i, s] of g.seats.entries()) {
      const y = rh * i;
      c.save();
      c.beginPath();
      c.rect(0, y, w, rh);
      c.clip();
      rect(c, 0, y, w, rh, g.id === 1 ? "#d7e6ba" : "#b1dbdb");
      rect(c, 0, y + rh * 0.8, w, rh * 0.2, g.id === 1 ? "#cfb57a" : "#8cb9a3");
      if (g.id === 1) {
        for (let post = -(s.dist % 12) * 3; post < w; post += 36) {
          rect(c, post, y + rh * 0.54, 4, rh * 0.22, "#bdad83");
        }
        rect(c, 0, y + rh * 0.62, w, 3, "#cbb990");
        for (const q of [0, 25, 50, 75, 100]) {
          const xx = w * (0.12 + q * 0.0082);
          line(c, xx, y + rh * 0.62, xx, y + rh * 0.96, "#928660", 2);
        }
        const x = w * (0.12 + s.dist * 0.0082),
          scale = Math.min(67, rh * 0.87);
        actor(c, x, y + rh * 0.49, scale, (Math.floor(s.dist / 4) % 2) + 3);
        c.save();
        c.translate(x + scale * 0.38, y + rh * 0.5);
        c.rotate(((g.reduced ? 0.3 : Math.sin(g.t * 8)) * s.wobble) / 185);
        line(c, -8, 0, 19, 1, ink, 3);
        oval(c, 16, 0, 8, 3, "#adc2ae");
        egg(c, 16, -6, 6);
        if (s.wait > g.t) {
          if (!g.reduced) {
            const f = 1 - (s.wait - g.t) / 0.8;
            for (let k = 0; k < 3; k++)
              poly(
                c,
                [
                  [12 + k * 6 * f, -4 - k * 3 * f],
                  [15 + k * 6 * f, -8 - k * 3 * f],
                  [18 + k * 6 * f, -3 - k * 3 * f],
                ],
                "#fff0cb",
              );
          }
          line(c, 12, -9, 17, -6, ink);
          line(c, 17, -6, 14, -2, ink);
        }
        c.restore();
        rect(c, w * 0.67, y + 4, w * 0.28, 5, "#f4eed2");
        rect(
          c,
          w * 0.67,
          y + 4,
          (w * 0.28 * s.wobble) / 100,
          5,
          s.wobble > 75 ? "#e27452" : "#769876",
        );
      } else {
        for (let cloud = 0; cloud < 4; cloud++) {
          const x =
            ((cloud * w * 0.33 + w * 2 - (g.reduced ? 0 : g.t * 9)) %
              (w + 70)) -
            35;
          oval(c, x, y + rh * 0.23, 24, rh * 0.06, "#e8f0d9", false);
          oval(c, x + 7, y + rh * 0.18, 11, rh * 0.08, "#e8f0d9", false);
        }
        for (
          let q = Math.max(0, s.next - 1);
          q < Math.min(s.next + 3, 12);
          q++
        ) {
          const target = hoop(g, q),
            x = w * (0.21 + (target.time - g.t) * 0.27),
            cy = y + rh * target.y;
          oval(c, x, cy, Math.max(4, rh * 0.1), rh * target.r + 4, "#edae43");
          oval(
            c,
            x,
            cy,
            Math.max(2, rh * 0.065),
            rh * target.r,
            "#b1dbdb",
            false,
          );
        }
        actor(
          c,
          w * 0.21,
          y + rh * s.y,
          Math.min(54, rh * 0.55),
          s.flash === "Lift" && s.until > g.t ? 1 : 2,
        );
        if (!g.reduced && s.v < -0.22)
          for (let k = 0; k < 2; k++)
            oval(
              c,
              w * 0.21 - 22 - k * 8,
              y + rh * s.y + 6 + k * 4,
              4,
              2,
              "#fff4cc",
              false,
            );
        if (s.flash === "Delivered!" && s.until > g.t) {
          c.strokeStyle = "#f3c246";
          c.lineWidth = 3;
          c.beginPath();
          c.arc(w * 0.21, y + rh * s.y, Math.min(25, rh * 0.28), 0, 7);
          c.stroke();
        }
        rect(c, w * 0.21 - 4, y + rh * s.y + 2, 9, 7, "#a66c39");
        for (
          let q = Math.max(0, s.next - 1);
          q < Math.min(12, s.next + 1);
          q++
        ) {
          const target = hoop(g, q),
            x = w * (0.21 + (target.time - g.t) * 0.27);
          c.beginPath();
          c.ellipse(
            x,
            y + rh * target.y,
            Math.max(3, rh * 0.084),
            rh * target.r + 2,
            0,
            -Math.PI / 2,
            Math.PI / 2,
          );
          c.strokeStyle = "#c79239";
          c.lineWidth = 3;
          c.stroke();
        }
      }
      label(c, "P" + (i + 1), 22, y + rh * 0.55, 15);
      if (s.until > g.t) label(c, s.flash, w * 0.53, y + rh * 0.62, 16);
      rect(c, 0, y, w, 2, ink);
      c.restore();
    }
    return;
  }
  if (g.id === 3) {
    rect(c, 0, 0, w, h, "#c9dfbd");
    rect(c, 0, h * 0.66, w, h * 0.34, "#b7bd75");
    rect(c, 0, h * 0.22, w * 0.18, h * 0.57, "#c77753");
    poly(
      c,
      [
        [0, h * 0.24],
        [w * 0.08, h * 0.04],
        [w * 0.2, h * 0.24],
      ],
      "#8f5640",
    );
    rect(
      c,
      0,
      h * 0.39,
      w * 0.13,
      h * 0.4,
      g.phase === "watch" ? "#483f32" : "#976449",
    );
    const t = g.t - g.team[0].wait;
    if (g.phase === "watch") {
      g.animals[g.stage].forEach((ch, j) => {
        const f = (t - j * 0.72) / 1.8;
        if (f < 0 || f > 1) return;
        const x = -55 + (w + 110) * f,
          y = h * 0.6 + (g.reduced ? 0 : Math.sin(f * 30) * 3),
          size = Math.min(100, h * 0.42);
        if (ch) actor(c, x, y, size, 3 + (Math.floor(f * 12) % 2));
        else
          duck(
            c,
            x,
            y + (g.reduced ? 0 : Math.sin(f * 11) * 3),
            size,
            g.reduced ? 0 : Math.sin(f * 30),
          );
      });
    } else {
      label(
        c,
        g.phase === "answer"
          ? "How many chickens?"
          : g.animals[g.stage].filter(Boolean).length + " chickens",
        w * 0.52,
        h * 0.45,
        Math.min(32, w * 0.063),
      );
      g.seats.forEach((s, i) =>
        label(
          c,
          "P" +
            (i + 1) +
            " · " +
            s.guess +
            (g.phase === "reveal"
              ? " (±" +
                Math.abs(s.guess - g.animals[g.stage].filter(Boolean).length) +
                ")"
              : ""),
          lane * (i + 0.5),
          h * 0.83,
          Math.min(18, lane * 0.17),
        ),
      );
    }
    return;
  }
  if (g.id === 4) {
    rect(c, 0, 0, w, h * 0.6, "#a8d6d5");
    rect(c, 0, h * 0.4, w, h * 0.2, "#7eb6af");
    rect(c, 0, h * 0.6, w, h * 0.4, "#d6a275");
    const f = clamp((g.t - g.team[0].wait) / dive(g)),
      x = w * (0.15 + 0.7 * f),
      y = h * (0.12 + 0.26 * f * f);
    oval(c, x, h * 0.66, 15 + f * 38, 4 + f * 5, "#9b8165", false);
    poly(
      c,
      [
        [x - 40, y - 14],
        [x - 13, y - 10],
        [x, y],
        [x + 26, y - 16],
        [x + 43, y - 14],
        [x + 10, y + 9],
        [x - 2, y + 10],
      ],
      "#fff3d5",
    );
    g.seats.forEach((s, i) => {
      let bx = lane * (i + 0.5),
        pile = s.bank ? s.guess : g.phase === "dive" ? 0 : fries(g),
        r = Math.min(39, lane * 0.38);
      for (let j = 0; j < pile; j++)
        rect(
          c,
          bx - r * 0.75 + ((j * 17) % (r * 1.4)),
          h * 0.72 -
            13 -
            (j % 4) -
            (!g.reduced && !s.bank && j === pile - 1
              ? Math.max(0, 1 - ((g.t - g.team[0].wait) % 0.5) * 6) * 18
              : 0),
          4,
          19,
          "#f8c347",
        );
      nest(c, bx, h * 0.72, r);
      label(
        c,
        s.bank ? "Banked" : g.phase === "dive" ? "Stolen" : pile + " fries",
        bx,
        h * 0.92,
        Math.min(18, lane * 0.2),
      );
    });
    return;
  }
  if (g.id === 5) {
    g.seats.forEach((s, i) => {
      let x = lane * (i + 0.5);
      if (!live) {
        rect(c, i * lane, 26, lane - 2, h - 26, "#ead9c6");
        booth(
          c,
          x,
          h * 0.57,
          Math.min(lane * 0.92, h * 0.67),
          s.pose < 0 ? choice(g) : s.pose,
        );
      }
      label(
        c,
        s.pose >= 0 ? poses[s.pose] : poses[choice(g)],
        x,
        h * 0.9,
        Math.min(17, lane * 0.125),
        live ? "#fff3ce" : ink,
      );
    });
    if (g.phase === "reveal") {
      c.strokeStyle = "#fff4cd";
      c.lineWidth = 9;
      c.strokeRect(5, 5, w - 10, h - 10);
      g.seats.forEach((s, i) =>
        label(c, s.bank ? "✓" : "–", lane * (i + 0.5), h * 0.76, 20),
      );
    } else {
      const time = 3 - (g.t % 4);
      label(
        c,
        String(Math.max(1, Math.ceil(time))),
        w * 0.5 + 38,
        53,
        g.reduced ? 20 : 20 + 5 * (time % 1),
      );
    }
    booth(c, w / 2, 49, 48, g.seq[g.stage]);
    return;
  }
  const compact = w < 640;
  for (const [j, t] of g.team.entries()) {
    const W = compact ? w : w / 2,
      H = compact ? h / 2 : h,
      X = compact ? 0 : j * W,
      Y = compact ? j * H : 0;
    c.save();
    c.translate(X, Y);
    c.beginPath();
    c.rect(0, 0, W, H);
    c.clip();
    rect(c, 0, 0, W, H, ["#f4dfb8", "#c5dfd1"][j]);
    rect(c, 0, 0, W, 22, ["#c99564", "#81af99"][j]);
    label(
      c,
      (j ? "Clover" : "Amber") +
        " team · " +
        (g.id === 7 ? t.gate + "/6 gates" : t.score + " " + d.unit),
      W / 2,
      16,
      15,
    );
    if (g.id === 6) {
      const floor = H * 0.77;
      line(c, 0, floor + 7, W, floor + 7, "#958b66", 3);
      actor(
        c,
        W * 0.11,
        H * 0.56,
        Math.min(62, H * 0.48),
        t.launch < 0 ? 6 : 7,
      );
      const cx = W * (0.13 + 0.75 * t.x),
        lx = W * (0.13 + 0.75 * (t.launch < 0 ? landing(g) : t.landing));
      line(c, lx, floor - 16, lx, floor + 5, "#cb653f", 3);
      if (t.launch >= 0 && !t.caught) {
        const f = clamp(g.t - t.launch);
        c.save();
        c.translate(
          W * 0.11 + (lx - W * 0.11) * f,
          H * 0.5 + (floor - H * 0.5) * f - H * 0.45 * 4 * f * (1 - f),
        );
        if (!g.reduced) c.rotate(f * 6);
        egg(c, 0, 0, 9);
        c.restore();
      }
      nest(
        c,
        cx,
        floor +
          (!g.reduced && t.caught && Math.abs(t.x - t.landing) <= 0.12
            ? Math.max(0, 1 - (g.t - t.launch - 1) * 4) * 8
            : 0),
        Math.min(W * 0.09, 35),
      );
      label(
        c,
        "P" +
          (j * 2 + 1 + t.rotation) +
          " throws   /   P" +
          (j * 2 + 2 - t.rotation) +
          " catches",
        W / 2,
        H - 6,
        13,
      );
    }
    if (g.id === 7) {
      rect(c, 0, 23, W, H - 23, "#91c7be");
      for (const x of [0, W * 0.94])
        rect(c, x, 23, W * 0.06, H - 23, "#88ae79");
      for (let q = t.gate; q < 6; q++) {
        let y = H * 0.73 - ((q + 1) * 10 - t.dist) * H * 0.045;
        if (y < 24 || y > H) continue;
        let center = gateX(g, q) * W;
        line(c, W * 0.07, y, center - W * 0.19, y, "#e6e8b8", 3);
        line(c, center + W * 0.19, y, W * 0.93, y, "#e6e8b8", 3);
        for (let s of [-1, 1])
          oval(c, center + s * W * 0.19, y, 6, 6, "#f7ac62");
      }
      for (let k = 0; k < 2; k++) {
        const s = g.seats[j * 2 + k];
        if (s.until > g.t) {
          const wide = s.flash === "In sync!";
          const x = W * t.x + (k ? 1 : -1) * 17,
            y = H * 0.77;
          line(
            c,
            x,
            y,
            x + (k ? 1 : -1) * (wide ? 26 : 11),
            y + 7,
            "#eaf8d8",
            wide ? 4 : 2,
          );
        }
      }
      boat(
        c,
        W * t.x,
        H * 0.7,
        Math.min(36, H * 0.23),
        t.heading,
        g.reduced ? 100 : g.t,
        t.paddled,
      );
      label(
        c,
        Math.max(0, 70 - t.dist).toFixed(0) + " m to finish",
        W / 2,
        H - 6,
        13,
      );
    }
    if (g.id === 8) {
      const active = [0, 1, 1, 2][t.actor],
        flight = t.actor === 1 || t.actor === 3,
        f = flight ? clamp(g.t - t.arrival + 1) : 1;
      const xpos = (r: number) => W * (0.18 + 0.32 * r);
      nest(
        c,
        W * 0.86,
        H * 0.72 -
          (g.reduced
            ? 0
            : Math.max(
                0,
                ...g.seats
                  .slice(j * 3, j * 3 + 3)
                  .map((s) =>
                    s.flash === "Delivery!" ? (s.until - g.t) * 15 : 0,
                  ),
              )),
        Math.min(18, H * 0.09),
      );
      for (let r = 0; r < 3; r++) {
        const seat = j * 3 + ((r - t.rotation + 3) % 3);
        actor(
          c,
          xpos(r),
          H * 0.57,
          Math.min(W * 0.25, H * 0.42),
          r === active ? 8 : 0,
        );
        label(
          c,
          "P" + (seat + 1) + " " + ["Launch", "Middle", "Anchor"][r],
          xpos(r),
          H * 0.87,
          Math.min(14, W * 0.05),
        );
        if (r === active) {
          c.strokeStyle = t.wait > g.t ? "#bc6549" : "#527b43";
          c.lineWidth = 3;
          c.beginPath();
          c.arc(
            xpos(r),
            H * 0.54,
            Math.min(W * 0.12, H * 0.21) * (flight ? 1 + 0.5 * (1 - f) : 1),
            0,
            7,
          );
          c.stroke();
        }
      }
      if (t.wait <= g.t)
        egg(
          c,
          xpos(active) - (flight ? (1 - f) * W * 0.32 : 0),
          H * (0.39 - (flight ? 0.22 * Math.sin(f * Math.PI) : 0)),
          8,
        );
      else label(c, "Dropped!", W / 2, H * 0.35, 17);
    }
    if (g.id === 9) {
      for (let r = 0; r < 3; r++) {
        const x = (W * (r + 0.5)) / 3;
        c.save();
        c.translate(x, H * 0.83);
        const player = g.seats[j * 3 + r],
          hit =
            player.until > g.t && !["Miss", "Off beat"].includes(player.flash);
        if (hit) {
          if (!g.reduced) c.rotate((player.until - g.t) * 0.35);
          oval(c, 0, 0, 18, 9, "#ffdc80", false);
        }
        if (player.flash === "Full phrase!" && player.until > g.t)
          rect(c, -W * 0.13, -H * 0.78, W * 0.26, 5, "#ffd45f");
        const size = Math.min(H * 0.05, 14);
        c.scale(size / 14, size / 14);
        if (r === 0) {
          poly(
            c,
            [
              [-13, -6],
              [13, -6],
              [10, 8],
              [-10, 8],
            ],
            "#dd986c",
          );
          oval(c, 0, -6, 13, 4, "#ffebbd");
          line(c, -11, -13, 5, -6);
          line(c, 12, -14, -3, -7);
        } else if (r === 1) {
          poly(
            c,
            [
              [-14, 7],
              [-10, -2],
              [9, -2],
              [14, 7],
            ],
            "#92b7a9",
          );
          line(c, 9, -2, 7, -17);
          line(c, 7, -17, -10, -2, "#8a694b", 1);
        } else {
          line(c, -13, 6, 13, -7, "#354d42", 7);
          line(c, -12, 6, 12, -7, "#e4bb70", 4);
          for (let j = 0; j < 3; j++)
            oval(c, j * 4 - 2, 1 - j * 2, 1, 1, ink, false);
        }
        c.restore();
        line(c, x, 25, x, H * 0.8, "#a8aa91");
        line(c, x - W * 0.14, H * 0.73, x + W * 0.14, H * 0.73, ink, 4);
        for (const note of g.chart) {
          if (note.role !== r || note.hit[j] >= 0) continue;
          const delta = note.time - g.t,
            y = H * (0.73 - delta * 0.32);
          if (y < 25 || y > H * 0.85) continue;
          label(
            c,
            ["●", "◆", "▲"][r],
            x,
            y,
            22,
            colors[r].replace("#f1c444", "#986b26"),
          );
        }
        label(
          c,
          "P" + (j * 3 + r + 1) + " " + ["Drums", "Bass", "Whistle"][r],
          x,
          H * 0.94,
          Math.min(15, W * 0.046),
        );
      }
    }
    for (let k = 0; k < g.n / 2; k++) {
      const s = g.seats[(j * g.n) / 2 + k];
      if (s.until > g.t) {
        const span = W / (g.n / 2);
        c.save();
        c.beginPath();
        c.rect(k * span, 22, span, H - 22);
        c.clip();
        label(
          c,
          s.flash,
          k * span + span / 2,
          Math.min(H * 0.36, 41),
          Math.min(15, span * 0.2),
        );
        c.restore();
      }
    }
    rect(c, 0, 0, 2, H, ink);
    c.restore();
  }
}
