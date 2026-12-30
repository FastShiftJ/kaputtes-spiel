# Kaputtes Spiel

Ein 2D-Jump-and-Run voller Fehler. Die Fehler sind die Lösung. 30 Level, 5 Welten, reines HTML, CSS und JavaScript ohne Build-Schritt.

## Veröffentlichen

Es braucht Node.js und ein Cloudflare-Konto. Im Projektordner:

```bash
npx wrangler deploy
```

Beim ersten Mal öffnet sich die Anmeldung im Browser. Danach steht die Adresse im Terminal (`https://kaputtes-spiel.<dein-name>.workers.dev`). Den Namen änderst du in `wrangler.jsonc`.

Lokal ausprobieren: `npx wrangler dev`

## Steuerung

| | PC | iPad und Handy |
|---|---|---|
| Laufen | A/D oder Pfeile | Knöpfe links |
| Springen | Leertaste, W oder Pfeil hoch | Knopf rechts |
| Neustart, Pause, Ton, Tipp | R, P oder Esc, M, T | Knöpfe am Rand |
| Menü, Regler, Code | Maus | Finger |

## Aufbau

- `public/js/sim.js`: Spiellogik ohne Grafik, fester Takt von 60 Schritten pro Sekunde
- `public/js/levels.js`: alle Level als Textkarten, dazu Nachrichten und Tipps
- `public/js/render.js`, `audio.js`, `main.js`, `save.js`, `font.js`: Grafik, Ton, Ablauf und Eingabe, Speichern, Pixelschrift
- `test/`: Prüfungen

## Prüfen

```bash
npm test
```

spielt gespeicherte Lösungen aller Level und Käfer nach und testet mit Zufallseingaben auf Abstürze. Nach Änderungen an Leveln sucht `npm run test:suche` alle Lösungen neu. Die Suche prüft auch, dass kein Level ohne seinen Bug lösbar ist. `npm run test:browser` spielt alles im echten Browser durch und braucht Playwright.
