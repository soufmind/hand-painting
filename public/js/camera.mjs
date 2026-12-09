// Vraag de webcam aan en laad het model voor handherkenning
let modelOpPagina;

export async function maakHandModel(gebruikGPU = true) {
  const { HandLandmarker, FilesetResolver } = await import("../vendor/vision_bundle.mjs");
  const fileset = await FilesetResolver.forVisionTasks(new URL("../vendor/wasm", import.meta.url).href);
  const modelAssetPath = new URL("../vendor/hand_landmarker.task", import.meta.url).href;

  const opties = {
    runningMode: "VIDEO",
    numHands: 1,
    minHandDetectionConfidence: 0.56,
    minHandPresenceConfidence: 0.54,
    minTrackingConfidence: 0.56,
  };

  if (gebruikGPU) {
    try {
      const model = await HandLandmarker.createFromOptions(fileset, {
        ...opties, baseOptions: { modelAssetPath, delegate: "GPU" },
      });
      return { model, soort: "GPU" };
    } catch {
      // Niet elke browser ondersteunt GPU herkenning
    }
  }

  const model = await HandLandmarker.createFromOptions(fileset, {
    ...opties, baseOptions: { modelAssetPath, delegate: "CPU" },
  });
  return { model, soort: "CPU" };
}

export async function laadReserveModel() {
  modelOpPagina ??= maakHandModel().catch((fout) => {
    modelOpPagina = null;
    throw fout;
  });
  return modelOpPagina;
}

export function vraagCamera() {
  return navigator.mediaDevices.getUserMedia({
    video: {
      width: { ideal: 480 },
      height: { ideal: 360 },
      frameRate: { ideal: 30, max: 60 },
      facingMode: { ideal: "user" },
    },
    audio: false,
  });
}

export function stopStream(stream) {
  if (!stream) return;
  for (const track of stream.getTracks()) track.stop();
}
