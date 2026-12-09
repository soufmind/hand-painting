import test from "node:test";
import assert from "node:assert/strict";
import { cp, mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

test("De camera blijft aan en knijpen tekent ook na gemiste beelden", async (t) => {
  const onderdelen = new Map();
  const zoek = (naam) => {
    if (!onderdelen.has(naam)) onderdelen.set(naam, {});
    return onderdelen.get(naam);
  };

  let stops = 0;
  let volgendBeeld;
  let schermBeeld;
  let nu = 1000;
  let stippen = 0;
  let strepen = 0;
  const track = { stop() { stops++; }, addEventListener() {} };
  const stream = { getTracks: () => [track], getVideoTracks: () => [track] };
  zoek("tekening").width = zoek("tekening").height = 500;
  zoek("dikte").value = 8;
  zoek("aanwijzer").style = {};
  zoek("aanwijzer").dataset = {};
  zoek("tekening").getContext = () => ({
    beginPath() {}, arc() {}, moveTo() {}, lineTo() {},
    fill() { stippen++; },
    stroke() { strepen++; },
  });
  Object.assign(zoek("video"), {
    play: async () => {},
    videoWidth: 480,
    videoHeight: 360,
    currentTime: 1,
    readyState: 2,
    requestVideoFrameCallback(actie) { volgendBeeld = actie; return 1; },
    cancelVideoFrameCallback() {},
  });

  const berichten = [];
  let worker;
  class TestWorker {
    constructor() { worker = this; }
    postMessage(bericht) { berichten.push(bericht.soort); }
    terminate() { this.gestopt = true; }
  }

  for (const [naam, waarde] of Object.entries({
    navigator: { mediaDevices: { getUserMedia: async () => stream } },
    document: { getElementById: zoek, querySelectorAll: () => [] },
    window: { addEventListener() {} },
    Worker: TestWorker,
    createImageBitmap: async () => ({ close() {} }),
    performance: { now: () => nu },
    requestAnimationFrame: (actie) => { schermBeeld = actie; return 1; },
    cancelAnimationFrame() {},
  })) {
    const origineel = Object.getOwnPropertyDescriptor(globalThis, naam);
    Object.defineProperty(globalThis, naam, { value: waarde, configurable: true });
    t.after(() => {
      if (origineel) Object.defineProperty(globalThis, naam, origineel);
      else delete globalThis[naam];
    });
  }

  // Gebruik dezelfde mapindeling als de site na het bouwen
  const map = await mkdtemp(join(tmpdir(), "luchtinkt-camera-"));
  t.after(() => rm(map, { recursive: true, force: true }));
  await cp(new URL("../public/js", import.meta.url), join(map, "js"), { recursive: true });
  await cp(new URL("../app", import.meta.url), join(map, "app"), { recursive: true });
  await import(pathToFileURL(join(map, "js", "bediening.mjs")).href);
  try {
    await zoek("camera").onclick();
    assert.equal(stops, 0);
    assert.equal(zoek("video").srcObject, stream);
    assert.equal(zoek("camera").textContent, "Camera stoppen");
    assert.deepEqual(berichten, ["start"]);

    worker.onmessage({ data: { soort: "klaar", motor: "GPU" } });
    volgendBeeld(performance.now(), { presentedFrames: 1 });
    await Promise.resolve();
    assert.deepEqual(berichten, ["start", "beeld"]);
    worker.onmessage({ data: { soort: "meting", motor: "GPU", punten: null } });
    assert.match(zoek("status").textContent, /wordt geladen/);

    function hand(dicht, x = 0.4) {
      const punten = [];
      punten[0] = { x, y: 0.7 };
      punten[9] = { x, y: 0.5 };
      punten[8] = { x, y: 0.3 };
      punten[4] = { x, y: dicht ? 0.32 : 0.46 };
      return punten;
    }

    async function nieuwBeeld(punten, verstreken) {
      nu += verstreken;
      zoek("video").currentTime += verstreken / 1000;
      volgendBeeld(nu);
      await Promise.resolve();
      worker.onmessage({ data: { soort: "meting", motor: "GPU", punten } });
      schermBeeld(nu);
    }

    await nieuwBeeld(hand(false), 40);
    assert.match(zoek("status").textContent, /Knijp/);
    await nieuwBeeld(null, 130);
    assert.match(zoek("status").textContent, /Knijp/);

    const startPlek = zoek("aanwijzer").style.left;
    await nieuwBeeld(hand(true, 0.425), 40);
    assert.equal(stippen, 1);
    assert.equal(zoek("aanwijzer").style.left, startPlek);
    assert.match(zoek("status").textContent, /Je tekent/);
    for (let i = 0; i < 10; i++) await nieuwBeeld(hand(true, 0.43), 40);
    assert.equal(zoek("aanwijzer").style.left, startPlek);
    assert.equal(strepen, 0);
    await nieuwBeeld(null, 55);
    assert.match(zoek("status").textContent, /Je tekent/);
    await nieuwBeeld(hand(true, 0.48), 40);
    assert.equal(stippen, 1);
    assert.ok(strepen > 0);

    await nieuwBeeld(hand(false), 40);
    assert.match(zoek("status").textContent, /Knijp/);
    await nieuwBeeld(null, 460);
    assert.match(zoek("status").textContent, /Geen hand in beeld/);
    assert.equal(zoek("aanwijzer").hidden, true);

    const eerder = strepen;
    await nieuwBeeld(hand(true, 0.7), 45);
    assert.equal(stippen, 2);
    assert.equal(strepen, eerder);
    await nieuwBeeld(hand(true, 0.3), 45);
    assert.equal(stippen, 3);
    await nieuwBeeld(hand(false, 0.3), 34);
    assert.equal(strepen, eerder);
    assert.match(zoek("status").textContent, /Knijp/);
  } finally {
    if (zoek("camera").textContent === "Camera stoppen") await zoek("camera").onclick();
  }

  assert.equal(stops, 1);
  assert.equal(zoek("video").srcObject, null);
  assert.equal(worker.gestopt, true);
});
