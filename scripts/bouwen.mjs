// Verzamel de pagina en de bestanden voor handherkenning in dist
import { cp, mkdir, readFile, writeFile } from "node:fs/promises";
import { createHash } from "node:crypto";

const pad = (naam) => new URL(naam, import.meta.url);
const dist = pad("../dist/");
const leverancier = new URL("vendor/", dist);
const modelPad = new URL("hand_landmarker.task", leverancier);
const modelUrl = "https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task";
const modelHash = "fbc2a30080c3c557093b5ddfc334698132eb341044ccee322ccf8bcf3607cde1";

function kloptModel(model) {
  return model && createHash("sha256").update(model).digest("hex") === modelHash;
}

await mkdir(leverancier, { recursive: true });
let model = await readFile(modelPad).catch(() => null);
if (!kloptModel(model)) {
  const antwoord = await fetch(modelUrl, { signal: AbortSignal.timeout(60000) });
  if (!antwoord.ok) throw new Error("Het MediaPipe model kon niet worden opgehaald");
  model = Buffer.from(await antwoord.arrayBuffer());
  if (!kloptModel(model)) throw new Error("Het MediaPipe model wijkt af van de verwachte versie");
  await writeFile(modelPad, model);
}

await cp(pad("../resources/views/index.html"), new URL("index.html", dist));
await cp(pad("../resources/css/"), new URL("css/", dist), { recursive: true });
await cp(pad("../public/js/"), new URL("js/", dist), { recursive: true });
await cp(pad("../app/"), new URL("app/", dist), { recursive: true });
for (const naam of ["vision_bundle.mjs", "wasm"]) {
  const bron = pad("../node_modules/@mediapipe/tasks-vision/" + naam);
  await cp(bron, new URL(naam, leverancier), { recursive: true });
}
await cp(pad("../bronnen/MEDIAPIPE-LICENSE.txt"), new URL("MEDIAPIPE-LICENSE.txt", leverancier));
console.log("De site staat klaar in de map dist");
