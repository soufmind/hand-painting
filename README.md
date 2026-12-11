# Hand Painting

Teken met je hand voor de webcam. Met je wijsvinger bepaal je waar de pen staat. Knijp je duim en wijsvinger samen en beweeg je hand om een lijn te trekken. Laat los om te stoppen.

Tekenen kan ook met de muis of op een touchscreen.

Je hebt vier kleuren en kunt zelf kiezen hoe dik je lijnen zijn. Een foutje? Gum een stukje uit of maak de laatste lijn ongedaan.

Met **Nieuw blad** begin je opnieuw op een leeg blad. Klik op **Bewaar als PNG** om je tekening te downloaden.

## Starten in VS Code

Gebruik Node.js 20 of hoger. Open in VS Code een terminal in de projectmap en voer deze commando's uit.

```sh
npm ci
npm run bouwen
npm start
```

Open [localhost:8010](http://localhost:8010). Wil je met je hand tekenen? Klik dan op **Camera starten**.

De camera werkt alleen via HTTPS of op localhost. Voor de handherkenning heb je WebGL nodig. Zonder WebGL kun je nog steeds met de muis of op een touchscreen tekenen.

## Waar staat wat?

| Map of bestand | Inhoud |
| --- | --- |
| `app/knijpen.mjs` | Meet de afstand tussen je duim en wijsvinger |
| `public/js/bediening.mjs` | Koppelt de camera en de knoppen aan het tekenblad |
| `public/js/tekenblad.mjs` | Tekent de lijnen en slaat je tekening op als PNG |
| `public/js/camera.mjs` | Vraagt toegang tot de webcam en laadt MediaPipe |
| `resources/views/index.html` | De knoppen en teksten op de pagina |
| `resources/css/style.css` | De opmaak van de pagina |
| `tests/knijpen.test.mjs` | Test het knijpen en de positie op het tekenblad |

Start de tests met `npm test`.

## Hoe blijft de pen je hand volgen?

De app vraagt de webcam om 30 beelden per seconde. Kan je apparaat dat tempo niet bijhouden? Dan slaat de app oude beelden over, zodat je niet hoeft te wachten tot alle eerdere beelden zijn verwerkt.

MediaPipe draait waar mogelijk in een aparte worker en probeert eerst de GPU te gebruiken. Lukt dat niet, dan schakelt Hand Painting over op een andere manier om je hand te herkennen.

De aanwijzer volgt het verversingstempo van je scherm. Naast het camerabeeld zie je hoeveel beelden per seconde je webcam levert, hoeveel beelden de handherkenning verwerkt en hoe vaak je scherm ververst.

Die cijfers kunnen verschillen.

## Bronnen en privacy

Voor de handherkenning gebruik ik [MediaPipe Hand Landmarker van Google](https://github.com/google-ai-edge/mediapipe). Tijdens het bouwen haalt de app het officiële model op en controleert het bestand. Bij het schrijven van de code voor de site heb ik AI gebruikt.

Je browser verwerkt de camerabeelden op je eigen apparaat. De site slaat ze nergens op en verstuurt ze ook niet.

Je tekening blijft op de geopende pagina staan, tenzij je die als PNG downloadt.
