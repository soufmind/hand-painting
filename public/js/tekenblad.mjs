// Teken lijnen, maak wijzigingen ongedaan en bewaar het blad
export function maakTekenblad(canvas, bijWijziging) {
  const penseel = canvas.getContext("2d");
  const geschiedenis = [];
  let lijn = null;

  function zetPenseel(stuk) {
    penseel.globalCompositeOperation = stuk.gum ? "destination-out" : "source-over";
    penseel.strokeStyle = penseel.fillStyle = stuk.kleur;
    penseel.lineWidth = stuk.dikte;
    penseel.lineCap = "round";
  }

  function stip(punt) {
    penseel.beginPath();
    penseel.arc(punt.x, punt.y, penseel.lineWidth / 2, 0, Math.PI * 2);
    penseel.fill();
  }

  function verbind(van, naar) {
    penseel.beginPath();
    penseel.moveTo(van.x, van.y);
    penseel.lineTo(naar.x, naar.y);
    penseel.stroke();
  }

  function tekenAlles() {
    penseel.clearRect(0, 0, canvas.width, canvas.height);
    let heeftInkt = false;

    for (const actie of geschiedenis) {
      if (actie.leeg) {
        penseel.clearRect(0, 0, canvas.width, canvas.height);
        heeftInkt = false;
      } else {
        zetPenseel(actie);
        stip(actie.punten[0]);
        for (let i = 1; i < actie.punten.length; i++) {
          verbind(actie.punten[i - 1], actie.punten[i]);
        }
        if (!actie.gum) heeftInkt = true;
      }
    }

    bijWijziging(heeftInkt, geschiedenis.length > 0);
  }

  return {
    begin(punt, instelling) {
      lijn = { ...instelling, punten: [punt] };
      geschiedenis.push(lijn);
      zetPenseel(lijn);
      stip(punt);
      bijWijziging(true, true);
    },
    verder(punt) {
      if (!lijn) return;
      const vorig = lijn.punten.at(-1);
      if (Math.hypot(punt.x - vorig.x, punt.y - vorig.y) < 0.8) return;
      lijn.punten.push(punt);
      verbind(vorig, punt);
    },
    stop() {
      lijn = null;
    },
    ongedaan() {
      lijn = null;
      geschiedenis.pop();
      tekenAlles();
    },
    wis() {
      lijn = null;
      geschiedenis.push({ leeg: true });
      tekenAlles();
    },
    bewaar() {
      // De gum maakt delen doorzichtig en bij het opslaan komt er wit achter
      const bestand = document.createElement("canvas");
      bestand.width = canvas.width;
      bestand.height = canvas.height;
      const uitvoer = bestand.getContext("2d");
      uitvoer.fillStyle = "#fff";
      uitvoer.fillRect(0, 0, canvas.width, canvas.height);
      uitvoer.drawImage(canvas, 0, 0);
      bestand.toBlob((png) => {
        if (!png) return;
        const url = URL.createObjectURL(png);
        const link = document.createElement("a");
        link.href = url;
        link.download = "hand-painting.png";
        link.click();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
      }, "image/png");
    },
  };
}
