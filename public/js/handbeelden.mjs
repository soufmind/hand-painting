// Stuur nieuwe camerabeelden naar de handherkenning
import { laadReserveModel } from "./camera.mjs";
import { maakTeller, meetBreedte } from "./tempo.mjs";

export function startHandbeelden(video, ontvangst, foutMelding, tempoMelding) {
  let worker;
  let gestopt = false;
  let bezig = false;
  let ontvangtCamera = false;
  let motor = "";
  let reserveModel;
  let aanvraag = 0;
  let vorigeVideoTijd = -1;
  let vorigeFrame = 0;
  let vorigeStart = -Infinity;
  let laatsteBeeldTijd = -Infinity;
  let laatsteVerstuurdeBeeld = -1;
  let beeldBreedte = Math.min(320, video.videoWidth);
  let kosten = 0;
  let metingen = 0;
  const videoframes = typeof video.requestVideoFrameCallback === "function";
  const cameraTeller = maakTeller(performance.now());
  const herkenTeller = maakTeller(performance.now());

  function stop() {
    gestopt = true;
    worker?.terminate();
    clearTimeout(wachtOpWorker);
    clearInterval(meldTempo);
    if (videoframes) video.cancelVideoFrameCallback(aanvraag);
    else cancelAnimationFrame(aanvraag);
  }

  function mislukt(fout) {
    stop();
    foutMelding(fout);
  }

  function planBeeld() {
    if (gestopt) return;
    if (videoframes) aanvraag = video.requestVideoFrameCallback(nieuwBeeld);
    else aanvraag = requestAnimationFrame(nieuwBeeld);
  }

  function klaar(punten) {
    if (gestopt) return;
    const nu = performance.now();
    herkenTeller.tel();

    if (worker) {
      kosten += nu - vorigeStart;
      metingen++;
      if (metingen === 18) {
        beeldBreedte = meetBreedte(beeldBreedte, kosten / metingen);
        metingen = kosten = 0;
      }
    }

    bezig = false;
    ontvangst(punten, nu);
    verstuurLaatste(Math.max(nu, laatsteBeeldTijd));
  }

  function nieuwBeeld(nu, info) {
    if (gestopt) return;
    planBeeld();
    if (video.readyState < 2 || video.currentTime === vorigeVideoTijd) return;
    vorigeVideoTijd = video.currentTime;
    const frame = info?.presentedFrames;
    cameraTeller.tel(frame && vorigeFrame ? Math.max(1, frame - vorigeFrame) : 1);
    vorigeFrame = frame || 0;
    ontvangtCamera = true;
    laatsteBeeldTijd = nu;
    verstuurLaatste(nu);
  }

  // Pak meteen het nieuwste beeld zodra de worker weer vrij is
  async function verstuurLaatste(nu) {
    if (gestopt || bezig || (!worker && !reserveModel)) return;
    if (laatsteVerstuurdeBeeld === vorigeVideoTijd || nu - vorigeStart < 25) return;

    laatsteVerstuurdeBeeld = vorigeVideoTijd;
    bezig = true;
    vorigeStart = nu;

    try {
      if (worker) {
        const hoogte = Math.max(1, Math.round(beeldBreedte * video.videoHeight / video.videoWidth));
        const beeld = await createImageBitmap(video, {
          resizeWidth: beeldBreedte, resizeHeight: hoogte, resizeQuality: "low",
        });
        if (gestopt || !worker) {
          beeld.close();
          return;
        }
        try {
          worker.postMessage({ soort: "beeld", tijd: nu, beeld }, [beeld]);
        } catch (fout) {
          beeld.close();
          throw fout;
        }
      } else {
        const meting = reserveModel.detectForVideo(video, nu);
        klaar(meting.landmarks[0] ?? null);
      }
    } catch (fout) {
      if (worker) startReserve();
      else mislukt(fout);
    }
  }

  // Gebruik herkenning op de pagina als de aparte verwerking niet werkt
  async function startReserve() {
    clearTimeout(wachtOpWorker);
    worker?.terminate();
    worker = null;
    bezig = true;
    try {
      const resultaat = await laadReserveModel();
      if (gestopt) return;
      reserveModel = resultaat.model;
      motor = resultaat.soort + " reserve";
      bezig = false;
    } catch (fout) {
      if (!gestopt) mislukt(fout);
    }
  }

  const wachtOpWorker = setTimeout(startReserve, 15000);
  const meldTempo = setInterval(() => {
    if (gestopt || !ontvangtCamera) return;
    const nu = performance.now();
    tempoMelding(cameraTeller.lees(nu), herkenTeller.lees(nu), motor);
  }, 1000);

  try {
    if (typeof Worker !== "function" || typeof createImageBitmap !== "function") {
      startReserve();
    } else {
      // Laat de aparte verwerking draaien zodat de pen kan blijven bewegen
      worker = new Worker(new URL("./herkenner.js", import.meta.url));
      bezig = true;
      worker.onerror = () => { if (!gestopt) startReserve(); };
      worker.onmessage = ({ data }) => {
        if (gestopt || !worker) return;
        if (data.soort === "klaar") {
          clearTimeout(wachtOpWorker);
          bezig = false;
          motor = data.motor;
        } else if (data.soort === "meting") {
          motor = data.motor;
          klaar(data.punten);
        } else if (data.soort === "fout") {
          startReserve();
        }
      };
      worker.postMessage({ soort: "start" });
    }
  } catch {
    startReserve();
  }

  planBeeld();
  return stop;
}
