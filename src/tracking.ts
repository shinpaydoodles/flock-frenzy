import { tuning } from "./config.ts";
const T = tuning.tracking;
import { clamp } from "./core.ts";
export type Point = { x: number; y: number; visibility?: number };
export type Pose = Point[];
export function fit(p: Point, vw: number, vh: number, w: number, h: number) {
  const k = Math.min(w / vw, h / vh);
  return {
    ...p,
    x: ((1 - p.x) * vw * k + (w - vw * k) / 2) / w,
    y: (p.y * vh * k + (h - vh * k) / 2) / h,
  };
}
export function newTrack() {
  return {
    learned: new Set<string>(),

    requiredSince: -1,
    requiredPose: "",
    since: 0,
    seen: -1,
    lastT: -1,
    hz: 0,
    x: 0,
    y: 0,
    nx: 0,
    ny: 0,
    scale: 0.1,
    left: 0,
    right: 0,
    dip: 0,
    practiceFor: "",
    practiceStarted: false,
    practiceNeutral: false,
    armed: false,
    wing: false,
    raisedWrist: -1,
    wristSeen: -1,
    last: -9,
    valid: false,
    pose: -1,
    lean: 0.5,
    depth: 0,
    conf: 0,
    points: [] as Point[],
    status: "Find your lane",
    neutralSince: -1,
  };
}
export function track(
  seats: ReturnType<typeof newTrack>[],
  poses: Pose[],
  t: number,
  cal: boolean,
  emit: (
    i: number,
    kind: "peck" | "up" | "pulse" | "aim" | "pose",
    x: number,
    y: number,
    pose: number,
    oldX: number,
    oldY: number,
  ) => void,
  requirements?: (seat: number) => string,
) {
  seats.forEach((s, i) => {
    const n = seats.length,
      inside = poses.filter((p) => p[0] && Math.floor(p[0].x * n) === i),
      p = inside[0];
    let good = inside.length === 1 && (p[0]?.visibility ?? 0) >= T.confidence;
    if (good) {
      const rel = p[0].x * n - i;
      good =
        rel > 0.04 &&
        rel < 0.96 &&
        !poses.some(
          (q) =>
            q !== p &&
            q[0] &&
            (q[0].visibility ?? 0) >= T.confidence &&
            Math.abs(q[0].x - p[0].x) < 0.3 / n,
        ) &&
        (!s.valid || Math.abs(p[0].x - s.x) < 0.38 / n) &&
        (!s.learned.has("baseline") || Math.abs(p[0].x - s.nx) < 0.48 / n);
    }
    if (!good) {
      s.status = inside.length ? "Return to your marker" : "Step into view";
      s.valid = false;
      s.practiceStarted = false;
      s.practiceNeutral = false;
      s.armed = false;
      s.wing = false;
      s.neutralSince = -1;
      s.pose = -1;
      s.since = 0;
      emit(i, "pose", s.lean, s.depth, -1, s.lean, s.depth);
      return;
    }
    const dt = s.lastT >= 0 ? Math.min(0.12, t - s.lastT) : 0,
      k = s.valid ? 1 - Math.exp(-dt / T.smoothing) : 1;
    s.x += (p[0].x - s.x) * k;
    s.y += (p[0].y - s.y) * k;
    if (s.lastT >= 0 && t > s.lastT) s.hz = 0.85 * s.hz + 0.15 / (t - s.lastT);
    s.seen = t;
    s.lastT = t;
    s.valid = true;
    s.points = p;
    const req = requirements?.(i) ?? "flap";
    s.conf = p[0].visibility ?? 0;
    const visible = (j: number) => (p[j]?.visibility ?? 0) >= T.confidence;
    const wide =
      visible(11) && visible(12)
        ? Math.max(0.015, Math.abs(p[11].x - p[12].x))
        : s.scale;
    const left = (p[11]?.x ?? 0) < (p[12]?.x ?? 1) ? 11 : 12,
      right = 23 - left;
    const up = (j: number) =>
      visible(j) && visible(j + 4) && p[j + 4].y < p[j].y - wide * 0.15;
    if (!s.learned.has("baseline")) {
      if (
        !s.since ||
        Math.abs(s.y - s.ny) > wide * 0.16 ||
        Math.abs(s.x - s.nx) > wide * 0.16
      ) {
        s.ny = s.y;
        s.nx = s.x;
        s.since = t;
      }
      s.status = "Face forward and hold still";
      if (t - s.since > 0.45) {
        s.learned.add("baseline");
        s.scale = wide;
        s.dip = wide * 0.55;
        s.left = s.right = Math.min(0.32 / n, wide * 0.65);
      }
      return;
    }
    const spread =
      [11, 12, 15, 16].every(visible) &&
      Math.abs(p[15].y - p[11].y) < wide * 0.3 &&
      Math.abs(p[16].y - p[12].y) < wide * 0.3 &&
      Math.abs(p[15].x - p[16].x) > wide * 1.65;
    s.pose =
      (s.y - s.ny) / s.dip > 0.65
        ? 4
        : spread
          ? 3
          : up(left) && up(right)
            ? 0
            : up(left)
              ? 1
              : up(right)
                ? 2
                : -1;
    const requiredArm = (j: number) => visible(j) && visible(j + 4);
    const missingArm =
      req === "pose1"
        ? !requiredArm(left)
        : req === "pose2"
          ? !requiredArm(right)
          : (req === "pose0" || req === "pose3") &&
            (!requiredArm(left) || !requiredArm(right));
    if (!missingArm) s.requiredSince = -1;
    else if (s.requiredSince < 0 || s.requiredPose !== req) s.requiredSince = t;
    s.requiredPose = req;
    if (cal && req !== "present" && !s.learned.has(req)) {
      const dy = s.y - s.ny,
        dx = s.x - s.nx;
      if (s.practiceFor !== req) {
        s.practiceFor = req;
        s.practiceStarted = false;
        s.practiceNeutral = false;
      }
      if (req === "dip") {
        if (dy < wide * 0.16) s.practiceNeutral = true;
        s.status = "Dip and lift";
        if (s.practiceNeutral && dy > wide * 0.24) {
          // Use the demonstrated range, including dips smaller than the initial estimate.
          s.dip = Math.max(wide * 0.25, dy, s.practiceStarted ? s.dip : 0);
          s.practiceStarted = true;
        }
        if (s.practiceStarted && dy < s.dip * 0.25) s.learned.add(req);
      } else if (req === "lean") {
        s.status = "Lean to either side and return";
        if (Math.abs(dx) > wide * 0.16) {
          s.practiceStarted = true;
          s.left = s.right = Math.max(Math.abs(dx), wide * 0.35);
        }
        if (s.practiceStarted && Math.abs(dx) < wide * 0.12) s.learned.add(req);
      } else if (req.startsWith("pose")) {
        const pose = Number(req.slice(4));
        s.status = [
          "Raise both wings",
          "Raise your left wing",
          "Raise your right wing",
          "Spread both wings",
        ][pose];
        if (s.pose === pose) s.learned.add(req);
      } else {
        s.status = "Raise one wing";
        if (up(left) || up(right)) s.learned.add(req);
      }
      if (s.learned.has(req)) {
        s.status = "Ready";
        s.practiceStarted = false;
      }
      return;
    }
    s.status = "Ready";
    const oldX = s.lean,
      oldY = s.depth;
    s.depth = clamp((s.y - s.ny) / s.dip, 0, 1.7);
    s.lean = clamp(
      0.5 + (0.42 * (s.x - s.nx)) / (s.x < s.nx ? s.left : s.right),
    );
    emit(i, "aim", s.lean, s.depth, s.pose, oldX, oldY);
    emit(i, "pose", s.lean, s.depth, s.pose, oldX, oldY);
    const neutral =
      req === "flap"
        ? !up(left) && !up(right)
        : req === "dip"
          ? s.depth < T.dipLow
          : true;
    if (s.neutralSince < 0) {
      if (neutral) s.neutralSince = t;
      return;
    }
    if (t - s.neutralSince < T.reacquire) {
      if (!neutral) s.neutralSince = -1;
      return;
    }
    if (s.depth < T.dipLow && !s.armed) {
      s.armed = true;
      emit(i, "up", s.lean, s.depth, s.pose, oldX, oldY);
    }
    if (req === "dip" && s.armed && s.depth >= T.dipHigh) {
      s.armed = false;
      if (t - s.last >= T.pulseGap) {
        emit(i, "peck", s.lean, s.depth, s.pose, oldX, oldY);
        s.last = t;
      }
    }
    if (req === "flap" && (up(left) || up(right))) {
      s.raisedWrist = (up(left) ? left : right) + 4;
      s.wristSeen = t;
    }
    if (req === "flap" && !s.wing && (up(left) || up(right))) {
      s.wing = true;
      if (t - s.last >= T.pulseGap) {
        emit(i, "pulse", s.lean, s.depth, s.pose, oldX, oldY);
        s.last = t;
      }
    } else if (s.wing && !up(left) && !up(right)) {
      // A single missed wrist detection is not a downstroke.
      if (!visible(s.raisedWrist) && t - s.wristSeen < T.pulseGap) return;
      s.wing = false;
      emit(i, "up", s.lean, s.depth, s.pose, oldX, oldY);
    }
  });
}
