## Why

Die Wedge Game PWA erscheint auf dem iPhone-Home-Screen mit einem generischen Platzhalter-Icon (dunkler Hintergrund, grüner Kreis, weißer "W"-Buchstabe). Das vorhandene Motiv `Polished Golf Wedge on Lush Fairway.png` im Projekt-Root zeigt einen Golf-Wedge auf einem grünen Fairway und ist als Icon-Motiv komponiert (Schärfe auf dem Wedge, unscharfer Hintergrund). Es soll das Home-Screen-Icon der App ersetzen, damit die App beim Start vom Home-Screen erkennbar ist.

Das Motiv liegt als quadratisches 1254x1254-PNG mit einem hellen Rand (links/rechts/oben je 54-61 px, unten 63 px) und bereits abgerundeten Ecken vor. Dieser Rand und die doppelte Eckenrundung (Motiv-Rundung plus iOS-Squircle-Maske) würden als weißer Rahmen bzw. als abgeschnittene Ecken im Icon sichtbar werden und müssen beim Erzeugen der Icon-Dateien entfernt werden.

## What Changes

- Neues Home-Screen-Icon aus dem vorhandenen Motiv `Polished Golf Wedge on Lush Fairway.png` erzeugen:
  - Den hellen Rand entfernen (Crop auf die Motiv-Bounding-Box x 55..1199, y 61..1190, anschliessend Resampling auf quadratisch 1145x1145).
  - Die im Motiv enthaltene Eckenrundung nicht übernehmen: das Motiv wird randlos bis an den Icon-Rand gestreckt, damit die von iOS aufgelegte Icon-Maske sauber über die Ecken greift.
  - Ableitung als reproduzierbares Skript `app/scripts/generate_icons.py` (Pillow), das die gemessenen Crop-Koordinaten als Konstanten enthält und das Quellmotiv im Projekt-Root referenziert (wird mit diesem Change versioniert).
  - Ausgabe als `app/public/icon-192.png` und `app/public/icon-512.png`.
- `apple-touch-icon` in `app/index.html` auf das neue 192er-Bild umstellen (dieser Tag bestimmt das Home-Screen-Icon auf iOS Safari).
- Manifest-Icons in `app/vite.config.js` mit `purpose: 'any'` deklarieren.
- Die Icon-Dateien so dimensionieren und komprimieren, dass sie precached werden können, ohne die Offline-Größe der App unnötig zu belasten.

**Out of Scope:** Android-Launcher-Icon, `maskable`-Icon-Variante und die Optimierung für adaptive Icon-Masken. Die App wird ausschliesslich auf iOS als Home-Screen-PWA verwendet.

**Nicht-BREAKING**: Der App-Start, die Kernfunktionalität und die bestehenden Specs für Trainingssitzung, Voice-Input, Statistik und Konfiguration bleiben unverändert. Es handelt sich um Branding/Metadaten der PWA-Installation, nicht um Laufzeitverhalten.

## Capabilities

### New Capabilities
- `pwa-home-screen-branding`: Die PWA muss auf dem iOS-Home-Screen mit dem Golf-Wedge-Motiv als Icon erscheinen – ohne hellen Rand, ohne doppelte Eckenrundung, in den von iOS erwarteten Größen.

### Modified Capabilities
<!-- Keine. Bestehende Capabilities beschreiben Laufzeitverhalten der App
     (Sessions, Shots, Voice, Stats, Konfiguration); dieses Change berührt
     ausschliesslich Installations-Metadaten. -->

## Impact

- **Neu:** `app/public/icon-192.png`, `app/public/icon-512.png` (ersetzen die bisherigen Platzhalter-Dateien mit identischen Namen), `app/scripts/generate_icons.py`.
- **Geändert:** `app/vite.config.js` (`manifest.icons` um `purpose: 'any'` ergänzen). `app/index.html` bleibt unverändert — der bestehende `apple-touch-icon`-Tag zeigt bereits auf `/icon-192.png`.
- **Quelldatei:** `Polished Golf Wedge on Lush Fairway.png` (1,8 MB, 1254x1254) im Projekt-Root wird mit diesem Change ins Repo committed (bisher untracked), damit das Ableitungsskript auf einem frischen Clone lauffähig ist; das Bild selbst bleibt inhaltlich unverändert.
- **Betroffen von Offline/Build:** Die Icon-PNGs fallen unter die Workbox-`globPatterns` (`**/*.png`) und werden precached. Das Vosk-Modell unter `app/public/models/` ist ein `.zip` und fällt nicht darunter (runtimeCaching). Die 8-MB-Grenze (`maximumFileSizeToCacheInBytes`) gilt pro Datei — die Icon-Korridore (512er ≤ 150 KB, 192er ≤ 60 KB) liegen weit darunter.
- **Nicht betroffen:** Sämtliche UI-Views, das Styling (`app/src/style.css`), Datenbank- und Sync-Logik, E2E-Tests der Trainingsabläufe.
