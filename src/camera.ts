import { FilesetResolver, PoseLandmarker } from "@mediapipe/tasks-vision";
import type { Pose } from "./tracking.ts";
export class Camera {
  video = document.createElement("video");
  stream?: MediaStream;
  model?: PoseLandmarker;
  worker?: Worker;
  active = true;
  controller = new AbortController();
  last = -1;
  frame = 0;
  enabled = true;
  busy = false;
  cancelInit?: () => void;
  constructor(
    public count: number,
    public onFrame: (p: Pose[], t: number) => void,
    public fail: (s: string) => void,
    public phone = false,
  ) {}
  async workerInit(base: string) {
    if (
      typeof OffscreenCanvas === "undefined" ||
      typeof createImageBitmap === "undefined"
    )
      return false;
    const worker = new Worker(new URL("./pose.worker.ts", import.meta.url));
    this.worker = worker;
    const ok = await new Promise<boolean>((resolve) => {
      this.cancelInit = () => resolve(false);
      worker.onerror = () => resolve(false);
      worker.onmessage = ({ data }) => resolve(data.kind === "ready");
      worker.postMessage({ kind: "init", base, count: this.count });
    });
    this.cancelInit = undefined;
    if (!ok) {
      worker.terminate();
      this.worker = undefined;
      return false;
    }
    worker.onerror = () => {
      if (this.active) this.fail("Tracking worker interrupted");
    };
    worker.onmessage = ({ data }) => {
      this.busy = false;
      if (!this.active || !this.enabled) return;
      if (data.kind === "error") {
        this.fail("Tracking interrupted · " + data.message);
        return;
      }
      this.onFrame(data.poses, data.t / 1000);
    };
    return true;
  }
  async start(status: (s: string) => void) {
    try {
      status(
        this.phone
          ? "Creating a private QR code…"
          : "Waiting for camera permission…",
      );
      const stream = this.phone
        ? await (
            await import("./phone.ts")
          ).receive(this.controller.signal, status, this.fail)
        : await navigator.mediaDevices.getUserMedia({
            video: {
              facingMode: "user",
              width: { ideal: 1280 },
              height: { ideal: 720 },
            },
            audio: false,
          });
      if (!stream) return;
      if (!this.active) {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }
      this.stream = stream;
      stream.getVideoTracks()[0].onended = () =>
        this.fail("Camera disconnected");
      const v = this.video;
      v.playsInline = true;
      v.muted = true;
      v.srcObject = stream;
      await v.play();
      status("Loading local pose tracker…");
      const base = new URL("./models/", document.baseURI).href;
      let workerReady = false;
      try {
        workerReady = await this.workerInit(base);
      } catch {
        /* Main-thread inference also supports browsers without workers. */
      }
      if (!this.active) return;
      if (!workerReady) {
        const files = await FilesetResolver.forVisionTasks(base + "wasm");
        if (!this.active) return;
        const model = await PoseLandmarker.createFromOptions(files, {
          baseOptions: { modelAssetPath: base + "pose_landmarker_lite.task" },
          runningMode: "VIDEO",
          numPoses: this.count,
          minPoseDetectionConfidence: 0.55,
          minTrackingConfidence: 0.55,
          minPosePresenceConfidence: 0.55,
        });
        if (!this.active) {
          model.close();
          return;
        }
        this.model = model;
      }
      status("Face the screen. Stay in your numbered lane.");
      const detect = async (t: number) => {
        if (!this.active) return;
        if (
          this.enabled &&
          !this.busy &&
          v.readyState >= 2 &&
          v.currentTime !== this.last
        ) {
          this.last = v.currentTime;
          try {
            if (this.worker) {
              this.busy = true;
              const bitmap = await createImageBitmap(v);
              if (!this.active) {
                bitmap.close();
                return;
              }
              this.worker.postMessage({ kind: "detect", bitmap, t }, [bitmap]);
            } else
              this.onFrame(
                this.model!.detectForVideo(v, t).landmarks,
                t / 1000,
              );
          } catch {
            if (this.active) this.fail("Tracking interrupted");
            return;
          }
        }
        this.frame = requestAnimationFrame(detect);
      };
      this.frame = requestAnimationFrame(detect);
    } catch (e) {
      if (this.active)
        this.fail(
          "Camera unavailable · " +
            (e instanceof Error ? e.message : "Initialization failed"),
        );
    }
  }
  stop() {
    this.active = false;
    this.controller.abort();
    this.cancelInit?.();
    this.worker?.terminate();
    cancelAnimationFrame(this.frame);
    this.stream?.getTracks().forEach((t) => {
      t.onended = null;
      t.stop();
    });
    this.video.srcObject = null;
    this.model?.close();
  }
}
