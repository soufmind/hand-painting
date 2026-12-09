// Meet de vingers en reken uit waar de pen hoort te staan
// Meet de afstand met dezelfde schaal voor beide kanten van het camerabeeld
function afstand(a, b, verhouding) {
  return Math.hypot((a.x - b.x) * verhouding, a.y - b.y);
}

function begrens(getal) {
  return Math.max(0, Math.min(1, getal));
}

export function leesVingers(punten, breedteVerhouding, wasDicht) {
  if (!punten || !Number.isFinite(breedteVerhouding) || breedteVerhouding <= 0) return null;
  const [pols, duim, wijsvinger, middelknokkel] = [punten[0], punten[4], punten[8], punten[9]];

  for (const punt of [pols, duim, wijsvinger, middelknokkel]) {
    if (!punt || !Number.isFinite(punt.x) || !Number.isFinite(punt.y)) return null;
  }

  const palm = afstand(pols, middelknokkel, breedteVerhouding);
  if (palm < 0.035) return null;

  // Deel door de grootte van de palm zodat dichtbij en verder weg beide werken
  const ruimte = afstand(wijsvinger, duim, breedteVerhouding) / palm;

  // Loslaten heeft wat meer ruimte nodig zodat een stille hand niet blijft klikken
  const dicht = ruimte <= (wasDicht ? 0.43 : 0.31);

  // Spiegel links en rechts zoals in het voorbeeld van de webcam
  const x = begrens((1 - wijsvinger.x - 0.08) / 0.84);
  const y = begrens((wijsvinger.y - 0.08) / 0.84);

  return { x, y, dicht };
}

export function volgVinger(vorig, nieuw, milliseconden = 33) {
  if (!vorig) return { x: nieuw.x, y: nieuw.y };

  const verschilX = nieuw.x - vorig.x;
  const verschilY = nieuw.y - vorig.y;
  const afstand = Math.hypot(verschilX, verschilY);

  // Houd de pen stil als de camera een heel kleine beweging ziet
  if (afstand < 0.0045) return vorig;

  // Volg grote afstanden sneller dan kleine bewegingen
  const reactieTijd = Math.max(19, 105 - afstand * 1350);
  const tijd = Math.max(1, Math.min(60, milliseconden));
  const deel = 1 - Math.exp(-tijd / reactieTijd);

  return {
    x: vorig.x + verschilX * deel,
    y: vorig.y + verschilY * deel,
  };
}

export function handWasNetInBeeld(laatstGezien, nu) {
  return nu - laatstGezien <= 100;
}

export function handSprong(vorig, nieuw) {
  return Boolean(vorig && Math.hypot(nieuw.x - vorig.x, nieuw.y - vorig.y) > 0.2);
}

export function plekTijdensKnijpen(lijn, vinger) {
  const dx = vinger.x - lijn.startVinger.x;
  const dy = vinger.y - lijn.startVinger.y;

  // De pen blijft staan tot de wijsvinger echt beweegt
  if (Math.hypot(dx, dy) >= 0.016) lijn.beweegt = true;
  if (!lijn.beweegt) return lijn.startPlek;

  // Meet vanaf de knijp zodat de beweging van het knijpen niet meetelt
  return {
    x: begrens(lijn.startPlek.x + dx),
    y: begrens(lijn.startPlek.y + dy),
  };
}
