import { FilesetResolver, HandLandmarker } from "@mediapipe/tasks-vision";
let tracker: HandLandmarker;
self.onmessage = async ({ data }) => {
  try {
    if (data.kind === "init") {
      const files = await FilesetResolver.forVisionTasks(data.base + "wasm");
      tracker = await HandLandmarker.createFromOptions(files, {
        baseOptions: { modelAssetPath: data.base + "hand_landmarker.task" },
        runningMode: "VIDEO",
        numHands: 2,
      });
      self.postMessage({ kind: "ready" });
      return;
    }
    try {
      self.postMessage({
        kind: "hands",
        hands: tracker.detectForVideo(data.bitmap, data.t).landmarks,
        t: data.t,
      });
    } finally {
      data.bitmap.close();
    }
  } catch {
    self.postMessage({ kind: "failed" });
  }
};
