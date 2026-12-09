// Zoek de handpunten buiten het scherm om de site snel te houden
let maakHandModel;
let herkenning;

// MediaPipe laadt hier de bestanden die nodig zijn om een hand te herkennen
self.onmessage = async ({ data }) => {
  if (data.soort === "start") {
    try {
      ({ maakHandModel } = await import("./camera.mjs"));
      herkenning = await maakHandModel();
      self.postMessage({ soort: "klaar", motor: herkenning.soort });
    } catch (fout) {
      self.postMessage({ soort: "fout", melding: fout.message });
    }
    return;
  }

  if (data.soort !== "beeld") return;
  try {
    let resultaat;
    try {
      resultaat = herkenning.model.detectForVideo(data.beeld, data.tijd);
    } catch (fout) {
      if (herkenning.soort !== "GPU") throw fout;
      herkenning.model.close();
      herkenning = await maakHandModel(false);
      resultaat = herkenning.model.detectForVideo(data.beeld, data.tijd);
    }
    self.postMessage({
      soort: "meting",
      punten: resultaat.landmarks[0] ?? null,
      motor: herkenning.soort,
    });
  } catch (fout) {
    self.postMessage({ soort: "fout", melding: fout.message });
  } finally {
    data.beeld.close();
  }
};
