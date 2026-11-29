import fs from "node:fs";
const ink = "#203e32",
  cream = "#fff2cb",
  orange = "#ffa438";
const svg = (view, inside) =>
  '<svg xmlns="http://www.w3.org/2000/svg" width="' +
  view.split(" ")[2] +
  '" height="' +
  view.split(" ")[3] +
  '" viewBox="' +
  view +
  '">' +
  inside +
  "</svg>";
const path = (d, fill, stroke = ink, w = 4) =>
  '<path d="' +
  d +
  '" fill="' +
  fill +
  '" stroke="' +
  stroke +
  '" stroke-width="' +
  w +
  '" stroke-linejoin="round" stroke-linecap="round"/>';
function bird(body = cream, wing = "#e6c896", action = 0) {
  return (
    "<g>" +
    path(
      "M63 119q-2 17-15 24l-9-2m9 2-1 6m0-7-12 4M102 118q8 14 20 13l6-8m-6 8 9-2m-9 2 5 5",
      "none",
      ink,
      6,
    ) +
    path(
      "M63 119q-2 17-15 24l-9-2m9 2-1 6m0-7-12 4M102 118q8 14 20 13l6-8m-6 8 9-2m-9 2 5 5",
      "none",
      orange,
      3,
    ) +
    path(
      "M42 71Q23 48 13 50q-6 6 9 24Q3 64 4 74q1 13 23 24Q12 95 18 106q10 13 32 12",
      wing,
    ) +
    path(
      "M45 76Q56 63 68 64Q78 30 102 31q31-1 33 28l-4 20q-3 9-12 13-7 36-46 37-38 1-42-24-2-16 14-29Z",
      body,
    ) +
    path(
      "M81 38Q66 26 73 21q8-5 17 5Q80 7 89 6q9-1 16 15Q105 3 114 7q9 4 3 22l-5 8Z",
      "#f36a4b",
    ) +
    path("M126 68q15 8 8 21-6 10-14 1-4-8 1-16Z", "#ec6043") +
    path("M130 52q11 0 22 9l-22 8Z", orange) +
    path("M130 68l16-5-13 12Z", "#ec842e") +
    path("M115 49q5-6 10-1", "none", ink, 2.8) +
    '<ellipse cx="121" cy="56" rx="3.8" ry="5.2" fill="' +
    ink +
    '"/><circle cx="122" cy="54" r="1.4" fill="white"/><ellipse cx="113" cy="66" rx="6" ry="3" fill="#f4a876"/>' +
    (action % 2
      ? path(
          "M76 87Q65 55 42 45q-7 3 0 16-15-11-15-3 1 11 13 22-12-4-9 3 14 25 39 18",
          wing,
        )
      : path(
          "M77 86Q61 75 39 82q-5 3 6 8-20 1-15 8 7 6 21 4-9 6-3 9 22 5 32-16",
          wing,
        )) +
    path("M90 86l3 3 4-3m-7 12 3 2 3-3", "none", wing, 2.5) +
    "</g>"
  );
}
function save(n, s) {
  fs.writeFileSync("public/assets/" + n + ".svg", s);
}
save("bird", svg("0 0 155 153", bird()));
const frames = [
  "idle",
  "wing-up",
  "wing-down",
  "step-left",
  "step-right",
  "stumble",
  "reach",
  "toss",
  "catch",
  "carry",
];
save(
  "actors",
  svg(
    "0 0 2560 256",
    frames
      .map(
        (f, i) =>
          '<g transform="translate(' +
          (256 * i + 3) +
          " 8) scale(1.57) rotate(" +
          [0, -5, 2, 4, -4, 15, -9, -12, 6, 0][i] +
          ' 76 90)">' +
          bird(cream, "#efc58b", i) +
          "</g>",
      )
      .join(""),
  ),
);
for (const open of [0, 1])
  save(
    "beak-" + open,
    svg(
      "0 0 256 256",
      path("M35 70Q128 36 221 70l-93 145Z", "#ee8735", ink, 10) +
        path(
          "M35 70Q128 37 221 70l-93 " + (open ? "83" : "125") + "Z",
          "#ffb745",
          ink,
          9,
        ),
    ),
  );
const cloud = (x, y, s) =>
  '<g transform="translate(' +
  x +
  " " +
  y +
  ") scale(" +
  s +
  ')">' +
  path(
    "M0 21q6-14 18-10 4-18 22-15 11 0 17 15 14-7 22 10Z",
    "#fff7d8",
    "none",
  ) +
  "</g>";
let scene =
  '<rect width="760" height="370" fill="#b4deca"/><circle cx="583" cy="86" r="48" fill="#ffdb78"/>' +
  cloud(36, 40, 1.1) +
  cloud(321, 35, 0.72) +
  cloud(629, 106, 1.3) +
  cloud(157, 108, 0.65) +
  path(
    "M0 200q83-90 171-44 103-114 216-12 122-81 218-17 73-49 155-30v273H0Z",
    "#85baa0",
    "none",
  ) +
  path(
    "M0 180q113-36 218 4 176 57 347-20 112-44 195-27v233H0Z",
    "#649b76",
    "none",
  ) +
  path("M0 221q190-85 439-21 173 39 321-14v184H0Z", "#b6c975", "none") +
  path("M0 289q155-89 395-67 222 18 365-26v174H0Z", "#e0d881", "none") +
  path("M0 323q191-88 443-72 221 11 317-30v149H0Z", "#f3d49a", "none");
for (let i = 0; i < 22; i++) {
  let x = i * 37 - 10,
    y = 178 + Math.sin(i * 0.27) * 14;
  scene += path(
    "M" + x + " " + y + "v-17l4-4 4 3v16Z",
    "#fff0cc",
    "#69856b",
    1.3,
  );
  if (i < 21)
    scene += path(
      "M" + (x + 6) + " " + (y - 11) + "l32 " + Math.cos(i * 0.27) * 3,
      "none",
      "#fff0cc",
      4,
    );
}
scene +=
  '<g transform="translate(29 115) scale(.88) rotate(7 75 75)">' +
  bird("#aa7352", "#704e3e", 0) +
  '</g><g transform="translate(136 72) scale(1.67) rotate(-8 75 75)">' +
  bird(cream, "#e9c993", 1) +
  '</g><g transform="translate(451 173) scale(.92) rotate(7 75 75)">' +
  bird("#efb544", "#d78b33") +
  "</g>";
for (let i = 0; i < 69; i++) {
  let x = (i * 139) % 760,
    y = 247 + ((i * 59) % 124);
  scene += path(
    "M" + x + " " + y + "l4 -4m-3 4 8 -2",
    "none",
    i % 4 ? "#be9b64" : "#6c8758",
    1.8,
  );
}
for (const [x, y] of [
  [90, 116],
  [412, 108],
  [630, 218],
  [445, 175],
  [178, 62],
])
  scene += path("M" + x + " " + y + "q10-17 23-12-4 15-23 12Z", cream, ink, 2);
save("pasture", svg("0 0 760 370", scene));
fs.writeFileSync(
  "public/assets/manifest.json",
  JSON.stringify(
    {
      revision: 1,
      source: "Original procedural artwork by Flock Frenzy contributors",
      license: "CC0-1.0",
      assets: [
        {
          path: "actors.svg",
          width: 2560,
          height: 256,
          frames: frames.map((name, i) => ({
            name,
            rect: [i * 256, 0, 256, 256],
            pivot: [0.5, 0.94],
          })),
        },
        ...[0, 1].map((i) => ({
          path: "beak-" + i + ".svg",
          width: 256,
          height: 256,
          root: [0.5, 0.23],
          tip: [0.5, 0.84],
        })),
        { path: "pasture.svg", width: 760, height: 370 },
        { path: "bird.svg", width: 155, height: 153 },
      ],
    },
    null,
    2,
  ),
);
