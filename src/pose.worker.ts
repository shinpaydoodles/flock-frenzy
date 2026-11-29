import { FilesetResolver, PoseLandmarker } from "@mediapipe/tasks-vision";
let model: PoseLandmarker;
self.onmessage = async ({ data }) => {
  try {
    if (data.kind === "init") {
      const wasm = await FilesetResolver.forVisionTasks(data.base + "wasm");
      model = await PoseLandmarker.createFromOptions(wasm, {
        baseOptions: {
          modelAssetPath: data.base + "pose_landmarker_lite.task",
        },
        numPoses: data.count,
        runningMode: "VIDEO",
        minPoseDetectionConfidence: 0.55,
        minPosePresenceConfidence: 0.55,
        minTrackingConfidence: 0.55,
      });
      self.postMessage({ kind: "ready" });
    } else {
      try {
        self.postMessage({
          kind: "frame",
          poses: model.detectForVideo(data.bitmap, data.t).landmarks,
          t: data.t,
        });
      } finally {
        data.bitmap.close();
      }
    }
  } catch (e) {
    self.postMessage({
      kind: "error",
      message: e instanceof Error ? e.message : String(e),
    });
  }
};
