// Meet het aantal beelden per seconde en maak de penbeweging vloeiend
// Meet hoeveel echte beelden in een tijdvak binnenkwamen
export function maakTeller(startTijd) {
  let begin = startTijd;
  let aantal = 0;
  let laatste = 0;

  return {
    tel(hoeveelheid = 1) {
      aantal += hoeveelheid;
    },
    lees(nu) {
      const tijd = nu - begin;
      if (tijd >= 1000) {
        laatste = Math.round(aantal * 1000 / tijd);
        begin = nu;
        aantal = 0;
      }
      return laatste;
    },
  };
}

export function meetBreedte(huidigeBreedte, verwerkingstijd) {
  const laagste = 224;
  if (verwerkingstijd < 32 || huidigeBreedte <= laagste) return huidigeBreedte;
  return Math.max(laagste, Math.round(huidigeBreedte * 0.85));
}

export function vloeiendePlek(van, naar, tijd) {
  if (!van) return naar;
  const deel = 1 - Math.exp(-Math.max(0, Math.min(60, tijd)) / 22);
  return { x: van.x + (naar.x - van.x) * deel, y: van.y + (naar.y - van.y) * deel };
}
