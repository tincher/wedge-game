## 1. Quellmotiv versionieren und Icon-Ableitung vorbereiten

- [x] 1.1 Quellmotiv `Polished Golf Wedge on Lush Fairway.png` (Projekt-Root, 1254x1254, 1,8 MB) ins Repo committen, damit das Ableitungsskript auf einem frischen Clone lauffähig ist — Verifikation: `git ls-files -- "Polished Golf Wedge on Lush Fairway.png"` liefert den Pfad
- [x] 1.2 Verzeichnis `app/scripts/` anlegen und `app/scripts/generate_icons.py` (Pillow) ablegen. Das Skript enthält die gemessenen Crop-Koordinaten als benannte Konstanten: `CROP_BOX = (55, 61, 1200, 1191)` (Pillow-Crop-Box, exklusiv rechts/unten → effektiv x 55..1199, y 61..1190), mit Kommentar, dass die Werte aus der Messung mit Pixel-Toleranz 240 (Minimumskanal < 240 = Inhalt) stammen und nachgemessen wurden (Zeile y=1191 ist zu 100 % heller Rand, y=1190 noch Motiv). Quellpfad als Konstante/CLI-Argument mit korrektem Quoting des Leerzeichens im Dateinamen; klarer Fehlerhinweis, wenn Pillow fehlt — Verifikation: `python3 app/scripts/generate_icons.py --help` läuft ohne Syntaxfehler und meldet fehlendes Pillow sauber, falls nicht installiert
- [x] 1.3 Im Skript eine dynamische Verifikation der Crop-Box gegen das Quellbild implementieren: jede Kante der Box muss mindestens 50 % Inhalt (Toleranz 240) enthalten, jede Kante 10 px ausserhalb der Box höchstens 5 % Inhalt; Abweichung > 5 px → Abbruch mit Fehlermeldung — Verifikation: Skript meldet bei Lauf die gemessenen Kantenwerte und läuft am aktuellen Motiv durch
- [x] 1.4 Im Skript eine Randprüfung nach dem Crop implementieren: Ein Pixel gilt als einfarbig-weiss, wenn alle Kanäle >= 252 UND Kanal-Streubreite (max-min) <= 3. längster zusammenhängender Lauf einfarbig-weisser Pixel in der mittleren 50 % jeder Kante muss < 5 % der Kantenlänge sein, sonst Abbruch. (Hinweis: „helle" Motivpixel mit min-Kanal >= 240 sind an den Kanten normal — Wolken und Eckenrundung machen 25-99 % aus — und werden von dieser Prüfung bewusst nicht erfasst. Die Eckenrundung des Motivs erzeugt an den Kantenenden weisse Ausschnitte (~20 % pro Seite), daher wird nur die mittlere 50 % geprüft; ein echter heller Rand würde dort einen langen weissen Lauf erzeugen.) — Verifikation: Prüfroutine läuft beim Generieren durch und meldet den gemessenen längsten weissen Lauf pro Kante (gemessen: top 0 %, bottom 0 %, left 1,8 %, right 0,4 %)

## 2. Icon-Dateien erzeugen

- [x] 2.1 `app/public/icon-192.png` aus dem Motiv erzeugen: Crop auf die Box aus 1.2, anschliessend Resampling auf quadratisch 1145x1145 (leichte vertikale Streckung um 15 px ≈ 1,3 %), dann auf 192x192; Ecken NICHT abrunden, Motiv randlos bis zum Icon-Rand — Verifikation: Datei existiert, ist 192x192 PNG, und ein Blick auf das Bild zeigt das Motiv ohne hellen Rahmen und ohne doppelte Eckenrundung
- [x] 2.2 `app/public/icon-512.png` analog in 512x512 erzeugen — Verifikation: Datei ist 512x512 PNG und zeigt dasselbe Motiv wie die 192er-Variante
- [x] 2.3 Dateigrößen gegen die Korridore aus dem Design prüfen (`icon-512.png` ≤ 150 KB, `icon-192.png` ≤ 60 KB; Optimierung: Pillow `optimize=True` + Paletten-PNG mit 256 Farben und Floyd-Steinberg-Dithering) — Verifikation: `ls -l app/public/icon*.png` zeigt beide Werte innerhalb der Korridore (icon-192.png: 21,6 KB, icon-512.png: 105,1 KB)

## 3. PWA-Metadaten auf das neue Icon umstellen

- [x] 3.1 In `app/index.html` den Tag `<link rel="apple-touch-icon" href="/icon-192.png" />` prüfen — er zeigt bereits auf die korrekte Datei, kein Eingriff nötig — Verifikation: `grep apple-touch-icon app/index.html` zeigt `/icon-192.png`, und die referenzierte Datei existiert
- [x] 3.2 In `app/vite.config.js` den `manifest.icons`-Block aktualisieren: `icon-192.png` und `icon-512.png` mit `purpose: 'any'` deklarieren (keine `maskable`-Variante – Android ist out of scope) — Verifikation: `grep -A 20 'icons:' app/vite.config.js` zeigt die zwei Einträge mit `purpose: 'any'`
- [x] 3.3 Prüfen, dass `theme_color` und `background_color` im Manifest auf `#1a1a1a` bleiben (unverändert zum bisherigen Schema) — Verifikation: Manifest-Werte sind unverändert `#1a1a1a`, kein weiterer Eingriff nötig

## 4. Build und Offline-Integration prüfen

- [x] 4.1 `cd app && npm run build` ausführen und prüfen, dass der Build ohne Fehler durchläuft und die beiden Icon-Dateien in `dist/` liegen — Verifikation: Build exitet mit Code 0, `ls dist/*.png` zeigt die Icons
- [x] 4.2 Prüfen, dass die Icons in den Workbox-Precache aufgenommen werden (`globPatterns` matchen `**/*.png`) und keine precachte Datei `maximumFileSizeToCacheInBytes` (8 MB pro Datei) überschreitet — Verifikation: generierte `sw.js` enthält die Icon-Einträge im Precache-Manifest; das 46-MB-Vosk-Modell (`app/public/models/*.zip`) ist NICHT im Precache, sondern nur in `runtimeCaching`
- [x] 4.3 Bestehende Tests laufen lassen (`cd app && npm test`) — Verifikation: Testlauf exitet mit Code 0, keine Regression (121/121 Tests bestanden)

## 5. Visuelle Verifikation auf dem Gerät

- [ ] 5.1 App lokal über HTTPS bereitstellen (`cd app && npm run preview:https`) und auf dem iPhone öffnen — Verifikation: App startet, das Home-Screen-Icon zeigt nach dem Hinzufügen das Golf-Wedge-Motiv *(manuelle Geräte-Verifikation, erfordert iPhone)*
- [ ] 5.2 Bestehende Home-Screen-Installation entfernen und die App neu hinzufügen, da iOS das Icon pro URL cached — Verifikation: auf dem iPhone erscheint das neue Motiv als Icon, ohne hellen Rahmen und mit sauber auf das Motiv fallender Eckenrundung *(manuelle Geräte-Verifikation, erfordert iPhone)*
- [ ] 5.3 App im Flugmodus aus dem Home-Screen starten — Verifikation: App startet vollständig, das Icon-Motiv wird ohne Netzwerkzugriff geladen *(manuelle Geräte-Verifikation, erfordert iPhone)*
