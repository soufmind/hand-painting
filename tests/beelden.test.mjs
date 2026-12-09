import test from "node:test";
import assert from "node:assert/strict";
import { startHandbeelden } from "../public/js/handbeelden.mjs";

test("De worker verwerkt maar één camerabeeld tegelijk en stopt netjes", async (t) => {
  let worker;
  let volgende;
  let gestopt = false;
  const ontvangen = [];
  class NepWorker {
    constructor(url) {
      worker = this;
      assert.ok(url.href.endsWith("/herkenner.js"));
      this.berichten = [];
    }
    postMessage(bericht) {
      this.berichten.push(bericht.soort);
    }
    antwoord(data) {
      this.onmessage({ data });
    }
    terminate() {
      gestopt = true;
    }
  }

  t.mock.method(globalThis, "setInterval", () => 1);
  const oudeWorker = globalThis.Worker;
  const oudeBitmap = globalThis.createImageBitmap;
  globalThis.Worker = NepWorker;
  globalThis.createImageBitmap = async () => ({ close() {} });

  const video = {
    videoWidth: 480,
    videoHeight: 360,
    currentTime: 0,
    readyState: 2,
    requestVideoFrameCallback(actie) {
      volgende = actie;
      return 1;
    },
    cancelVideoFrameCallback() { volgende = null; },
  };

  let stop;
  try {
    stop = startHandbeelden(video, (punten) => ontvangen.push(punten), assert.fail, () => {});
    assert.deepEqual(worker.berichten, ["start"]);
    worker.antwoord({ soort: "klaar", motor: "GPU" });

    await volgende(50, { presentedFrames: 1 });
    video.currentTime = 0.083;
    await volgende(83, { presentedFrames: 2 });
    assert.deepEqual(worker.berichten, ["start", "beeld"]);

    worker.antwoord({ soort: "meting", punten: [{ x: 0.2 }] });
    await Promise.resolve();
    video.currentTime = 0.116;
    await volgende(116, { presentedFrames: 3 });
    assert.deepEqual(worker.berichten, ["start", "beeld", "beeld"]);
    assert.deepEqual(ontvangen, [[{ x: 0.2 }]]);
  } finally {
    stop?.();
    globalThis.Worker = oudeWorker;
    globalThis.createImageBitmap = oudeBitmap;
  }

  assert.equal(gestopt, true);
  assert.equal(volgende, null);
});
