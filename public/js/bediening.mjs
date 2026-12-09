// Verbind de knoppen en de handherkenning met het tekenblad
import { leesVingers, volgVinger, handSprong, plekTijdensKnijpen } from "../app/knijpen.mjs";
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

// Instellingen van de pen en de muis
let kleur = "#192b3a";
let gum = false;
let muis = null;

// De camera en de teller voor het scherm
let stream = null;
let cameraAan = false;
let cameraLaden = false;
let cameraSessie = 0;
let stopBeelden = null;
let tekenFrame = 0;
let schermTeller;
let vorigeSchermTijd = 0;

// De plek van de pen en de laatste meting van de hand
let tekenPunt = null;
let gewenstePlek = null;
let laatstGevolgd = -Infinity;
let vorigeHandMeting = null;
let vingersDicht = false;
let wachtOpLoslaten = false;
let eersteHandMeting = null;
let handlijn = null;

const wachtOpHand = 450;
const pauzeVoorNieuweLijn = 180;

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
  wachtOpLoslaten = vingersDicht;
  blad.ongedaan();
};
zoek("wissen").onclick = () => {
  stopHandlijn();
  wachtOpLoslaten = vingersDicht;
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
  wachtOpLoslaten = vingersDicht;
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
  if (handlijn) blad.stop();
  handlijn = null;
}

function vergeetPenPlek() {
  tekenPunt = null;
  gewenstePlek = null;
}

function vergeetHand() {
  stopHandlijn();
  vergeetPenPlek();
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
  eersteHandMeting = null;
  wachtOpLoslaten = false;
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
    // Speel de webcam af zodra de browser toestemming geeft
    video.srcObject = beeld;
    await video.play();
    if (sessie !== cameraSessie) return;

    video.hidden = false;
    zoek("camera-leeg").hidden = true;
    cameraAan = true;
    cameraLaden = false;
    laatstGevolgd = -Infinity;
    vorigeSchermTijd = performance.now();
    schermTeller = maakTeller(vorigeSchermTijd);
    camera.textContent = "Camera stoppen";
    zeg("Handherkenning wordt geladen.");

    // De camera geeft beelden door aan de handherkenning
    stopBeelden = startHandbeelden(video, verwerkHand, (fout) => {
      if (sessie === cameraSessie) sluitCamera(cameraFout(fout));
    }, (cameraFps, handFps, motor) => {
      const tempo = zoek("tempo");
      const schermFps = schermTeller.lees(performance.now());
      tempo.textContent = `Camera ${cameraFps} · Hand ${handFps} · Scherm ${schermFps} fps${motor ? " · " + motor : ""}`;
      tempo.hidden = false;
    });
    tekenFrame = requestAnimationFrame(tekenScherm);
  } catch (fout) {
    if (sessie === cameraSessie) sluitCamera(cameraFout(fout));
  }
};

window.addEventListener("pagehide", () => sluitCamera());

// Meld pas dat de hand weg is als meerdere beelden zijn gemist
function toonHandStatus(nu) {
  if (eersteHandMeting === null) return;
  const gezien = Math.max(laatstGevolgd, eersteHandMeting);
  if (nu - gezien < wachtOpHand) return;
  vergeetHand();
  zeg("Geen hand in beeld. Houd één hand voor de camera.");
}

function verwerkHand(punten, nu) {
  eersteHandMeting ??= nu;
  const pauze = nu - laatstGevolgd;
  const meting = leesVingers(punten, video.videoWidth / video.videoHeight, pauze < wachtOpHand && vingersDicht);

  if (!meting) {
    toonHandStatus(nu);
    return;
  }

  // Verbind geen punten aan weerszijden van een lange pauze of grote sprong
  if (pauze >= pauzeVoorNieuweLijn || handSprong(vorigeHandMeting, meting)) {
    stopHandlijn();
    vergeetPenPlek();
  }

  laatstGevolgd = nu;
  vorigeHandMeting = meting;
  vingersDicht = meting.dicht;

  if (!vingersDicht) wachtOpLoslaten = false;
  if (muis !== null) {
    if (vingersDicht) wachtOpLoslaten = true;
    return;
  }

  if (!vingersDicht) {
    stopHandlijn();
    zeg("Knijp met duim en wijsvinger om te tekenen.");
  } else if (wachtOpLoslaten) {
    zeg("Haal duim en wijsvinger uit elkaar om een nieuwe lijn te beginnen.");
  } else {
    if (!handlijn) {
      const startPlek = tekenPunt ?? { x: meting.x, y: meting.y };
      handlijn = { startPlek, startVinger: meting, beweegt: false };
      blad.begin(naarBlad(startPlek), penInstelling());
    }
    zeg("Je tekent. Laat je vingers los om te stoppen.");
  }

  const doel = handlijn ? plekTijdensKnijpen(handlijn, meting) : meting;
  if (handlijn && !handlijn.beweegt) {
    gewenstePlek = doel;
  } else {
    gewenstePlek = volgVinger(gewenstePlek, doel, pauze);
  }
}

// Laat de pen vloeiend naar de laatst gemeten plek bewegen
function tekenScherm(nu) {
  if (!cameraAan) return;
  schermTeller.tel();
  const tijd = nu - vorigeSchermTijd;
  vorigeSchermTijd = nu;

  toonHandStatus(nu);
  if (gewenstePlek && muis === null) {
    tekenPunt = vloeiendePlek(tekenPunt, gewenstePlek, tijd);
    aanwijzer.style.left = tekenPunt.x * 100 + "%";
    aanwijzer.style.top = tekenPunt.y * 100 + "%";
    aanwijzer.hidden = false;
    aanwijzer.dataset.tekent = String(handlijn !== null);
    if (handlijn && nu - laatstGevolgd < pauzeVoorNieuweLijn) {
      blad.verder(naarBlad(tekenPunt));
    }
  }

  tekenFrame = requestAnimationFrame(tekenScherm);
}
