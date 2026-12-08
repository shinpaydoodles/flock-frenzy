import { GoldenGrain } from "./golden.ts";
import { Mixer } from "./mixer.ts";
import { mountYard, departYard } from "./yard.ts";
import { opening } from "./title.ts";
import { setupDisplay } from "./display.ts";
import { gameSeats, cpuDriver } from "./solo.ts";
import "./style.css";
import "./yard.css";
import { tuning } from "./config.ts";
import {
  Ledger,
  colors,
  symbols,
  random,
  clamp,
  roundCount,
  compare,
} from "./core.ts";
import { MenuHand } from "./menu-hand.ts";
import { Ballot } from "./host.ts";
import { catalog, requirement, matchBags } from "./catalog.ts";
import {
  create,
  advance,
  input,
  outcome,
  poses,
  rice,
  type Action,
  type Game,
} from "./game.ts";
import { draw, preload } from "./art.ts";
import { icon } from "./icons.ts";
import { fit, track, newTrack } from "./tracking.ts";
import type { Camera } from "./camera.ts";
const app = document.querySelector<HTMLElement>("#app")!,
  dialog = document.querySelector<HTMLDialogElement>("dialog")!,
  params = new URLSearchParams(location.search);
const defaults = {
  mute: false,
  volume: 0.25,
  music: 0.32,
  reduced: matchMedia("(prefers-reduced-motion: reduce)").matches,
  keys: "asdjkl",
  offset: 0,
  rounds: 3,
};
let prefs = { ...defaults };
try {
  Object.assign(
    prefs,
    JSON.parse(localStorage.getItem("flock-settings") || "{}"),
  );
} catch {}
prefs.rounds = roundCount(prefs.rounds);
function save() {
  try {
    localStorage.setItem("flock-settings", JSON.stringify(prefs));
  } catch {}
  document.body.classList.toggle("still", prefs.reduced);
  mixer.refresh();
}
function audioLabel() {
  const el = document.querySelector<HTMLButtonElement>("#mute")!;
  const label = prefs.mute
    ? "Sound off"
    : mixer.blocked
      ? "Enable sound"
      : "Sound on";
  el.textContent = (prefs.mute ? "♩ " : "♫ ") + label;
  el.setAttribute("aria-label", label);
  const toggle = document.querySelector('[data-act="opening-mute"]');
  if (toggle) toggle.textContent = prefs.mute ? "Sound off" : "Sound on";
}
const mixer = new Mixer(() => prefs, audioLabel);
const sound = (
  hz?: number,
  len?: number,
  type?: OscillatorType,
  priority?: number,
) => mixer.fx(hz, len, type, priority);
const esc = (s: string) =>
  s.replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ]!,
  );
const theme = [
  "#f0c36c",
  "#a9c7ab",
  "#a9cfd3",
  "#e7a17f",
  "#b7d4cb",
  "#d8b6c4",
  "#efd0a3",
  "#a1cfc2",
  "#f1bc8f",
  "#c5b5d5",
];
const testSite = __TEST_SERVER__;
let testGame = testSite
    ? Math.max(
        0,
        catalog.findIndex((v) => v.id === params.get("game")),
      )
    : 0,
  testSeat = 0;
let n = testSite ? 1 : 2,
  mode = "pads",
  phase = "intro",
  names = Array.from({ length: 6 }, (_, i) => "P" + (i + 1)),
  ready: boolean[] = [],
  tracks = Array.from({ length: n }, newTrack),
  cam: Camera | undefined,
  camMsg = "",
  debug = false,
  loading = false,
  assetError = "",
  round = 0,
  ids: number[] = [],
  seeds: number[] = [],
  ledger = new Ledger(),
  g: Game = create(rice, 0, n, 1),
  practiced = new Set<number>(),
  remaining = 0,
  last = 0,
  acc = 0,
  back = "brief",
  reason = "",
  resuming = false,
  photo: HTMLCanvasElement | undefined,
  photoAt = -1;
function matchRandom(seed: number) {
  return {
    bags: matchBags(seed),
    course: random(seed ^ 0x50334a),
    gold: random(seed ^ 0xbefafe),
  };
}
const sharedRandom = matchRandom(crypto.getRandomValues(new Uint32Array(1))[0]);
const seededPractice =
  testSite && params.has("seed") && Number.isFinite(Number(params.get("seed")))
    ? matchRandom(Number(params.get("seed")))
    : undefined;
const randomForGroup = () =>
  seededPractice && (fill || n === 1) ? seededPractice : sharedRandom;
const d = () => (ids.length ? catalog[ids[round]] : rice);
const seats = () => Array.from({ length: n }, (_, i) => i),
  who = (i: number) =>
    "P" +
    (i + 1) +
    (names[i] === "P" + (i + 1) ? "" : " · " + esc(names[i])) +
    (isCpu(i) ? " · CPU" : ""),
  format = () =>
    testSite && n === 1
      ? "Single-player test · one selectable round"
      : n === 4 || n === 6
        ? prefs.rounds +
          " rounds · " +
          (prefs.rounds - 1) +
          " individual games and a " +
          (n === 4 ? "doubles" : "trios") +
          " finale."
        : prefs.rounds + " rounds · Every player competes individually.";
let fill = false,
  humanCount = 1,
  primarySeat = 0,
  forceTie = false;
let drive: (() => void) | undefined;
const humanSeats = () => {
  const all = seats();
  if (!testSite || !fill || n === 1) return all;
  return [primarySeat, ...all.filter((i) => i !== primarySeat)]
    .slice(0, humanCount)
    .sort((a, b) => a - b);
};
const isCpu = (i: number) =>
  testSite && fill && n > 1 && !humanSeats().includes(i);
function resetRoster() {
  session = undefined;
  prior = [];
  host = -1;
  groupSize = 0;
  hostNotice = "";
}
function cpuPicker() {
  if (!testSite || n < 2) return "";
  const options = (values: number[], selected: number, prefix = "") =>
    values
      .map(
        (i) =>
          '<option value="' +
          i +
          '"' +
          (i === selected ? " selected" : "") +
          ">" +
          prefix +
          i +
          "</option>",
      )
      .join("");
  return (
    '<fieldset class="setting-group lab"><legend>Multiplayer testing</legend><label><input type="checkbox" id="cpu-fill" ' +
    (fill ? "checked" : "") +
    "> Fill empty seats with CPU</label>" +
    (fill
      ? '<label>Human seats<select id="human-count">' +
        options(
          seats().map((i) => i + 1),
          humanCount,
        ) +
        '</select></label><label>Your seat<select id="primary-seat">' +
        options(
          seats().map((i) => i + 1),
          primarySeat + 1,
          "P",
        ) +
        "</select></label><p>" +
        seats()
          .map((i) => "P" + (i + 1) + " " + (isCpu(i) ? "CPU" : "Human"))
          .join(" · ") +
        "</p>"
      : "") +
    (fill
      ? '<label><input type="checkbox" id="force-tie" ' +
        (forceTie ? "checked" : "") +
        "> Force a tied ranking for Golden Grain practice</label>"
      : "") +
    "</fieldset>"
  );
}
let keyTest = false,
  peakKeys = 0;
let pulseAt: number[] = [];
let owners = new Map<number, string>();
function release(keepCamera = false) {
  owners.clear();
  pulseAt = [];
  g.seats.forEach((s) => {
    s.held = false;
  });
  if (keepCamera) return;
  tracks.forEach((s) => {
    s.armed = false;
    s.wing = false;
    s.neutralSince = -1;
  });
}
const hand = new MenuHand();
let host = -1,
  groupSize = 0,
  ballot = new Ballot([]),
  scanAt = 0,
  highlight = 0,
  nodArmed = false,
  registrationReturn = "ready",
  voteReturn = "ready",
  hostNotice = "",
  continuing = false;
type Standing = { number: number; totals: number[]; labels: string[] };
let session: Standing | undefined,
  archived: Standing | undefined,
  prior: number[] = [],
  matchNo = 1;
let reactions: number[] = [];
let gold: GoldenGrain | undefined,
  goldFreeze: number | undefined,
  goldPractice = false;
const goldPracticed = new Set<number>();
const goldRng = () => randomForGroup().gold();
function participating(i: number) {
  return !!gold?.participants.includes(testSite && n === 1 ? testSeat : i);
}
let registrationGame = create(rice, -1, n, 1);
const menuPhase = () =>
  ["ready", "brief", "paused", "result", "final"].includes(phase);
const need = (i: number) =>
  phase === "gold"
    ? participating(i)
      ? "dip"
      : "present"
    : requirement(g, testSite && n === 1 ? testSeat : i);
const verified = (i: number) =>
  isCpu(i) ||
  (mode === "pads"
    ? ready[i]
    : tracks[i].valid && tracks[i].learned.has(need(i)));
function openVote(destination = "ready", voters = humanSeats()) {
  if (testSite && voters.length === 1) {
    host = voters[0];
    groupSize = n;
    hostNotice = "P" + (host + 1) + " is your host.";
    if (destination === "lobby") stopCamera();
    change(destination);
    return;
  }
  voteReturn = destination;
  ballot = new Ballot(voters);
  scanAt = performance.now();
  highlight = voters[0];
  nodArmed = false;
  change("vote");
}
function registered() {
  const destination = registrationReturn;
  registrationReturn = "ready";
  if (host >= 0 && groupSize === n) {
    change("ready");
    return;
  }
  openVote(destination);
}
function choose(candidate: number) {
  if (phase !== "vote" || !ballot.choices.includes(candidate)) return;
  if (ballot.selected !== candidate) {
    ballot.selected = candidate;
    render();
    return;
  }
  ballot.confirm();
  nodArmed = false;
  scanAt = performance.now();
  highlight = ballot.choices[0];
  if (ballot.winner >= 0) {
    host = ballot.winner;
    groupSize = n;
    hostNotice =
      (ballot.randomTie ? "Runoff tied. Random draw: " : "") +
      "P" +
      (host + 1) +
      " is your host.";
    if (voteReturn === "lobby") stopCamera();
    change(voteReturn);
  } else render();
}
let phoneCamera = false;
function stopCamera() {
  hand.stop();
  cam?.stop();
  cam = undefined;
}
let phaseAt = 0;
let filter = "All",
  selected: number | null = null,
  standalone: number | null = null,
  preview: Game | undefined;
let titleElapsed = false,
  titleLoaded = false,
  titleFailure = false;
function titleActions() {
  if (phase !== "intro" || !titleElapsed) return;
  const box = document.querySelector("#title-actions")!;
  box.innerHTML = titleFailure
    ? "<span>Lobby artwork could not load.</span>" + btn("load-title", "Retry")
    : !titleLoaded
      ? "Loading the farm…"
      : btn("enter", "Play ▸", "primary") +
        btn("opening-mute", prefs.mute ? "Sound off" : "Sound on");
}
async function loadTitle() {
  titleLoaded = false;
  titleFailure = false;
  titleActions();
  void mixer.preload().catch(() => {});
  try {
    await Promise.all([
      preload(),
      document.fonts.load("18px Lilita"),
      document.fonts.load("16px Barlow"),
    ]);
    titleLoaded = true;
  } catch {
    titleFailure = true;
  }
  titleActions();
}
const kind = (i: number) => catalog[i].format ?? "Individual";
const descriptions = [
  "Aim, dip and lift your beak through individual kernels.",
  "Race with an egg balanced on a wobbling spoon.",
  "Flap and coast through the passing mail hoops.",
  "Count the chickens in each parade and enter your guess.",
  "Bank your growing pile of fries before the gull dives.",
  "Copy each wing pose before the shutter clicks.",
  "Throw the egg and steer your teammate’s nest under it.",
  "Pair paddle strokes to steer through six river gates.",
  "Time each catch and pass to move an egg through three stations.",
  "Play drums, bass or whistle as notes cross your hit line.",
];
function details(i: number) {
  selected = i;
  const v = catalog[i],
    required = v.format === "2v2" ? 4 : v.format === "3v3" ? 6 : Math.max(2, n),
    fits = required === n;
  preview = create(v, i, required, 571);
  preview.reduced = prefs.reduced;
  modal(
    v.name,
    '<canvas class="preview stage" aria-label="Animated game example"></canvas><p><b>Goal</b> · ' +
      v.goal +
      "</p><p><b>Camera</b> · " +
      v.cam +
      "</p><p><b>Touch / keys</b> · " +
      v.pad +
      "</p>" +
      (fits
        ? ""
        : "<p>This game needs " +
          (v.format ? required + " players" : "2–6 players") +
          ".</p>") +
      btn(
        fits ? "single" : "set-count",
        fits ? "Play this game" : "Set up " + required + " players",
        "primary",
      ),
  );
}
function change(p: string) {
  const goingLive = phase === "count" && p === "play" && mode === "camera";
  phaseAt = performance.now();
  if (!["ready", "brief", "paused", "result", "final"].includes(p)) hand.stop();
  else hand.hide(true);
  phase = p;
  if (p === "play")
    tracks.forEach((s) => {
      s.requiredSince = -1;
    });
  mixer.scene(p, d().id === "barnyard-band");
  // Countdown frames already establish neutral. Preserve held gestures at GO too.
  release(goingLive);
  acc = 0;
  photo = undefined;
  photoAt = -1;
  if (cam) cam.enabled = p !== "lobby";
  render();
}
function btn(a: string, t: string, cls = "") {
  return '<button data-act="' + a + '" class="' + cls + '">' + t + "</button>";
}
const ordinal = (place: number) =>
  place + (["st", "nd", "rd"][place - 1] ?? "th");
function panel(html: string, cls = "") {
  return '<section class="arena ' + cls + '">' + html + "</section>";
}
function modal(title: string, html: string) {
  hand.hide(true);
  dialog.innerHTML =
    btn("close", "×", "close") + "<h2>" + title + "</h2>" + html;
  if (!dialog.open) dialog.showModal();
}
function modalHelp() {
  mixer.scene("lobby", false);
  modal(
    "How to play",
    '<div class="helpbody"><p>Gather 2–6 players around one screen. Choose your flock size and controls, then have each seat check in.</p><p>Practice each game before the countdown. Choose 3–10 rounds per match. Four players finish with doubles and six finish with trios.</p><p>Individual places earn +10, +9, +8, +7, +6 and +5 in order. Winning teammates earn +10 each and runners-up earn +9 each. Tied places play Golden Grain. An exact final tie shares the points. Your seat number and symbol stay with you all match.</p></div>' +
      btn("close", "Got it", "primary"),
  );
}
function settings() {
  mixer.scene("lobby", false);
  const switches = (id: string, label: string, on: boolean) =>
    `<label class="switch-row"><span>${label}</span><input id="${id}" type="checkbox" role="switch" ${on ? "checked" : ""}></label>`;
  modal(
    "Settings",
    `<button data-act="help">How to Play</button><fieldset class="setting-group"><legend>Sound &amp; timing</legend><label class="volume-row" for="music">Music <output id="music-val">${Math.round(prefs.music * 100)}%</output></label><input id="music" type="range" min="0" max="1" step=".05" value="${prefs.music}"><label class="volume-row" for="volume">Effects <output id="fx-val">${Math.round(prefs.volume * 100)}%</output></label><input id="volume" type="range" min="0" max="1" step=".05" value="${prefs.volume}"><label class="setting-row">Band input offset <span><input id="offset" type="number" min="-400" max="400" value="${prefs.offset}"> ms</span></label></fieldset>
  <fieldset class="setting-group"><legend>Display</legend>${switches("motion", "Reduced motion", prefs.reduced)}${testSite && (fill || n === 1) ? switches("debug", "Tracking overlay", debug) : ""}</fieldset>
  <fieldset class="setting-group"><legend>Player controls</legend>${seats()
    .map(
      (i) =>
        `<div class="player-setting"><b style="background:${colors[i]}">${symbols[i]} P${i + 1}</b><label>Name<input maxlength="14" type="text" data-name="${i}" value="${esc(names[i])}"></label><label>Key<input maxlength="1" data-key="${i}" value="${esc(prefs.keys[i])}"></label></div>`,
    )
    .join("")}</fieldset>
  <p id="error" role="alert"></p><div class="settings-footer">${btn("reset", "Reset preferences")}${btn("apply", "Save settings", "primary")}</div>`,
  );
  dialog.querySelector<HTMLInputElement>("#music")!.oninput = (e) => {
    dialog.querySelector<HTMLOutputElement>("#music-val")!.value =
      Math.round(Number((e.target as HTMLInputElement).value) * 100) + "%";
  };
  dialog.querySelector<HTMLInputElement>("#volume")!.oninput = (e) => {
    dialog.querySelector<HTMLOutputElement>("#fx-val")!.value =
      Math.round(Number((e.target as HTMLInputElement).value) * 100) + "%";
  };
}
function cards() {
  return catalog
    .map((v, i) =>
      filter !== "All" && kind(i) !== filter
        ? ""
        : '<button class="card" data-card="' +
          i +
          '"><div class="thumb" style="--t:' +
          theme[i] +
          '"><img src="./assets/' +
          v.id +
          '.svg" alt=""></div><div class="cardcopy"><strong>' +
          v.name +
          "</strong><small>" +
          (i < 6 ? "Individual" : i < 8 ? "2 vs 2" : "3 vs 3") +
          "</small><span>" +
          descriptions[i] +
          "</span></div></button>",
    )
    .join("");
}
function labPicker() {
  if (!testSite || n !== 1) return "";
  const def = catalog[testGame],
    slots = gameSeats(def),
    sample = create(def, testGame, slots, 1);
  return `<fieldset class="setting-group lab"><legend>Solo testing</legend><label>Minigame<select id="test-game">${catalog.map((g, i) => `<option value="${i}" ${testGame === i ? "selected" : ""}>${g.name}</option>`).join("")}</select></label>${slots > 1 ? `<label>Your seat<select id="test-seat">${Array.from({ length: slots }, (_, i) => `<option value="${i}" ${testSeat === i ? "selected" : ""}>P${i + 1} · ${def.role?.(sample, i)}</option>`).join("")}</select></label><small>Simulated players fill the other seats.</small>` : ""}</fieldset>`;
}
function lobby() {
  return (
    '<section class="yard-sign"><h1>Gather your flock</h1><h3>Players</h3><div class="counts" style="--choices:' +
    (testSite ? 6 : 5) +
    '">' +
    (testSite ? [1, 2, 3, 4, 5, 6] : [2, 3, 4, 5, 6])
      .map((k) => btn("n" + k, "" + k, "num " + (n === k ? "selected" : "")))
      .join("") +
    "</div>" +
    (n === 1
      ? ""
      : '<div class="round-setting"><h3>Rounds</h3><div class="stepper" role="group" aria-label="Rounds"><button data-act="fewer" aria-label="Fewer rounds" ' +
        (prefs.rounds === 3 ? "disabled" : "") +
        '>−</button><output aria-live="polite">' +
        prefs.rounds +
        '</output><button data-act="more" aria-label="More rounds" ' +
        (prefs.rounds === 10 ? "disabled" : "") +
        ">+</button></div></div>") +
    (host >= 0 && groupSize === n
      ? "<p>" + hostNotice + " " + btn("change-host", "Change host") + "</p>"
      : "") +
    labPicker() +
    (testSite ? cpuPicker() : "") +
    '<div class="controls-label"><h3>Controls</h3><button id="help">How to Play</button></div><div class="modes">' +
    btn(
      "pads",
      icon("keys") + "Touch / keys",
      mode === "pads" ? "selected" : "",
    ) +
    btn(
      "camera",
      icon("camera") + "Camera",
      mode === "camera" && !phoneCamera ? "selected" : "",
    ) +
    btn(
      "phone",
      "Phone camera",
      mode === "camera" && phoneCamera ? "selected" : "",
    ) +
    "</div>" +
    '<p class="yard-format">' +
    format() +
    "</p>" +
    btn("ready", "Ready check <span>➜</span>", "primary start") +
    (archived ? btn("standings", "Last match standings") : "") +
    "</section>"
  );
}
const pad = (i: number, small: string) =>
  '<button class="pad" data-seat="' +
  i +
  '" style="--seat:' +
  colors[i] +
  '"><b>' +
  symbols[i] +
  " " +
  (n === 1 && phase !== "ready" && d().format
    ? "You · P" + (testSeat + 1)
    : who(i)) +
  "</b><small>" +
  small +
  "</small></button>";
const pads = (labels: (i: number) => string) =>
  '<div class="pads" style="--n:' +
  n +
  '">' +
  seats()
    .map((i) => pad(i, labels(i)))
    .join("") +
  "</div>";
function posePickers() {
  return mode === "pads" && g.id === 5
    ? '<div class="posebuttons">' +
        humanSeats()
          .map(
            (i) =>
              "<label>P" +
              (i + 1) +
              ' <select data-pose="' +
              i +
              '"><option value="-1">Scan poses</option>' +
              poses
                .map((p, j) => '<option value="' + j + '">' + p + "</option>")
                .join("") +
              "</select></label>",
          )
          .join("") +
        "</div>"
    : "";
}
function controls() {
  return mode === "camera" ? d().cam : d().pad;
}
function role(i: number) {
  return d().role?.(g, i) ?? "Individual";
}
function seatText(i: number) {
  if (n === 1 && phase !== "ready") i = testSeat;
  let s = g.seats[i];
  if (phase === "ready") {
    const label = d().role
      ? role(testSite && n === 1 ? testSeat : i) + " · "
      : "";
    return (
      label +
      (verified(i)
        ? "✓ Ready"
        : mode === "camera"
          ? tracks[i].status
          : "Press " + prefs.keys[i].toUpperCase())
    );
  }
  return (
    (!!d().format
      ? (i < g.n / 2 ? "Amber" : "Clover") + " · " + role(i) + " · "
      : "") +
    (phase === "brief" && practiced.has(i)
      ? "✓ Practiced"
      : isCpu(i)
        ? "Automatic"
        : mode === "pads"
          ? prefs.keys[testSite && n === 1 ? 0 : i].toUpperCase()
          : "Camera") +
    " · " +
    (g.id === 5 ? (poses[s.pose] ?? "Choose pose") : outcome(d(), g)[i].metric)
  );
}
function heading(tag: string, title: string, control = "") {
  return (
    '<div class="gamehead"><div><div class="eyebrow">' +
    tag +
    "</div><h1>" +
    title +
    "</h1></div>" +
    control +
    "</div>"
  );
}
// Size the video inside the space left by the real controls and player labels.
const stageSizer = new ResizeObserver(([entry]) => {
  const arena = entry.target.parentElement;
  if (arena && entry.contentRect.height > 0)
    arena.style.setProperty("--slot-height", entry.contentRect.height + "px");
});
function layoutStage() {
  stageSizer.disconnect();
  const stage = app.querySelector<HTMLCanvasElement>(
    ".arena.play canvas, .arena .camera-stage",
  );
  if (!stage) return;
  const arena = stage.parentElement!;
  if (!arena.classList.contains("play")) {
    const controls = document.createElement("div");
    controls.className = "camera-controls";
    for (const child of Array.from(arena.children)) {
      if (child !== stage && !child.classList.contains("pads"))
        controls.append(child);
    }
    arena.prepend(controls);
  }
  const slot = document.createElement("div");
  slot.className = "stage-slot";
  stage.before(slot);
  slot.append(stage);
  stageSizer.observe(slot);
}
function render() {
  document.querySelector("#announcement")!.textContent =
    phase === "result"
      ? d().name + " results"
      : phase === "brief"
        ? "Round briefing · " + d().name
        : phase === "final"
          ? "Final scoreboard"
          : phase;
  document.title =
    (phase === "lobby" ? "Party Arcade" : phase) + " · Flock Frenzy";
  let html = "";
  document.body.classList.toggle("opening-screen", phase === "intro");
  document.querySelector<HTMLButtonElement>("#lineup")!.hidden = ![
    "lobby",
    "lineup",
  ].includes(phase);
  const backButton = document.querySelector<HTMLButtonElement>("#nav-back")!;
  backButton.hidden = !["lobby", "vote", "brief", "count", "play"].includes(
    phase,
  );
  backButton.title =
    phase === "lobby"
      ? "Back to title"
      : ["count", "play"].includes(phase)
        ? "Back to pause menu"
        : phase === "brief"
          ? "Back to ready check"
          : "Leave host voting";
  document.querySelector<HTMLButtonElement>("#quit")!.hidden = [
    "intro",
    "lobby",
    "lineup",
    "paused",
    "final",
  ].includes(phase);
  if (phase === "intro") html = opening;
  if (phase === "lineup")
    html = panel(
      heading(
        "Party arcade",
        "Game Lineup",
        btn("back-lineup", "Back to Lobby"),
      ) +
        '<div class="filters">' +
        ["All", "Individual", "2v2", "3v3"]
          .map((k) => btn("filter-" + k, k, k === filter ? "selected" : ""))
          .join("") +
        '</div><div class="cards">' +
        cards() +
        "</div>",
    );
  if (phase === "lobby") html = lobby();
  if (phase === "register")
    html = panel(
      heading("Match setup", "Seat registration", btn("lobby", "Back")) +
        (mode === "camera"
          ? (testSite && humanSeats().length === 1
              ? "<p>Face the camera from the center of the frame.</p>"
              : "<p>Face the screen in seat order. Keep your head in your lane.</p>") +
            (phoneCamera
              ? '<div id="pairing"><h2>Pair your phone</h2><p>Use the same Wi-Fi. Scan this code with your phone, then place it sideways near the TV.</p><img id="pair-code" alt="Phone pairing QR code"><small>PeerJS Cloud connects the devices. Video travels directly to this screen.</small></div><canvas class="stage" hidden></canvas>'
              : '<canvas class="stage"></canvas>')
          : "<p>Each numbered seat has a touch pad and a keyboard key.</p>") +
        pads((i) =>
          isCpu(i)
            ? "Ready"
            : mode === "pads"
              ? "Key " + prefs.keys[i].toUpperCase()
              : "Step into view",
        ) +
        '<p id="status"></p>' +
        (mode === "camera"
          ? (phoneCamera
              ? btn("repair", "New QR code") +
                btn("local-camera", "Use laptop camera")
              : "") + btn("fallback", "Use touch / keys")
          : btn("registered", "Continue", "primary")),
    );
  if (phase === "vote")
    html = panel(
      heading(
        ballot.runoff ? "Host runoff" : "Seat registration",
        "Choose your host",
      ) +
        "<p>The host starts rounds and controls the menus.</p><h2>P" +
        (ballot.voter + 1) +
        "’s ballot</h2><p>" +
        (ballot.selected < 0
          ? "Nod or press " +
            prefs.keys[ballot.voter].toUpperCase() +
            " when your candidate is highlighted, or tap their card."
          : "P" +
            (ballot.selected + 1) +
            " selected. Return to neutral and nod again, press your key again, or tap the selected card to confirm.") +
        '</p><div class="actions">' +
        ballot.choices
          .map((i) =>
            btn(
              "vote-" + i,
              "P" + (i + 1),
              i === ballot.selected ? "primary" : "",
            ),
          )
          .join("") +
        "</div>" +
        (mode === "camera" ? btn("fallback", "Use touch / keys") : ""),
    );
  if (phase === "ready")
    html = panel(
      heading(
        (ids.length > 1 ? "Match " + matchNo + " · " : "") +
          (ids.length > 1
            ? "Round " + (round + 1) + " of " + ids.length + " · "
            : "") +
          "Ready check · " +
          hostNotice,
        d().name,
        btn("lobby", "Back"),
      ) +
        "<p>" +
        d().goal +
        " " +
        controls() +
        " " +
        (mode === "camera"
          ? testSite && humanSeats().length === 1
            ? "Use the center of the camera frame. Follow your seat’s prompt."
            : "Stand or sit in numbered order. Follow each seat’s prompt. Tap a seat to retry calibration."
          : "Each player taps their pad or presses their own key. Try your keys together. If a key is missed, use touch or camera.") +
        "</p>" +
        (mode === "camera" ? '<canvas class="stage"></canvas>' : "") +
        pads(seatText) +
        '<div class="notice" id="status"></div><div class="actions">' +
        btn("begin", "Start round", "primary") +
        (!continuing ? btn("practice", "Practice round") : "") +
        (mode === "camera" ? btn("fallback", "Use touch / keys") : "") +
        (mode === "pads"
          ? btn(
              "rollover",
              keyTest ? "Finish key check" : "Test simultaneous keys",
            )
          : "") +
        btn("assets", "Retry loading") +
        "</div>",
    );
  if (["brief", "play", "count"].includes(phase))
    html = panel(
      heading(
        "Round " +
          (round + 1) +
          " of " +
          ids.length +
          " · " +
          (!d().format
            ? "Individual"
            : d().format === "2v2"
              ? "Doubles"
              : "Trios"),
        d().name,
        phase === "play"
          ? btn("pause", "Ⅱ Pause")
          : '<span class="timer" id="clock"></span>',
      ) +
        (phase === "brief"
          ? "<p>" +
            d().goal +
            " " +
            controls() +
            '</p><div class="info">Practice round · ' +
            (!d().format
              ? "Places earn +10 through +5 in order. Tied places play Golden Grain. An exact final tie shares the points."
              : "Winning teammates earn +10 each. Runners-up earn +9 each. An unresolved draw earns +9.5 each.") +
            "</div>"
          : "") +
        '<div class="hud" id="hud"></div><canvas class="stage" aria-label="Game field"></canvas>' +
        pads(seatText) +
        (phase === "play" || phase === "brief" ? posePickers() : "") +
        (phase === "brief"
          ? '<div class="actions">' +
            btn("count", "Begin countdown", "primary") +
            btn("pause", "Match options") +
            "</div>"
          : "") +
        (phase === "count"
          ? '<div class="countdown" id="countdown"></div>'
          : ""),
      "play",
    );
  if (phase === "paused")
    html = panel(
      heading("Match paused", "Take a breather") +
        "<p>" +
        esc(reason) +
        '</p><div class="actions">' +
        btn("resume", "Resume", "primary") +
        btn("retry", "Retry round") +
        btn(
          "new-host",
          tracks[host]?.valid || mode === "pads"
            ? "Change host"
            : "Choose a new host",
        ) +
        btn("cal", "Ready check") +
        (mode === "camera" ? btn("fallback", "Restart in touch / keys") : "") +
        btn("exit", "Quit match", "quit-action") +
        "</div>",
    );
  if (phase === "gold" && gold?.contest) {
    const group = gold.contest;
    html = panel(
      heading(
        "SUDDEN DEATH · Round " + (round + 1) + " of " + ids.length,
        "Golden Grain",
      ) +
        "<p>" +
        (d().format
          ? "Team victory · Amber vs Clover"
          : "Places " +
            ordinal(group.place) +
            "–" +
            ordinal(group.place + group.units.length - 1) +
            " · " +
            gold.participants.map(who).join(" / ")) +
        "</p><p>Peck, tap your grain, or press your key when it turns gold. An early strike forfeits the cue.</p>" +
        '<h2 id="gold-cue" aria-live="polite"></h2><div class="gold-lanes">' +
        gold.participants
          .map(
            (i) =>
              '<button class="grain-pad" data-seat="' +
              (n === 1 && i === testSeat ? 0 : i) +
              '" ' +
              (isCpu(i) || (n === 1 && i !== testSeat) ? "disabled" : "") +
              ' style="--seat:' +
              colors[i] +
              '"><b>' +
              who(i) +
              (d().format ? (i < g.n / 2 ? " · Amber" : " · Clover") : "") +
              '</b><img src="./assets/beak-0.svg" alt=""><i aria-hidden="true"></i><small></small></button>',
          )
          .join("") +
        "</div>",
    );
  }
  if (phase === "result" || phase === "final") {
    let final = phase === "final",
      rec = ledger.rounds.get(round)!,
      tot = g.seats.map((_, i) => ledger.total(i) + (prior[i] ?? 0)),
      high = Math.max(...tot),
      win = g.seats
        .map((_, i) => i)
        .filter((i) => Math.abs(tot[i] - high) < 1e-7);
    html = panel(
      heading(
        (ids.length > 1 ? "Match " + matchNo + " · " : "") +
          (final
            ? "Final scoreboard"
            : "Round " + (round + 1) + " of " + ids.length + " results"),
        final
          ? testSite && n === 1
            ? "Solo test complete"
            : (win.length > 1 ? "Joint winners" : "Winner") +
              " · " +
              win.map(who).join(" & ")
          : d().name,
      ) +
        '<table class="stats"><thead><tr><th>Place</th><th>Player</th>' +
        (final
          ? ids.map((_, j) => "<th>R" + (j + 1) + "</th>").join("")
          : "<th>Raw result</th><th>Points earned</th>") +
        (final && ids.length > 1 ? "<th>This match</th>" : "") +
        "<th>" +
        (ids.length === 1 ? "Standalone total" : "Running total") +
        "</th></tr></thead><tbody>" +
        g.seats
          .map((_, i) => i)
          .sort((a, b) =>
            final
              ? tot[b] - tot[a]
              : compare(rec.rows[a].order, rec.rows[b].order),
          )
          .map((i) => {
            const teamSize = !final && d().format ? g.n / 2 : 1;
            const ahead = final
              ? tot.filter((v) => v > tot[i]).length
              : rec.rows.filter((r) => compare(r.order, rec.rows[i].order) < 0)
                  .length / teamSize;
            const place = ahead + 1;
            const player =
              symbols[i] +
              " " +
              who(i) +
              (testSite && n === 1
                ? i === testSeat
                  ? " · You"
                  : " · Simulated"
                : "");
            const team =
              teamSize > 1 ? (i < teamSize ? "Amber" : "Clover") : "";
            const row = rec.rows[i];
            const metric =
              i % teamSize === 0
                ? '<td rowspan="' +
                  teamSize +
                  '">' +
                  (team ? "<strong>" + team + "</strong> · " : "") +
                  esc(row.metric) +
                  (row.resolution
                    ? '<small class="tie-note" title="' +
                      esc(row.resolution) +
                      '">Golden Grain</small>'
                    : "") +
                  "</td>"
                : "";
            return (
              '<tr data-player="' +
              i +
              '" class="' +
              (place === 1 ? "victor" : "") +
              '"><td>' +
              ordinal(place) +
              "</td><td>" +
              player +
              "</td>" +
              (final
                ? [...ledger.rounds.values()]
                    .map((r) => "<td>+" + r.pts[i] + "</td>")
                    .join("")
                : metric + "<td>+" + rec.pts[i] + "</td>") +
              (final && ids.length > 1
                ? "<td>" + ledger.total(i) + "</td>"
                : "") +
              "<td>" +
              tot[i] +
              "</td></tr>"
            );
          })
          .join("") +
        '</tbody></table><div class="actions">' +
        (final
          ? (ids.length === 1
              ? btn("again", "Play again", "primary") +
                btn("another", "Choose another game")
              : btn("continue-match", "Continue with scores", "primary") +
                btn("reset-match", "New match · reset scores")) +
            btn("lobby", "Back to lobby")
          : btn(
              "next",
              round + 1 === ids.length ? "View final standings" : "Continue",
              "primary",
            )) +
        "</div>",
      "scores",
    );
  }
  if (mode === "camera" && host >= 0 && menuPhase())
    html += '<p class="host-help" id="host-help"></p>';
  document.body.classList.toggle("in-yard", phase === "lobby");
  if (phase === "lobby") mountYard(app, html, n, prefs.reduced);
  else {
    const pairing =
      phase === "register" && phoneCamera
        ? app.querySelector("#pairing")
        : null;
    app.innerHTML = html;
    if (pairing && cam) app.querySelector("#pairing")?.replaceWith(pairing);
    if (phase === "register" && phoneCamera && cam?.stream) {
      app.querySelector("#pairing")?.remove();
      app.querySelector("canvas.stage")?.removeAttribute("hidden");
    }
  }
  if (
    mode === "camera" &&
    (["ready", "register"].includes(phase) || [0, 5].includes(g.id))
  ) {
    const c = app.querySelector("canvas");
    if (c) {
      c.classList.add("camera-stage");
    }
  }
  layoutStage();
  sync();
  const h = phase === "lobby" ? null : app.querySelector("h1");
  if (h) {
    h.tabIndex = -1;
    h.focus({ preventScroll: true });
  }
}
function sync() {
  const hint = document.getElementById("host-help");
  if (hint) {
    const message = hand.unavailable
      ? "Hand cursor unavailable. Use touch, click, or focus a button and press Enter."
      : "Host P" +
        (host + 1) +
        " · Raise two fingers and hold over a button to select. You can also click, tap or press Enter.";
    if (hint.textContent !== message) hint.textContent = message;
  }

  if (phase === "register") {
    document.querySelector("#status")!.textContent = camMsg;
    if (mode === "camera")
      app
        .querySelectorAll<HTMLElement>("[data-seat]")
        .forEach(
          (el, i) =>
            (el.querySelector("small")!.textContent = isCpu(i)
              ? "Ready"
              : tracks[i].valid
                ? "Present"
                : "Step into view"),
        );
  }
  if (phase === "vote") {
    highlight =
      ballot.choices[
        Math.floor(Math.max(0, performance.now() - scanAt) / 1300) %
          ballot.choices.length
      ];
    app
      .querySelectorAll<HTMLButtonElement>("[data-act^=vote-]")
      .forEach((el) =>
        el.classList.toggle(
          "vote-highlight",
          Number(el.dataset.act!.slice(5)) ===
            (ballot.selected < 0 ? highlight : ballot.selected),
        ),
      );
  }
  if (phase === "ready") {
    document.querySelector<HTMLElement>("#status")!.textContent =
      assetError || camMsg || (loading ? "Loading artwork…" : "");
    (app.querySelector("[data-act=begin]") as HTMLButtonElement).disabled =
      loading || !!assetError || !seats().every(verified);
    const practice = app.querySelector<HTMLButtonElement>(
      "[data-act=practice]",
    );
    if (practice)
      practice.disabled = !seats().every(verified) || loading || !!assetError;
    (app.querySelector("[data-act=assets]") as HTMLElement).hidden =
      !assetError;
  }
  if (["ready", "brief", "play", "count"].includes(phase)) {
    for (const el of app.querySelectorAll<HTMLElement>("[data-seat]")) {
      const i = Number(el.dataset.seat);
      const confirmed =
        phase === "ready" && (mode === "camera" ? verified(i) : ready[i]);
      el.classList.toggle("confirmed", !!confirmed);
      el.querySelector("small")!.textContent = seatText(i);
    }
    const hud = document.querySelector("#hud");
    app.querySelectorAll<HTMLSelectElement>("[data-pose]").forEach((el) => {
      el.value = String(g.seats[Number(el.dataset.pose)].pose);
    });
    if (hud)
      hud.textContent =
        (phase === "brief"
          ? "Practice · "
          : Math.max(0, Math.ceil(g.limit - g.t)) + "s · ") + g.prompt;
    let cd = document.querySelector("#countdown");
    if (cd) cd.textContent = String(Math.ceil(remaining));
  }
}
async function load() {
  loading = true;
  assetError = "";
  try {
    await preload();
  } catch {
    assetError = "Artwork failed to load. Retry loading to continue.";
  }
  loading = false;
  if (phase === "ready") sync();
}
async function setup() {
  stopCamera();
  keyTest = false;
  peakKeys = 0;
  ready = seats().map(() => false);
  tracks = seats().map(newTrack);
  camMsg = "";
  if (registrationReturn !== "lobby") {
    if (!ids.length) startMatch();
    else if (!continuing) fresh();
  }
  registrationGame = create(rice, -1, n, 1);
  change("register");
  if (mode === "pads" && host >= 0 && groupSize === n) registered();
  void load();
  if (mode === "camera") {
    const { Camera } = await import("./camera.ts");
    if (mode !== "camera" || phase !== "register") return;
    const instance = new Camera(
      humanSeats().length,
      (poses, t) => {
        if (instance !== cam || t * 1000 < phaseAt) return;

        if (["ready", "result", "final"].includes(phase)) {
          tracks.forEach((seat, i) => {
            if (
              !seat.valid &&
              seat.seen >= 0 &&
              t - seat.seen > tuning.tracking.pause
            )
              tracks[i] = newTrack();
          });
        }
        const v = instance.video;
        const humans = humanSeats();
        track(
          humans.map((i) => tracks[i]),
          poses.map((p) =>
            p.map((q) =>
              fit(q, v.videoWidth, v.videoHeight, v.videoWidth, v.videoHeight),
            ),
          ),
          t,
          phase === "ready" ||
            (phase === "gold" &&
              goldPractice &&
              !!gold &&
              t * 1000 < gold.startAt - 3000),
          (lane, kind, x, y, pose, fromX, fromY) => {
            const i = humans[lane];
            if (phase === "gold") {
              if (kind === "peck" && goldFreeze === undefined) {
                const seat = testSite && n === 1 ? testSeat : i;
                goldPracticed.add(seat);
                gold?.press(seat, t * 1000);
              }
              return;
            }
            if (!["play", "brief"].includes(phase)) return;
            if (
              (kind === "peck" && d().gesture !== "peck") ||
              (kind === "pulse" && d().gesture !== undefined) ||
              (kind === "pose" && d().gesture !== "pose")
            )
              return;
            act(i, {
              kind,
              x,
              y: (y * 0.8) / 0.6,
              fromX,
              fromY: (fromY * 0.8) / 0.6,
              pose,
              camera: true,
              at: t * 1000,
            });
          },
          (i) =>
            ["register", "vote"].includes(phase) ? "present" : need(humans[i]),
        );
        if (
          phase === "register" &&
          humans.every(
            (i) => tracks[i].valid && tracks[i].learned.has("baseline"),
          )
        )
          registered();
        else if (phase === "vote") {
          const s = tracks[ballot.voter];
          if (!s.valid) nodArmed = false;
          else if (s.y - s.ny < s.scale * 0.13) nodArmed = true;
          else if (nodArmed && s.y - s.ny > s.scale * 0.3) {
            nodArmed = false;
            choose(ballot.selected < 0 ? highlight : ballot.selected);
          }
        }
        sync();
      },
      (msg) => {
        if (instance !== cam) return;
        camMsg = msg;
        stopCamera();
        if (phoneCamera) document.querySelector("#pairing")?.remove();
        if (phase === "play" || phase === "count" || phase === "brief")
          pause(msg);
        else if (["register", "ready", "vote"].includes(phase)) {
          ready.fill(false);
          tracks.forEach((s) => (s.valid = false));
          sync();
          if (phoneCamera && phase !== "register") void setup();
        }
      },
      phoneCamera,
    );
    cam = instance;
    void instance.start((s) => {
      camMsg = s;
      sync();
    });
  }
}
function startMatch() {
  ids =
    standalone !== null
      ? [standalone]
      : testSite && n === 1
        ? [testGame]
        : randomForGroup().bags.draw(n, prefs.rounds);
  prior = ids.length === 1 ? [] : [...(session?.totals ?? [])];
  matchNo = ids.length === 1 ? 1 : (session?.number ?? 0) + 1;
  seeds = ids.map(() => Math.floor(randomForGroup().course() * 4294967296));
  ledger = new Ledger();
  round = 0;
  fresh();
}
function fresh() {
  g = create(
    d(),
    ids[round],
    testSite && n === 1 ? gameSeats(d()) : n,
    seeds[round],
  );
  if (testSite) {
    const bots = g.seats
      .map((_, i) => i)
      .filter((i) => (testSite && n === 1 ? i !== testSeat : isCpu(i)));
    drive = bots.length ? cpuDriver(d(), g, bots, seeds[round]) : undefined;
  }
  g.cue = (i, label) => {
    if (g.id === 9 && ["Perfect", "On beat", "Full phrase!"].includes(label)) {
      sound(
        [150, 235, 850][i % 3],
        0.12,
        (["triangle", "sawtooth", "sine"] as const)[i % 3],
        2,
      );
      return;
    }
    const pitches: Record<string, number> = {
      "+1 grain": 590,
      Miss: 130,
      "So close": 235,
      "Crack!": 95,
      "Wobble!": 185,
      Step: 270,
      Lift: 410,
      "Delivered!": 980,
      Counted: 520,
      "Door closed": 110,
      "Banked!": 205,
      "Stolen!": 360,
      Toss: 470,
      "Caught!": 790,
      "Dropped!": 115,
      Splash: 220,
      "In sync!": 460,
      "Delivery!": 920,
    };
    if (pitches[label])
      sound(
        pitches[label],
        label === "Door closed" || label === "Stolen!" ? 0.2 : 0.075,
        ["Crack!", "Door closed", "Wobble!", "Stolen!"].includes(label)
          ? "sawtooth"
          : "triangle",
        [
          "+1 grain",
          "Crack!",
          "Delivered!",
          "Door closed",
          "Banked!",
          "Stolen!",
          "Caught!",
          "Dropped!",
          "In sync!",
          "Delivery!",
        ].includes(label)
          ? 2
          : 1,
      );
  };
  g.offset = prefs.offset / 1000;
  g.reduced = prefs.reduced;
}
function brief() {
  fresh();
  practiced.clear();
  change("brief");
}
function countdown(reset = true) {
  if (reset) fresh();
  remaining = tuning.countdown;
  change("count");
  sound(320);
}
function finish() {
  drive = undefined;
  const raw = outcome(d(), g);
  if (testSite && fill && forceTie && n > 1) {
    for (const row of raw) {
      row.rawOrder = row.order;
      row.order = [0];
    }
  }
  gold = new GoldenGrain(raw, !!d().format, goldRng);
  nextContest(last);
}
function nextContest(now: number) {
  if (!gold) return;
  const upcoming = gold.queue[0];
  goldPracticed.clear();
  goldPractice =
    !!upcoming &&
    !upcoming.final &&
    upcoming.units
      .flat()
      .some(
        (i) =>
          !isCpu(i) &&
          (n !== 1 || i === testSeat) &&
          (requirement(g, i) !== "dip" ||
            (mode === "camera" &&
              !tracks[testSite && n === 1 ? 0 : i]?.learned.has("dip"))),
      );
  if (gold.next(now, goldPractice)) {
    if (phase === "gold") render();
    else change("gold");
    return;
  }
  ledger.record(
    round,
    gold.rows,
    !!d().format,
    g.seats.map((_, i) => role(i)),
  );
  gold = undefined;
  if (ids.length > 1 && round === ids.length - 1) {
    session = {
      number: matchNo,
      labels: seats().map((i) => names[i] + (isCpu(i) ? " · CPU" : "")),
      totals: seats().map((i) => (prior[i] ?? 0) + ledger.total(i)),
    };
    archived = session;
  }
  sound(750, 0.2);
  change("result");
}
function pause(msg = "The clock and all actions are paused.") {
  if (!["brief", "count", "play"].includes(phase)) return;
  back = phase;
  reason = msg;
  change("paused");
}
function confirmQuit() {
  pause();
  if (phase === "gold") goldFreeze ??= performance.now();
  modal(
    "Quit match?",
    "<p>Return to the lobby? Unfinished match progress will be lost. Completed match scores are saved for this session.</p>" +
      '<div class="actions">' +
      btn("close", "Stay", "primary") +
      btn("leave", "Quit to lobby", "quit-action") +
      "</div>",
  );
}
function leave() {
  registrationReturn = "ready";
  continuing = false;
  gold = undefined;
  goldFreeze = undefined;
  drive = undefined;
  stopCamera();
  standalone = null;
  resuming = false;
  ids = [];
  change("lobby");
}
function act(i: number, a: Action) {
  if (isCpu(i)) return;
  if (a.at !== undefined && a.at < phaseAt) return;
  if (phase === "ready" && mode === "pads" && a.kind === "pulse") {
    ready[i] = true;
    sync();
    sound();
    return;
  }
  if (phase !== "brief" && phase !== "play") return;
  if (n === 1) i = testSeat;
  if (a.at !== undefined && a.at > last && last > 0) {
    const elapsed = (a.at - last) / 1000;
    if (elapsed > tuning.stallSeconds) {
      pause("Device was inactive.");
      return;
    }
    last = a.at;
    acc += elapsed;
    simulate();
    if (g.done) return;
  }
  if (a.kind === "pulse" || a.kind === "peck") {
    const t = a.at ?? performance.now();
    if (t - (pulseAt[i] ?? -Infinity) < tuning.tracking.pulseGap * 1000) return;
    pulseAt[i] = t;
  }
  input(d(), g, i, a);
  if (
    a.kind === "pulse" ||
    a.kind === "peck" ||
    (a.kind === "pose" && (a.pose ?? -1) >= 0)
  ) {
    practiced.add(i);
  }
  sync();
}
let lastSync = 0,
  prevBeat = -1;
function simulate() {
  const prevPhase = g.phase;
  while (acc >= tuning.step && !g.done) {
    if (testSite) drive?.();
    advance(d(), g, tuning.step);
    acc -= tuning.step;
  }
  if (prevPhase !== g.phase) {
    if (g.id === 5 && g.phase === "reveal") sound(105, 0.06, "square", 3);
  }
}
function loop(now: number) {
  requestAnimationFrame(loop);
  const dt = last ? Math.max(0, (now - last) / 1000) : 0;
  last = Math.max(last, now);
  if (phase === "gold" && gold) {
    if (document.hidden || dialog.open) {
      goldFreeze ??= now;
      return;
    }
    if (goldFreeze !== undefined) {
      const delta = now - goldFreeze;
      gold.shift(delta);
      goldFreeze = undefined;
    }
    const event = gold.update(now);
    if (event === "next") {
      nextContest(now);
      return;
    }
    if (event === "cue") sound(1080, 0.12, "triangle", 3);
    if (testSite && event === "cue")
      reactions = g.seats.map(() =>
        goldRng() < 0.07 ? Infinity : 170 + goldRng() * 500,
      );
    const left = gold.startAt - now;
    const open = now >= gold.shownAt && now <= gold.closeAt;
    const text =
      left > 3000
        ? goldPractice
          ? "Practice a dip and lift"
          : "Get ready"
        : left > 0
          ? String(Math.ceil(left / 1000))
          : open
            ? "PECK NOW!"
            : now > gold.closeAt
              ? "Cue complete"
              : "Wait for gold…";
    const cue = document.querySelector("#gold-cue")!;
    const caption =
      (gold.contest!.final ? "Final cue" : "Cue " + gold.cue + " of 3") +
      " · " +
      text;
    if (cue.textContent !== caption) cue.textContent = caption;
    gold.participants.forEach((seat, j) => {
      const el = app.querySelectorAll<HTMLButtonElement>(".grain-pad")[j];
      el.classList.toggle("gold-lit", open);
      const result = gold!.attempts.get(seat);
      el.querySelector("small")!.textContent =
        result === null
          ? "Early"
          : result !== undefined
            ? Math.round(result) + " ms"
            : left > 3000 && goldPractice
              ? goldPracticed.has(seat)
                ? "Practiced"
                : mode === "camera"
                  ? "Dip and lift"
                  : "Tap to practice"
              : testSite && (isCpu(seat) || (n === 1 && seat !== testSeat))
                ? "Simulated"
                : prefs.keys[testSite && n === 1 ? 0 : seat].toUpperCase();
      if (
        testSite &&
        (isCpu(seat) || (n === 1 && seat !== testSeat)) &&
        open &&
        now >= gold!.shownAt + reactions[seat]
      )
        gold!.press(seat, gold!.shownAt + reactions[seat]);
    });
    return;
  }
  if (phase === "lineup" && dialog.open && preview && selected !== null) {
    const c = dialog.querySelector<HTMLCanvasElement>("canvas");
    if (c) {
      if (!prefs.reduced) {
        if (preview.done)
          preview = create(catalog[selected], selected, preview.n, 571);
        const slice = Math.min(dt, 0.05);
        if (Math.floor(preview.t * 2) !== Math.floor((preview.t + slice) * 2)) {
          for (let i = 0; i < preview.n; i++) {
            input(catalog[selected], preview, i, { kind: "up" });
            input(catalog[selected], preview, i, { kind: "pulse", x: 0.5 });
          }
        }
        advance(catalog[selected], preview, slice);
      }
      draw(c, catalog[selected], preview);
    }
  }
  if (mode === "camera" && cam && menuPhase() && host >= 0) {
    void hand.frame(
      cam.video,
      humanSeats().indexOf(host),
      () =>
        humanSeats()
          .map((i) => tracks[i])
          .map((s) =>
            s.valid && performance.now() / 1000 - s.seen < 0.35 ? s.points : [],
          ),
      now,
      host,
    );
  }
  if (dt > tuning.stallSeconds && ["count", "play"].includes(phase)) {
    pause("Device or tab was inactive.");
    return;
  }
  if (
    mode === "camera" &&
    ["ready", "brief", "count", "play", "paused"].includes(phase)
  )
    tracks.forEach((s, i) => {
      if (s.valid && now / 1000 - s.seen > tuning.tracking.fade) {
        s.valid = false;
        s.status = "Return to your marker";
        s.neutralSince = -1;
        s.armed = false;
        s.wing = false;
        s.pose = -1;
        const seat = g.seats[n === 1 && g.id >= 0 ? testSeat : i];
        seat.pose = -1;
        seat.held = false;
      }
    });
  if (phase === "play" && mode === "camera") {
    const missing = humanSeats().filter(
      (i) =>
        tracks[i].requiredSince >= 0 &&
        now / 1000 - tracks[i].requiredSince > tuning.tracking.pause,
    );
    if (g.phase === "pose" && missing.length) {
      pause(
        "Show the wing for this pose · " +
          missing.map((i) => "P" + (i + 1)).join(", "),
      );
      return;
    }
    const lost = humanSeats().filter(
      (i) => now / 1000 - tracks[i].seen > tuning.tracking.pause,
    );
    if (lost.length) {
      pause("Tracking lost · " + lost.map((i) => "P" + (i + 1)).join(", "));
      return;
    }
  }
  if (
    phase === "play" &&
    mode === "camera" &&
    humanSeats().some((i) => !tracks[i].learned.has(need(i)))
  ) {
    continuing = true;
    change("ready");
    return;
  }
  if (phase === "count") {
    const old = Math.ceil(remaining);
    remaining -= Math.min(dt, 0.1);
    if (Math.ceil(remaining) !== old) sound(remaining <= 0 ? 800 : 360);
    if (remaining <= 0) change("play");
  }
  if (phase === "brief" || phase === "play") {
    acc += Math.min(dt, 0.2);
    simulate();
    if (g.done) {
      if (phase === "play") {
        finish();
        return;
      }
      fresh();
    }
    if (g.id === 9) {
      let beat = Math.floor(g.t / 0.6);
      if (beat !== prevBeat) sound(beat % 8 ? 260 : 430, 0.04, "sine", 2);
      prevBeat = beat;
    }
  }
  const c = app.querySelector<HTMLCanvasElement>("canvas");
  if (c) {
    if (c.classList.contains("camera-stage") && cam?.video.videoWidth) {
      c.closest<HTMLElement>(".arena")!.style.setProperty(
        "--camera-ratio",
        String(cam.video.videoWidth / cam.video.videoHeight),
      );
    }

    if (g.id === 5 && g.phase === "reveal" && photo && photoAt === g.stage) {
      const ctx = c.getContext("2d")!;
      ctx.save();
      ctx.resetTransform();
      ctx.drawImage(photo, 0, 0, c.width, c.height);
      ctx.restore();
    } else {
      const field = ["ready", "register"].includes(phase)
        ? registrationGame
        : g;
      const humans = humanSeats();
      const compact =
        testSite &&
        mode === "camera" &&
        humans.length < n &&
        [0, -1].includes(field.id);
      draw(
        c,
        d(),
        compact
          ? {
              ...field,
              n: humans.length,
              seats: humans.map((i) => field.seats[i]),
            }
          : field,
        mode === "camera" ? cam?.video : undefined,
        mode === "camera"
          ? compact
            ? humans.map((i) => tracks[i])
            : tracks
          : undefined,
        debug && (fill || n === 1),
        compact ? humans : undefined,
      );
      if (g.id === 5 && g.phase === "reveal") {
        photo = document.createElement("canvas");
        photo.width = c.width;
        photo.height = c.height;
        photo.getContext("2d")!.drawImage(c, 0, 0);
        photoAt = g.stage;
      } else photo = undefined;
    }
  }
  if (now - lastSync > 100) {
    sync();
    lastSync = now;
  }
}
function down(i: number, owner: string, x?: number, at = performance.now()) {
  if (
    (mode !== "pads" && phase !== "gold") ||
    i < 0 ||
    i >= n ||
    isCpu(i) ||
    owners.has(i) ||
    !["ready", "play", "brief", "gold"].includes(phase)
  )
    return;
  owners.set(i, owner);
  if (phase === "gold") {
    if (goldFreeze === undefined) {
      const seat = testSite && n === 1 ? testSeat : i;
      goldPracticed.add(seat);
      gold?.press(seat, at);
    }
    return;
  }
  if (keyTest)
    peakKeys = Math.max(
      peakKeys,
      [...owners.values()].filter((o) => o.startsWith("k")).length,
    );
  act(i, { kind: "pulse", x, at });
}
function up(owner: string) {
  for (const [i, v] of owners)
    if (v === owner) {
      owners.delete(i);
      act(i, { kind: "up" });
    }
}
app.addEventListener("change", (e) => {
  const el = e.target as HTMLSelectElement;
  if (
    testSite &&
    phase === "lobby" &&
    ["cpu-fill", "human-count", "primary-seat", "force-tie"].includes(el.id)
  ) {
    if (el.id === "force-tie")
      forceTie = (e.target as HTMLInputElement).checked;
    else {
      if (el.id === "cpu-fill") fill = (e.target as HTMLInputElement).checked;
      if (el.id === "human-count") humanCount = Number(el.value);
      if (el.id === "primary-seat") primarySeat = Number(el.value) - 1;
      resetRoster();
    }
    render();
    return;
  }
  if (testSite && el.id === "test-game") {
    testGame = Number(el.value);
    testSeat = 0;
    render();
    return;
  }
  if (testSite && el.id === "test-seat") {
    testSeat = Number(el.value);
    return;
  }
  if (el.dataset.pose !== undefined)
    act(Number(el.dataset.pose), {
      kind: "pose",
      pose: Number(el.value),
      at: e.timeStamp,
    });
});
document.addEventListener("keydown", (e) => {
  if (dialog.open || e.repeat || e.ctrlKey || e.altKey || e.metaKey) return;
  let i = prefs.keys.indexOf(e.key.toLowerCase());
  if (phase === "vote" && i === ballot.voter) {
    e.preventDefault();
    choose(ballot.selected < 0 ? highlight : ballot.selected);
    return;
  }
  if (i >= 0 && i < n && ["ready", "brief", "play", "gold"].includes(phase)) {
    e.preventDefault();
    down(i, "k" + e.code, undefined, e.timeStamp);
  } else if (e.key === "Escape") pause();
});
document.addEventListener("keyup", (e) => up("k" + e.code));
function pointer(e: PointerEvent) {
  const el = e.target as HTMLElement,
    seat = el.closest<HTMLElement>("[data-seat]"),
    canvas = el.closest("canvas");
  if (!seat && !canvas) return;
  const box = (seat ?? canvas)!.getBoundingClientRect(),
    ratio = clamp((e.clientX - box.left) / box.width, 0, 0.9999),
    i = seat ? Number(seat.dataset.seat) : Math.floor(ratio * n);
  return { el: (seat ?? canvas)!, i, x: seat ? ratio : ratio * n - i };
}
app.addEventListener("pointerdown", (e) => {
  const p = pointer(e);
  if (!p) return;
  if (phase === "ready" && mode === "camera") {
    if (isCpu(p.i)) return;
    if ((e.target as HTMLElement).closest("[data-seat]"))
      tracks[p.i] = newTrack();
    return;
  }
  if (mode !== "pads" && phase !== "gold") return;
  e.preventDefault();
  p.el.setPointerCapture(e.pointerId);
  down(p.i, "p" + e.pointerId, p.x, e.timeStamp);
});
app.addEventListener("pointermove", (e) => {
  const p = pointer(e);
  if (p && owners.get(p.i) === "p" + e.pointerId && g.id === 6)
    act(p.i, { kind: "aim", x: p.x });
});
for (const k of ["pointerup", "pointercancel", "lostpointercapture"])
  app.addEventListener(k, (e) => up("p" + (e as PointerEvent).pointerId));
document.addEventListener("click", (e) => {
  const b = (e.target as Element).closest<HTMLButtonElement>("button");
  if (!b) return;
  const a = b.dataset.act;
  if (
    e.detail > 1 &&
    !(
      phase === "lobby" &&
      (a === "more" || a === "fewer" || /^n[1-6]$/.test(a ?? ""))
    )
  )
    return;
  if (a === "enter") {
    if (phase !== "intro" || !titleElapsed || !titleLoaded) return;
    mixer.start();
    change("lobby");
    return;
  }
  if (a === "opening-mute") {
    prefs.mute = !prefs.mute;
    save();
    return;
  }
  if (a === "load-title") {
    void loadTitle();
    return;
  }
  if (phase === "intro") return;
  if (!b.hasAttribute("data-seat")) sound(215, 0.035, "triangle");
  if (a === "quit" || a === "exit") {
    confirmQuit();
    return;
  }
  if (a === "back") {
    if (phase === "lobby") {
      change("intro");
      titleActions();
    } else if (phase === "vote") {
      if (voteReturn === "paused") change("paused");
      else if (resuming || (round > 0 && ids.length)) confirmQuit();
      else if (standalone !== null) {
        leave();
        change("lineup");
      } else leave();
    } else if (phase === "brief") {
      fresh();
      change("ready");
    } else pause();
    return;
  }
  if (b.id === "lineup") {
    change("lineup");
    return;
  }
  if (a === "back-lineup") {
    standalone = null;
    change("lobby");
    return;
  }
  if (a?.startsWith("filter-")) {
    filter = a.slice(7);
    render();
    return;
  }
  if (selected !== null && a === "set-count") {
    resetRoster();
    n =
      catalog[selected].format === "3v3"
        ? 6
        : catalog[selected].format === "2v2"
          ? 4
          : 2;
    humanCount = Math.min(humanCount, n);
    primarySeat = Math.min(primarySeat, n - 1);
    details(selected);
    return;
  }
  if (selected !== null && a === "single") {
    standalone = selected;
    dialog.close();
    resuming = false;
    ids = [];
    continuing = false;
    void setup();
    return;
  }
  if (b.id === "mute") {
    prefs.mute = mixer.blocked ? false : !prefs.mute;
    if (!prefs.mute) mixer.start();
    save();
    return;
  }
  if (phase === "lobby" && (a === "fewer" || a === "more") && n > 1) {
    prefs.rounds = roundCount(prefs.rounds + (a === "more" ? 1 : -1));
    save();
    render();
    const next =
      app.querySelector<HTMLButtonElement>('[data-act="' + a + '"]:enabled') ??
      app.querySelector<HTMLButtonElement>(".stepper button:enabled");
    next?.focus();
    return;
  }
  if (b.id === "help" || a === "help") {
    pause();
    modalHelp();
    return;
  }
  if (b.id === "settings") {
    pause();
    settings();
    return;
  }
  if (b.dataset.card) {
    details(Number(b.dataset.card));
    return;
  }
  if (a === "close") {
    dialog.close();
    return;
  }
  if (a === "reset") {
    prefs = { ...defaults };
    save();
    settings();
    return;
  }
  if (a === "apply") {
    const ks = [...dialog.querySelectorAll<HTMLInputElement>("[data-key]")].map(
      (k) => k.value.toLowerCase(),
    );
    let keys = ks.join("") + prefs.keys.slice(n);
    if (!/^[a-z0-9]{6}$/.test(keys) || new Set(keys).size !== 6) {
      document.querySelector("#error")!.textContent =
        "Choose six distinct letters or numbers.";
      return;
    }
    prefs.keys = keys;
    const oldNames = names.join("|");
    dialog
      .querySelectorAll<HTMLInputElement>("[data-name]")
      .forEach((el, i) => (names[i] = el.value.trim() || "P" + (i + 1)));
    if (oldNames !== names.join("|")) {
      session = undefined;
      prior = [];
      matchNo = 1;
    }
    prefs.reduced = (
      document.querySelector("#motion") as HTMLInputElement
    ).checked;
    debug =
      testSite && !!document.querySelector<HTMLInputElement>("#debug")?.checked;
    prefs.music = Number(
      dialog.querySelector<HTMLInputElement>("#music")!.value,
    );
    prefs.volume = Number(
      (document.querySelector("#volume") as HTMLInputElement).value,
    );
    prefs.offset = clamp(
      Number((document.querySelector("#offset") as HTMLInputElement).value),
      -400,
      400,
    );
    save();
    dialog.close();
    if (
      oldNames !== names.join("|") &&
      !["lobby", "lineup", "intro"].includes(phase)
    ) {
      leave();
      return;
    }
    render();
    return;
  }
  if (a?.match(testSite ? /^n[1-6]$/ : /^n[2-6]$/)) {
    if (n !== Number(a[1])) {
      session = undefined;
      host = -1;
      groupSize = 0;
      hostNotice = "";
    }
    n = Number(a[1]);
    humanCount = Math.min(humanCount, n);
    primarySeat = Math.min(primarySeat, n - 1);
    render();
    app
      .querySelector<HTMLButtonElement>(".num.selected")
      ?.focus({ preventScroll: true });
    return;
  }
  if ((a === "repair" || a === "local-camera") && phase === "register") {
    phoneCamera = a === "repair";
    void setup();
    return;
  }
  if (a === "pads" || a === "camera" || a === "phone") {
    phoneCamera = a === "phone";
    mode = a === "pads" ? "pads" : "camera";
    render();
    app
      .querySelector<HTMLButtonElement>(".modes .selected")
      ?.focus({ preventScroll: true });
    return;
  }
  if (a === "standings" && archived) {
    modal(
      "Match " + archived.number + " · Completed standings",
      archived.totals
        .map((v, i) => ({ v, i }))
        .sort((a, b) => b.v - a.v)
        .map(
          ({ v, i }) =>
            "<p>" +
            ordinal(1 + archived!.totals.filter((other) => other > v).length) +
            " · P" +
            (i + 1) +
            " · " +
            esc(archived!.labels[i]) +
            " · " +
            v.toFixed(1) +
            " points</p>",
        )
        .join(""),
    );
    return;
  }
  if (a === "another" && phase === "final") {
    leave();
    change("lineup");
    return;
  }
  if (a === "reset-match" && phase === "final") {
    modal(
      "Reset accumulated scores?",
      btn("confirm-reset", "Reset and start") + btn("close", "Cancel"),
    );
    return;
  }
  if (a === "confirm-reset" && phase === "final" && dialog.open) {
    dialog.close();
    session = undefined;
  }
  if (
    (a === "ready" && phase === "lobby") ||
    (phase === "final" &&
      ["again", "continue-match", "confirm-reset"].includes(a ?? ""))
  ) {
    registrationReturn = "ready";
    if (a === "ready") {
      departYard(app, prefs.reduced);
      standalone = null;
    }
    resuming = false;
    ids = [];
    continuing = false;
    if (a !== "ready" && mode === "camera" && cam && groupSize === n) {
      startMatch();
      change("ready");
    } else void setup();
  }
  if (a === "registered" && phase === "register" && mode === "pads")
    registered();
  if (a?.startsWith("vote-")) choose(Number(a.slice(5)));
  if (a === "change-host") {
    host = -1;
    groupSize = 0;
    registrationReturn = "lobby";
    void setup();
  }
  if (a === "new-host") {
    const voters =
      mode === "camera"
        ? humanSeats().filter((i) => tracks[i].valid)
        : humanSeats();
    openVote("paused", voters.length ? voters : humanSeats());
  }
  if (a === "rollover") {
    if (keyTest) {
      keyTest = false;
      camMsg =
        peakKeys < n
          ? "Received " +
            peakKeys +
            " of " +
            n +
            " together. If everyone held their key, use touch or camera."
          : "All " + n + " keys registered together.";
    } else {
      keyTest = true;
      peakKeys = 0;
      camMsg =
        "Hold all assigned keys together, release, then finish the key check.";
    }
    render();
  }
  if (a === "assets") void load();
  if (
    phase === "ready" &&
    (a === "begin" || a === "practice") &&
    seats().every(verified) &&
    !loading &&
    !assetError
  ) {
    resuming = false;
    if (a === "practice") brief();
    else countdown(!continuing);
    continuing = false;
  }
  if (a === "count" && phase === "brief") countdown();
  if (a === "pause") pause();
  if (a === "resume" && phase === "paused") {
    if (
      mode === "camera" &&
      (!cam ||
        humanSeats().some(
          (i) =>
            !tracks[i].valid || performance.now() / 1000 - tracks[i].seen > 0.3,
        ))
    ) {
      reason = "Return to your markers at neutral or choose ready check.";
      render();
      return;
    }
    if (back === "brief") change("brief");
    else countdown(false);
  }
  if (a === "retry") {
    fresh();
    continuing = false;
    if (mode === "camera" && phoneCamera && !cam) void setup();
    else if (mode === "camera") change("ready");
    else brief();
  }
  if (a === "cal") {
    resuming = true;
    void setup();
  }
  if (a === "fallback" && phase === "vote") {
    stopCamera();
    mode = "pads";
    render();
    return;
  }
  if (a === "fallback") {
    mode = "pads";
    resuming = resuming || phase === "paused";
    void setup();
  }
  if (a === "lobby") {
    if (phase !== "final" && (resuming || (round > 0 && ids.length)))
      confirmQuit();
    else if (phase !== "final" && standalone !== null) {
      leave();
      change("lineup");
    } else {
      registrationReturn = "ready";
      standalone = null;
      leave();
    }
  }
  if (a === "leave") {
    dialog.close();
    leave();
  }
  if (a === "next" && phase === "result") {
    if (round + 1 === ids.length) change("final");
    else {
      round++;
      if (mode === "camera") {
        fresh();
        if (phoneCamera && !cam) void setup();
        else change("ready");
      } else brief();
    }
  }
});
window.addEventListener("blur", () => {
  release();
  pause("Window lost focus.");
});
document.addEventListener("visibilitychange", () => {
  if (document.hidden && phase === "gold") goldFreeze ??= performance.now();
  mixer.visibility();
  if (document.hidden) {
    release();
    pause("Tab was hidden.");
  }
});
window.addEventListener("pagehide", stopCamera);
setupDisplay(modal);

dialog.addEventListener("close", () => {
  if (!dialog.open) mixer.scene(phase, d().id === "barnyard-band");
  hand.hide(true);
  preview = undefined;
  selected = null;
});
save();
render();
void loadTitle();
setTimeout(() => {
  titleElapsed = true;
  titleActions();
}, 5000);
requestAnimationFrame(loop);
