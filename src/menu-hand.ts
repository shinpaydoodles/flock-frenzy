import { cursorPoint, Dwell } from "./host.ts";
import type { Point } from "./tracking.ts";
export class MenuHand {
  get unavailable() {
    return this.failed;
  }
  private worker?: Worker;
  private busy = false;
  private ready = false;
  private failed = false;
  private last = 0;
  private result = 0;
  private pos?: Point;
  private dwell = new Dwell();
  private el = document.body.appendChild(document.createElement("div"));
  constructor() {
    this.el.className = "host-cursor";
    this.el.hidden = true;
  }
  hide(lock = false) {
    this.el.hidden = true;
    this.pos = undefined;
    this.dwell.reset(lock);
  }
  stop() {
    this.worker?.terminate();
    this.worker = undefined;
    this.ready = this.busy = false;
    this.hide(true);
  }
  async frame(
    video: HTMLVideoElement,
    host: number,
    bodies: () => Point[][],
    t: number,
    seat = host,
  ) {
    if (this.result && t - this.result > 350) this.hide();
    if (this.failed || !video.videoWidth || t - this.last < 65 || this.busy)
      return;
    if (!this.worker) {
      try {
        const w = (this.worker = new Worker(
          new URL("./hand.worker.ts", import.meta.url),
        ));
        w.onerror = () => {
          if (this.worker !== w) return;
          this.failed = true;
          this.stop();
        };
        w.onmessage = ({ data }) => {
          if (this.worker !== w) return;
          this.busy = false;
          if (data.kind === "ready") {
            this.ready = true;
            return;
          }
          if (data.kind === "failed") {
            this.failed = true;
            this.stop();
            return;
          }
          this.result = performance.now();
          const poses = bodies(),
            n = poses.length;
          if (this.result - data.t > 350 || !poses[host]?.length) {
            this.hide();
            return;
          }
          const points = (data.hands as Point[][])
            .map((hand) =>
              cursorPoint(
                hand.map((p) => ({ ...p, x: (host + 1 - p.x) / n })),
                poses,
                host,
                video.videoWidth / video.videoHeight,
              ),
            )
            .filter((p) => p !== undefined);
          if (points.length !== 1) {
            this.hide();
            return;
          }
          const p = points[0];
          this.pos = this.pos
            ? {
                x: this.pos.x * 0.3 + p.x * 0.7,
                y: this.pos.y * 0.3 + p.y * 0.7,
              }
            : p;
          const x = Math.min(innerWidth - 1, this.pos.x * innerWidth),
            y = Math.min(innerHeight - 1, this.pos.y * innerHeight);
          const surface =
            document.querySelector("dialog[open]") ?? document.body;
          if (this.el.parentElement !== surface) surface.append(this.el);
          this.el.hidden = false;
          this.el.textContent = "P" + (seat + 1);
          this.el.style.left = x + "px";
          this.el.style.top = y + "px";
          const target =
            document.elementFromPoint(x, y)?.closest("button:enabled") ?? null;
          if (!target && (y < 18 || y > innerHeight - 18)) {
            const scroller =
              surface === document.body ? document.scrollingElement : surface;
            scroller?.scrollBy(0, y < 18 ? -32 : 32);
          }
          this.el.style.setProperty(
            "--progress",
            this.dwell.sample(target, data.t) * 360 + "deg",
          );
        };
        w.postMessage({
          kind: "init",
          base: new URL("./models/", document.baseURI).href,
        });
      } catch {
        this.failed = true;
        this.stop();
      }
      return;
    }
    if (!this.ready) return;
    const w = this.worker,
      n = bodies().length,
      width = video.videoWidth / n;
    this.busy = true;
    this.last = t;
    try {
      const bitmap = await createImageBitmap(
        video,
        Math.floor((n - 1 - host) * width),
        0,
        Math.floor(width),
        video.videoHeight,
      );
      if (this.worker !== w) {
        bitmap.close();
        return;
      }
      w.postMessage({ kind: "detect", bitmap, t }, [bitmap]);
    } catch {
      if (this.worker === w) {
        this.failed = true;
        this.stop();
      }
    }
  }
}
