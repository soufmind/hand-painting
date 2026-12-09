let handModel;
let loading;

// Laad MediaPipe pas als iemand de camera aanzet
export async function laadHerkenning() {
  if (handModel) return handModel;
  if (!loading)
    loading = (async () => {
      const { HandLandmarker, FilesetResolver } = await import(
        "../vendor/vision_bundle.mjs"
      );
      const fileset = await FilesetResolver.forVisionTasks(
        new URL("../vendor/wasm", import.meta.url).href,
      );
      handModel = await HandLandmarker.createFromOptions(fileset, {
        baseOptions: {
          modelAssetPath: new URL(
            "../vendor/hand_landmarker.task",
            import.meta.url,
          ).href,
          delegate: "CPU",
        },
        runningMode: "VIDEO",
        numHands: 1,
        minHandDetectionConfidence: 0.56,
        minHandPresenceConfidence: 0.54,
        minTrackingConfidence: 0.56,
      });
      return handModel;
    })().catch((err) => {
      loading = null;
      throw err;
    });
  return loading;
}

export function vraagCamera() {
  return navigator.mediaDevices.getUserMedia({
    video: {
      width: { ideal: 640 },
      height: { ideal: 480 },
      facingMode: { ideal: "user" },
    },
    audio: false,
  });
}

export function stopStream(stream) {
  if (!stream) return;
  for (const track of stream.getTracks()) track.stop();
}
