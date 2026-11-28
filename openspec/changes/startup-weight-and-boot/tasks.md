# Tasks

## 1. Boot-Shell und Wachhund

- [x] 1.1 `app/index.html`: statische Boot-Shell (`#boot`, `#boot-text`, `#boot-retry` mit `hidden`) und `<script src="/boot.js" defer>` ergänzen; Statuszeile nicht statisch duplizieren, sondern die Ladezeile im App-Container belassen; Verifikation: `npm run dev` zeigt vor dem ersten Render „Wird geladen …“, ohne Layoutsprung danach.
- [x] 1.2 `app/public/boot.js` anlegen: 10-s-Timer, `window.__wedgeBooted`-Prüfung, Fehlertext + Retry, Aufräumen bei `wedge:booted`; Verifikation: Vitest (jsdom, Timer-Mock) für Abbruch bei Flag und Ersatztext bei Ablauf.
- [x] 1.3 `app/src/main.js`: `__wedgeBooted = true` + `wedge:booted` nach erfolgreichem `initApp`, Fehlerfläche mit Überschrift, Fehlertext (Textknoten) und „Erneut laden“ im Catch; Verifikation: Vitest mit abgelehntem `initApp` findet Fehlerfläche und Retry, kein rohes Markup.
- [x] 1.4 `app/src/style.css`: Boot-Zeile und Fehlerfläche im bestehenden System (keine neue Farbe, 12 px Radius, 44-px-Retry); Verifikation: Screenshot bei 390×844, Kontrast ≥4.5:1.

## 2. Statuszeile

- [x] 2.1 `app.js`: `pending`-Text „Wird vorbereitet …“ statt „Initialisieren …“; `ready`/`offline` unverändert, In-Place-Update bleibt; Verifikation: Vitest prüft die drei Texte, `offline.spec.js` bleibt grün.

## 3. Sprach-Stack entkoppeln

- [x] 3.1 `app/src/voice/asr.js`: statischen `vosk-browser`-Import durch memoisierten dynamischen Import in `loadAsrModel()` ersetzen; Verifikation: `app/src/voice/asr.test.js` grün, und ein Dev-Request-Log auf `/` enthält keinen `vosk-browser`-Eintrag.
- [x] 3.2 `app/src/voice/voiceStates.js` mit `VOICE_STATES`, `getVoiceStateLabel`, `DEFAULT_MODEL`, `ASR_MODELS` extrahieren und aus `voiceInput.js`/`asr.js` re-exportieren; Verifikation: bestehende Imports in `app.js`/`configView.js` funktionieren, Vitest grün.
- [x] 3.3 `app/src/voice/voiceRuntime.js` als memoisierte Fassade (`loadVoiceRuntime()`, `startCapture`, `stopCapture`, `isCaptureActive`) anlegen und `app.js` auf dynamisches Laden umstellen (Vorwärmen bei `voiceEnabled` beim Start, Start der Aufnahme nach der Ansage, No-op bei nicht geladenem Modul); Verifikation: Vitest für „Sprache aus → kein Import“, „Sprache an → Import einmal“, „Stop ohne Import ist No-op“.
- [ ] 3.4 Ansage-Reihenfolge prüfen: `handleStartSession` spricht vor jedem `await` auf den Stack; Verifikation: `voice-session.spec.js` grün und ein manueller iPhone-Test (Ansage hörbar, Aufnahme startet danach) im Change notiert.
  - **Offen (3.4):** E2E `e2e/voice-session.spec.js` grün (2/2, 2026-11-28). Der manuelle iPhone-Test – Ansage hörbar, Aufnahme startet danach, Flugmodus – ist per Nutzerentscheidung auf später gelegt und noch nicht bestätigt. Der Task bleibt deshalb offen; der Change wird nach dem Gate **nicht** archiviert.

## 4. Precache und Offline

- [x] 4.1 `cd app && npm run build` und in `dist/sw.js` prüfen, dass ein Precache-Eintrag mit `vosk-browser-` und `.js` existiert und die Modell-Zip enthalten bleibt; Verifikation: `grep -o 'vosk-browser-[^"]*\.js' dist/sw.js` liefert mindestens einen Treffer.
- [x] 4.2 `cd app && E2E_BASE_URL=http://localhost:<port> npx playwright test e2e/offline.spec.js` gegen den Preview-Build; Verifikation: Flugmodus-Szenarien grün, Spracheingabe startet im Offline-Fall.

## 5. E2E-Regression Start

- [x] 5.1 `app/e2e/startup.spec.js` schreiben: Boot-Zeile vor/nach dem ersten Render, Wachhund nach blockiertem Modul, Fehlerfläche bei abgelehntem `initApp`, Status „Wird vorbereitet …“, keine `vosk-browser`-/Modell-Anfrage auf `/` bei deaktivierter Sprache; Verifikation: `npx playwright test e2e/startup.spec.js` grün.
- [x] 5.2 Bestehende Specs prüfen, die auf den ersten Screen warten (`navigation.spec.js`, `offline.spec.js`, `deployment.spec.js`): Boot-Shell darf keine Assertion stören; Verifikation: die drei Specs einzeln grün.

## 6. Gate

- [ ] 6.1 `cd app && npm run build && npm run test:e2e && npm test` — Build exit 0, E2E 0 failures (inklusive `startup.spec.js`), Vitest grün.
- [ ] 6.2 `openspec validate startup-weight-and-boot --strict` erfolgreich; Verifikation: Exit 0.
