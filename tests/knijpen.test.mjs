import test from "node:test";
import assert from "node:assert/strict";
import { leesVingers, volgVinger, handWasNetInBeeld, handSprong } from "../app/knijpen.mjs";

function hand(ruimte, schaal = 1) {
  const punten = [];
  punten[0] = { x: 0.2 * schaal, y: 0.65 * schaal };
  punten[9] = { x: 0.2 * schaal, y: 0.45 * schaal };
  punten[8] = { x: 0.25 * schaal, y: 0.25 * schaal };
  punten[4] = { x: 0.25 * schaal, y: (0.25 + ruimte) * schaal };
  return punten;
}

test("Knijpen start de lijn en loslaten stopt de lijn", () => {
  assert.equal(leesVingers(hand(0.04), 1, false).dicht, true);
  assert.equal(leesVingers(hand(0.12), 1, true).dicht, false);
});

test("Een kleine trilling zet een lijn niet steeds aan en uit", () => {
  assert.equal(leesVingers(hand(0.07), 1, false).dicht, false);
  assert.equal(leesVingers(hand(0.07), 1, true).dicht, true);
});

test("Dezelfde knijpbeweging werkt ook met een kleinere hand in beeld", () => {
  assert.equal(leesVingers(hand(0.04, 0.5), 1.33, false).dicht, true);
  assert.equal(leesVingers(hand(0.12, 0.5), 1.33, true).dicht, false);
});

test("De plek van je wijsvinger is gespiegeld en blijft binnen het blad", () => {
  const punten = hand(0.04);
  const midden = leesVingers(punten, 1, false);
  assert.ok(midden.x > 0.5);
  punten[8] = { x: 0.005, y: 0.99 };
  const rand = leesVingers(punten, 1, false);
  assert.equal(rand.x, 1);
  assert.equal(rand.y, 1);
});

test("Ontbrekende punten en een ongeldige maat tellen niet mee", () => {
  assert.equal(leesVingers([], 1, false), null);
  assert.equal(leesVingers(hand(0.04, 0.01), 1, false), null);
  assert.equal(leesVingers(hand(0.04), 0, false), null);
});

test("De aanwijzer volgt rustig en springt niet in één keer naar de nieuwe plek", () => {
  assert.deepEqual(volgVinger(null, { x: 1, y: 1 }), { x: 1, y: 1 });
  const punt = volgVinger({ x: 0, y: 0 }, { x: 1, y: 1 });
  assert.ok(punt.x > 0.5 && punt.x < 1);
});

test("Een stille pen blijft staan bij kleine schommelingen", () => {
  const origineel = { x: 0.5, y: 0.5 };
  let punt = origineel;
  for (const x of [0.502, 0.496, 0.503, 0.498, 0.5]) {
    punt = volgVinger(punt, { x, y: 0.5 }, 33);
  }
  assert.deepEqual(punt, origineel);
});

test("Een snelle streek wordt relatief sneller gevolgd dan een kleine beweging", () => {
  const begin = { x: 0, y: 0 };
  const klein = volgVinger(begin, { x: 0.01, y: 0 }, 33);
  const groot = volgVinger(begin, { x: 0.12, y: 0 }, 33);
  assert.ok(klein.x / 0.01 < 0.4);
  assert.ok(groot.x / 0.12 > 0.8);
});

test("Een gemist beeld houdt de lijn kort vast en een grote sprong begint opnieuw", () => {
  assert.equal(handWasNetInBeeld(200, 264), true);
  assert.equal(handWasNetInBeeld(200, 310), false);
  assert.equal(handSprong({ x: 0.1, y: 0.1 }, { x: 0.12, y: 0.1 }), false);
  assert.equal(handSprong({ x: 0.1, y: 0.1 }, { x: 0.6, y: 0.1 }), true);
});

test("FPS is het aantal gemeten beelden per seconde", async () => {
  const { maakTeller } = await import("../public/js/tempo.mjs");
  const teller = maakTeller(0);
  teller.tel(30);
  assert.equal(teller.lees(1000), 30);
  teller.tel(20);
  assert.equal(teller.lees(2000), 20);
  assert.equal(teller.lees(3000), 0);
});

test("De resolutie gaat alleen omlaag als het meten te lang duurt", async () => {
  const { meetBreedte } = await import("../public/js/tempo.mjs");
  assert.equal(meetBreedte(480, 18), 480);
  assert.equal(meetBreedte(480, 34), 408);
  assert.equal(meetBreedte(225, 50), 224);
});

test("Het scherm tekent tussen twee metingen door zonder voorbij de vinger te gaan", async () => {
  const { vloeiendePlek } = await import("../public/js/tempo.mjs");
  const doel = { x: 1, y: 1 };
  const eerste = vloeiendePlek({ x: 0, y: 0 }, doel, 16);
  const tweede = vloeiendePlek(eerste, doel, 16);
  assert.ok(eerste.x > 0 && tweede.x > eerste.x && tweede.x < 1);
});
