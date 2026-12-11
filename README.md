# Hand Painting

Teken met je hand voor de webcam. Beweeg je wijsvinger om te richten. Knijp je duim en wijsvinger samen om te tekenen en laat los om te stoppen. Je kunt ook tekenen met een muis of touchscreen.

Je kunt kiezen uit vier kleuren, de dikte aanpassen, gummen en lijnen ongedaan maken. Met **Nieuw blad** maak je het blad leeg. **Bewaar als PNG** downloadt je tekening.

## Starten in VS Code

Je hebt Node.js 20 of hoger nodig. Open een terminal in de projectmap en voer uit:

```sh
npm ci
npm run bouwen
npm start
```

Open [localhost:8010](http://localhost:8010). Klik op **Camera starten** als je je webcam wilt gebruiken. De camera werkt via HTTPS of localhost en handherkenning heeft WebGL nodig. De muis en touch werken ook zonder WebGL.

## Waar staat wat?

| Map of bestand | Inhoud |
| --- | --- |
| `app/knijpen.mjs` | Meet de afstand tussen duim en wijsvinger |
| `public/js/bediening.mjs` | Verbindt de camera en knoppen met het blad |
| `public/js/tekenblad.mjs` | Tekent lijnen en bewaart de PNG |
| `public/js/camera.mjs` | Vraagt de webcam aan en laadt MediaPipe |
| `resources/views/index.html` | De knoppen en de tekst op de pagina |
| `resources/css/style.css` | De opmaak |
| `tests/knijpen.test.mjs` | Test de knijpbeweging en plaats op het blad |

Draai `npm test` om de tests te starten.

## Vloeiend tekenen

MediaPipe rekent waar mogelijk in een aparte worker en probeert de GPU eerst. Als die route niet werkt gebruikt Hand Painting een reservepad. De camera wordt gevraagd om 30 beelden per seconde. Op een druk apparaat worden oude beelden niet in een rij gezet. Het tekenblad werkt de aanwijzer bij op het tempo van het scherm. Naast de camera zie je het gemeten tempo van de camera, de handherkenning en het scherm. De drie waarden kunnen verschillen.

## Bronnen en privacy

Handherkenning gebruikt [MediaPipe Hand Landmarker van Google](https://github.com/google-ai-edge/mediapipe). Tijdens het bouwen wordt het officiële model opgehaald en gecontroleerd. De eigen sitecode is met AI-hulp gemaakt.

De browser verwerkt het camerabeeld op je eigen apparaat. De site verstuurt of bewaart geen webcamframes. Tekeningen blijven in de geopende pagina tenzij je ze als PNG downloadt.
