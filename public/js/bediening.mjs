import { leesVingers, volgVinger, handWasNetInBeeld, handSprong } from "../app/knijpen.mjs";
import { vraagCamera, stopStream } from "./camera.mjs";
import { startHandbeelden } from "./handbeelden.mjs";
import { maakTeller, vloeiendePlek } from "./tempo.mjs";
import { maakTekenblad } from "./tekenblad.mjs";

const zoek = (naam) => document.getElementById(naam);
const canvas = zoek("tekening");
const camera = zoek("camera");
const video = zoek("video");
const aanwijzer = zoek("aanwijzer");
const kleuren = document.querySelectorAll("[data-kleur]");
const dikte = zoek("dikte");

let kleur = "#192b3a";
let gum = false;
let muis = null;
let stream = null;
let cameraAan = false;
let cameraLaden = false;
let cameraSessie = 0;
let stopBeelden = null;
let tekenFrame = 0;
let schermTeller;
let vorigeSchermTijd = 0;
let tekenPunt = null;
let gewenstePlek = null;
let laatstGevolgd = -Infinity;
let vorigPunt = null;
let vorigeHandMeting = null;
let vingersDicht = false;
let klaarOmTeTekenen = false;
let tekenMetHand = false;

const blad = maakTekenblad(canvas, (heeftInkt, kanOngedaan) => {
  zoek("leeg").hidden = heeftInkt;
  zoek("bewaar").disabled = !heeftInkt;
  zoek("wissen").disabled = !heeftInkt;
  zoek("ongedaan").disabled = !kanOngedaan;
});

function zeg(tekst) {
  const status = zoek("status");
  if (status.textContent !== tekst) status.textContent = tekst;
}

function penInstelling() {
  return { kleur, dikte: Number(dikte.value), gum };
}

function kiesGum(nieuweStand) {
  gum = nieuweStand;
  zoek("pen").setAttribute("aria-pressed", String(!gum));
  zoek("gum").setAttribute("aria-pressed", String(gum));
}

zoek("pen").onclick = () => kiesGum(false);
zoek("gum").onclick = () => kiesGum(true);
zoek("bewaar").onclick = () => blad.bewaar();
zoek("ongedaan").onclick = () => {
  stopHandlijn();
  blad.ongedaan();
};
zoek("wissen").onclick = () => {
  stopHandlijn();
  blad.wis();
};
dikte.oninput = () => {
  zoek("dikte-waarde").value = dikte.value + " px";
};

for (const knop of kleuren) {
  knop.onclick = () => {
    kleur = knop.dataset.kleur;
    kiesGum(false);
    for (const andere of kleuren) {
      andere.setAttribute("aria-pressed", String(andere === knop));
    }
  };
}

function naarBlad(punt) {
  return { x: punt.x * canvas.width, y: punt.y * canvas.height };
}

function muisPunt(event) {
  const vlak = canvas.getBoundingClientRect();
  return naarBlad({
    x: Math.max(0, Math.min(1, (event.clientX - vlak.left) / vlak.width)),
    y: Math.max(0, Math.min(1, (event.clientY - vlak.top) / vlak.height)),
  });
}

canvas.onpointerdown = (event) => {
  if (event.button !== 0 || muis !== null) return;
  stopHandlijn();
  klaarOmTeTekenen = false;
  aanwijzer.hidden = true;
  muis = event.pointerId;
  canvas.setPointerCapture(muis);
  blad.begin(muisPunt(event), penInstelling());
};

canvas.onpointermove = (event) => {
  if (event.pointerId === muis) blad.verder(muisPunt(event));
};

function stopMuis(event) {
  if (event.pointerId !== muis) return;
  muis = null;
  blad.stop();
}

canvas.onpointerup = stopMuis;
canvas.onpointercancel = stopMuis;
canvas.onlostpointercapture = stopMuis;

function stopHandlijn() {
  if (tekenMetHand) blad.stop();
  tekenMetHand = false;
  klaarOmTeTekenen = false;
}

function vergeetHand() {
  stopHandlijn();
  vorigPunt = null;
  tekenPunt = null;
  gewenstePlek = null;
  vorigeHandMeting = null;
  vingersDicht = false;
  aanwijzer.hidden = true;
}

function sluitCamera(tekst) {
  cameraSessie++;
  cameraAan = false;
  cameraLaden = false;
  stopBeelden?.();
  stopBeelden = null;
  cancelAnimationFrame(tekenFrame);
  zoek("tempo").textContent = "";
  zoek("tempo").hidden = true;
  stopStream(stream);
  stream = null;
  video.srcObject = null;
  video.hidden = true;
  zoek("camera-leeg").hidden = false;
  camera.textContent = "Camera starten";
  vergeetHand();
  if (tekst) zeg(tekst);
}

function cameraFout(fout) {
  if (fout.name === "NotAllowedError") return "Geen cameratoegang. Geef toestemming in je browser of teken met je muis.";
  if (fout.name === "NotFoundError") return "Geen camera gevonden. Je kunt wel tekenen met muis of touch.";
  if (fout.name === "NotReadableError") return "De camera is niet beschikbaar. Sluit andere apps die hem gebruiken.";
  return "Handherkenning kon niet starten. Probeer Chrome of Edge met WebGL aan. Tekenen met muis werkt wel.";
}

camera.onclick = async () => {
  if (cameraAan || cameraLaden) {
    sluitCamera("Camera staat uit. Je kunt nog steeds met je muis tekenen.");
    return;
  }
  if (!navigator.mediaDevices?.getUserMedia) {
    zeg("Gebruik een veilige verbinding of localhost om de camera te starten.");
    return;
  }

  const sessie = ++cameraSessie;
  cameraLaden = true;
  camera.textContent = "Annuleren";
  zeg("Geef je browser toestemming om de camera te gebruiken.");

  try {
    const beeld = await vraagCamera();
    if (sessie !== cameraSessie) {
      stopStream(beeld);
      return;
    }
    stream = beeld;
    const videobaan = beeld.getVideoTracks()[0];
    videobaan?.addEventListener("ended", () => {
      if (sessie === cameraSessie) sluitCamera("De camera is gestopt.");
    }, { once: true });
    video.srcObject = beeld;
    await video.play();
    if (sessie !== cameraSessie) return;

    video.hidden = false;
    zoek("camera-leeg").hidden = true;
    zeg("MediaPipe wordt geladen.");
    herkenning = await laadHerkenning();
    if (sessie !== cameraSessie) return;

    cameraAan = true;
    cameraLaden = false;
    vorigeVideoTijd = -1;
    vorigeMeting = laatstGevolgd = -Infinity;
    camera.textContent = "Camera stoppen";
    zeg("Houd één hand in beeld en houd duim en wijsvinger uit elkaar.");
    requestAnimationFrame((nu) => volgHand(nu, sessie));
  } catch (fout) {
    if (sessie === cameraSessie) sluitCamera(cameraFout(fout));
  }
};

window.addEventListener("pagehide", () => sluitCamera());

function verwerkHand(punten, nu) {
  const kortGemist = handWasNetInBeeld(laatstGevolgd, nu);
  const meting = leesVingers(punten, video.videoWidth / video.videoHeight, kortGemist && vingersDicht);

  if (!meting) {
    if (!kortGemist) {
      vergeetHand();
      zeg("Geen hand in beeld. Houd één hand voor de camera.");
    }
    return;
  }

  if (!kortGemist || handSprong(vorigeHandMeting, meting)) vergeetHand();
  const tijd = kortGemist ? nu - laatstGevolgd : 33;
  laatstGevolgd = nu;
  gewenstePlek = volgVinger(vorigPunt, meting, tijd);
  vorigPunt = gewenstePlek;
  vorigeHandMeting = meting;
  vingersDicht = meting.dicht;

  if (muis !== null) return;
  if (!vingersDicht) {
    stopHandlijn();
    klaarOmTeTekenen = true;
    zeg("Knijp met duim en wijsvinger om te tekenen.");
  } else if (klaarOmTeTekenen && !tekenMetHand) {
    // De lijn begint waar de aanwijzer nu staat
    blad.begin(naarBlad(tekenPunt ?? gewenstePlek), penInstelling());
    tekenMetHand = true;
    zeg("Je tekent. Laat je vingers los om te stoppen.");
  } else if (!tekenMetHand) {
    zeg("Haal duim en wijsvinger uit elkaar om een nieuwe lijn te beginnen.");
  }
}

function tekenScherm(nu) {
  if (!cameraAan) return;
  schermTeller.tel();
  const tijd = nu - vorigeSchermTijd;
  vorigeSchermTijd = nu;

  if (gewenstePlek && muis === null) {
    if (!handWasNetInBeeld(laatstGevolgd, nu)) {
      vergeetHand();
      zeg("Je hand is even uit beeld. De lijn is gestopt.");
    } else {
      tekenPunt = vloeiendePlek(tekenPunt, gewenstePlek, tijd);
      aanwijzer.style.left = tekenPunt.x * 100 + "%";
      aanwijzer.style.top = tekenPunt.y * 100 + "%";
      aanwijzer.hidden = false;
      aanwijzer.dataset.tekent = String(tekenMetHand);
      if (tekenMetHand) blad.verder(naarBlad(tekenPunt));
    }
  }

  tekenFrame = requestAnimationFrame(tekenScherm);
}
