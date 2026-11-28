# Proposal

## Why

Die erste Seite lädt heute den kompletten Sprach-Stack mit: `app.js` importiert `voiceInput.js` statisch, das über `asr.js` das `vosk-browser`-Bündel zieht – **13,2 MB** (Dev, unminifiziert) für einen Bildschirm, auf dem Sprache standardmäßig aus ist und kein Modell geladen wird. Gleichzeitig ist der Start unsichtbar: `#app` bleibt leer, bis `loadData → closeStaleSessions → countPendingRecords → router.start` durch sind; bei langsamem oder fehlgeschlagenem Modul-Laden sieht der Nutzer eine leere dunkle Fläche ohne Erklärung, und die Statuszeile meldet in dieser Zeit „Initialisieren …“ – ein technischer Zustand statt einer Auskunft.

## What Changes

- **Sofort sichtbarer Start.** `app/index.html` enthält eine statische Boot-Shell in `#app` (Statuszeile, „Wird geladen …“, `<noscript>`), die vor jedem JavaScript erscheint und von `initApp` ersetzt wird. Ein kleines, abhängigkeitsfreies `app/src/boot.js` (klassisches Skript, `defer`) setzt einen Wachhund: Bleibt `window.__wedgeBooted` nach 10 s aus, ersetzt es die Ladezeile durch „Die App konnte nicht geladen werden.“ mit „Erneut laden“ – statt einer ewigen Ladeanzeige.
- **Startfehler werden erklärt.** Der `initApp`-Catch setzt keinen rohen Text mehr in `innerHTML`, sondern rendert eine gestaltete Fehlerfläche mit Ursache und Wiederholen-Aktion; `__wedgeBooted` wird erst nach erfolgreichem ersten Render gesetzt.
- **Statuszeile spricht Deutsch, nicht Technik.** Der `pending`-Zustand heißt „Wird vorbereitet …“ statt „Initialisieren …“; `ready`/`offline` bleiben inhaltlich unverändert.
- **Sprach-Stack erst bei Bedarf.** `vosk-browser` wird in `asr.js` dynamisch geladen (nicht mehr statisch importiert), und `voiceInput.js` wird von `app.js` nur noch dynamisch geladen, wenn Spracheingabe aktiviert ist oder eine Session mit aktivierter Sprache startet. Auf dem Setup-Route entstehen damit **keine** `vosk-browser`-Requests; das 46,5-MB-Modell bleibt wie bisher ausschließlich am expliziten Aktivieren.
- **Gesten bleiben intakt.** Das Nachladen des Sprachmoduls darf die TTS-Ansage beim Session-Start nicht hinter ein `await` legen (iOS verliert sonst die Nutzer-Geste für `speechSynthesis`): Die Ansage läuft zuerst, das Modul wird parallel vorgewärmt und erst für die Aufnahme erwartet. Bei aktivierter Sprache beginnt das Vorwärmen bereits beim App-Start.
- **Offline bleibt vollständig.** Alle gebauten JS-Chunks des Sprach-Stacks bleiben im Precache des Service Workers; der Flugmodus-Test der bestehenden Suite bleibt das Gate.

## Capabilities

### New Capabilities

- `app-startup`: Was der Nutzer vor dem ersten gerenderten Screen sieht, wie ein fehlgeschlagener Start erklärt wird und welche Zustände die Statuszeile nennt.

### Modified Capabilities

- `voice-shot-entry`: Das Modell-Management trennt Code-Laden von Modell-Download – der ASR-Code wird erst bei aktivierter Sprache geladen, der Modell-Download weiterhin nur auf ausdrücklichen Wunsch.
- `e2e-tests`: neue Browser-Regression `app/e2e/startup.spec.js` für Boot-Shell, Wachhund, Fehlerfläche und den Nachweis, dass das Setup ohne Sprach-Aktivierung keine `vosk-browser`-Anfrage auslöst.

## Impact

- **App:** `app/index.html` (Boot-Shell, Statuszeile), neu `app/src/boot.js`, `app/src/main.js` (Booted-Flag, Fehlerfläche), `app/src/ui/app.js` (Status-Copy, dynamischer Voice-Import, Vorwärmen), `app/src/voice/asr.js` (dynamischer `vosk-browser`-Import), ggf. `app/vite.config.js` (Precache-Muster für alle JS-Chunks prüfen), `app/src/style.css` (Boot-/Fehlerfläche).
- **Tests:** neu `app/e2e/startup.spec.js`; Anpassungen in `app/e2e/offline.spec.js` (Boot-Shell darf den bestehenden Flow nicht stören); Vitest für `boot.js`/`main.js`-Fehlerpfad und den Voice-Loader.
- **Betrieb:** Kein Server-, Sync- oder Datenmodell-Eingriff. Der Build muss weiterhin alle Chunks precachen; das Deployment-Gate (`scripts/docker-build.sh` + `deployment.spec.js`) bleibt.
- **Out of scope:** Weitere Code-Splitting-Kandidaten (Settings-/Statistik-Views), HTTP-Caching-Header, ML-Pipeline, Modell-Komprimierung.
