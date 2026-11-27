# Design

## Context

Der archivierte Change `hands-free-voice-input` hat den Session-Flow grundlegend geändert (siehe `proposal.md` – Why und `openspec/changes/archive/2026-11-06-hands-free-voice-input/design.md`):

- `handleStartSession` in `app/src/ui/app.js` geht nach Session-Start **sofort** per `beginInput` in `awaiting-result` und startet `startVoiceCaptureIfEnabled()` – es gibt keinen "Eingeben"-Klick mehr im Voice-Flow (der `#begin-input`-Button existiert im `announcing`-State weiterhin als manueller Einstieg, wird aber nach Session-Start nicht mehr gebraucht).
- Jeder erkannte oder manuelle Wert landet im State `confirming-countdown` (`app/src/state/sessionMachine.js`), gerendert in `app/src/ui/sessionView.js` mit `.confirm-label` "Erkannte Distanz", `.confirm-value`, `.countdown` ("Wird in N Sekunde(n) gespeichert …" bzw. "Ansage läuft …"), Buttons `#confirm-shot` ("Bestätigen") und `#correct-shot` ("Korrigieren").
- Der Countdown läuft in `app.js` mit `CONFIRM_DELAY_MS = 3000` (setTimeout) plus 250-ms-Intervall fürs Rendering; gestartet wird er erst **nach** der TTS-Ansage des Werts (`startCountdownAfterAnnouncement`), damit lange Zahlen nicht abgeschnitten werden.
- "Beenden" (`#end-session`) ist in **allen** Session-States gerendert (announcing, awaiting-result, confirming-countdown, confirming, session-ended).
- Der alte Push-to-Talk-Button `#voice-input` existiert nicht mehr; `startVoiceCapture`/`stopVoiceCapture` (einmalig) existieren zwar noch in `voiceInput.js`, werden von der UI aber nicht mehr verwendet.

IST-Zustand der E2E-Suite (`app/e2e/`, Playwright gegen `vite preview` auf Port 4173, Projekt `chromium`):

- `voice-input.spec.js` (4 Tests) und `voice-session.spec.js` (2 Tests) erwarten `#voice-input`, klicken nach Session-Start auf "Eingeben" und erwarten nach Aufnahme den `confirming`-State (Label "Eingegebene Distanz") – alles obsolet.
- `session-flow.spec.js` Test 1 ("full session flow") klickt pro Schlag auf "Eingeben" → "Weiter" → "Bestätigen"; nach dem neuen Flow landet "Weiter" direkt in `confirming-countdown`, und "Bestätigen" funktioniert dort weiterhin, aber der "Eingeben"-Klick ist nach Session-Start überflüssig (State ist bereits `awaiting-result`).
- `session-input.spec.js` klickt nach Session-Start auf "Eingeben" – im neuen Flow ist der State bereits `awaiting-result`, der Klick auf `#begin-input` existiert dort nicht mehr (der Button gibt es nur in `announcing`).
- `settings.spec.js`, `offline.spec.js`, `clubs.spec.js`, `voice-settings.spec.js` sind vom Flow-Wechsel nicht betroffen (voice-settings testet nur den Toggle + Persistenz).

Bestehende Mock-Hooks im Produktivcode (bewusst für E2E angelegt, siehe `voiceInput.js`): `window.__E2E_VOICE_MOCK__ = true` überspringt Modell-Download und `prepareVoiceModel`; `window.__e2eTranscribe(audioData, sampleRate)` ersetzt die ASR. Der **Streaming-Pfad** (`startContinuousVoiceCapture` → `startStreamingRecording`) ruft im Mock-Modus `__e2eTranscribe` **pro Audio-Chunk** auf und wertet jedes Ergebnis einzeln aus – die bestehende Mock-Strategie "ein Transkript fürs ganze Test" reicht dafür nicht mehr.

## Goals / Non-Goals

**Goals:**
- Alle E2E-Tests grün gegen den neuen Hands-Free-Flow, ohne Produktivcode zu ändern.
- Deterministische, schnelle, offline lauffähige Voice-Tests (kein Modell-Download, kein echtes Mic, kein echtes TTS).
- Wiederverwendbare Mock-/Setup-Helfer, damit künftige Flow-Änderungen nur an einer Stelle gepflegt werden.

**Non-Goals:**
- Keine Änderungen an `app/src/**` (Produktionscode), am Server oder an `playwright.config.js` (außer bei zwingendem Bedarf, z. B. Timeout).
- Kein Test des echten Vosk-Modells oder echter TTS-Ausgabe – dafür gibt es Unit-Tests und das Device-Test-Protokoll.
- Kein neues Test-Framework; Playwright bleibt.

## Decisions

### 1. Gemeinsame Helper-Datei statt Copy-Paste

`installVoiceMocks` aus `voice-input.spec.js` wird nach `app/e2e/helpers/voiceMocks.js` verlagert und exportiert:

- `installVoiceMocks(page, transcripts)` – installiert via `page.addInitScript` **vor** jedem Seitenaufruf: `__E2E_VOICE_MOCK__`, `__e2eTranscribe` (aus einer Warteschlange: pro Aufruf das nächste Transkript, danach das letzte wiederholen oder leer), Fake-`getUserMedia`-Stream, `MediaRecorder`-Mock, `AudioContext`/`OfflineAudioContext`-Mock, **`speechSynthesis`-Mock**.
- `addClub(page, { name, min, max })`, `enableVoice(page)`, `startSession(page)` – wiederverwendbare Setup-Schritte (Club anlegen, Voice-Toggle setzen, zurück, "Session starten").

**Alternative:** Mocks pro Spec duplizieren. Abgelehnt – die 4 betroffenen Specs brauchen identisches Setup; Drift wäre vorprogrammiert.

### 2. MediaRecorder-Mock für den Streaming-Pfad

`recorder.js` ruft im Streaming-Modus `recorder.start(intervalMs)` (500 ms) und im `setInterval` `recorder.requestData()`; `processStreaming()` dekodiert die akkumulierten Blobs und emittiert wachsende Chunks. Der Mock muss daher:

- `start(timeslice)` akzeptieren und `state = 'recording'` setzen,
- bei `requestData()` ein `ondataavailable`-Event mit einem Blob auslösen,
- `stop()` → `onstop` feuern (mit `streamingStopRequested`-Semantik: der Mock feuert `ondataavailable` + `onstop`, die App behandelt das als intentionalen Stop),
- `AudioContext.decodeAudioData` einen wachsenden Puffer liefern (z. B. Länge = Anzahl bisheriger requestData-Aufrufe × 8000 Samples), damit `processStreaming` tatsächlich Chunks emittiert.

Jeder emittierte Chunk ruft `__e2eTranscribe` auf; bei einem plausiblen Wert (via `extractDistance` mit Session-Range) feuert `onResult` → `confirming-countdown`. Damit ein einzelner "Sprechakt" simuliert wird, liefert die Transkript-Warteschlange z. B. `['', '', 'dreiundsiebzig', '']` – leere Transkripte werden verworfen, das dritte Chunk liefert den Wert. Einfacher: `__e2eTranscribe` gibt das nächste **nicht-leere** Transkript erst nach N leeren Chunks zurück (konfigurierbar), oder die Warteschlange wird pro Chunk konsumiert und Tests setzen sie passend. Design-Entscheidung für die Implementierung: Warteschlange pro Chunk, Tests legen Sequenzen an.

**Alternative:** Einen einzelnen langen Chunk simulieren. Abgelehnt – `processStreaming` emittiert nur *wachsende* Deltas, ein einmaliger Blob würde nach dem ersten Chunk nichts mehr liefern.

### 3. speechSynthesis-Mock: sofortiges `onend`

Ohne Mock löst `speak()` in `app.js` nie `onend` aus (Chromium ohne Voices feuert teils nie Events) und der Watchdog (`SPEAK_WATCHDOG_MS = 3500`, re-armed while `speaking`) sowie der Hard Cap (15 s) verzögern jeden Test massiv. Der Mock:

```js
window.SpeechSynthesisUtterance = class { constructor(text) { this.text = text } }
window.speechSynthesis = {
  speaking: false, pending: false,
  getVoices: () => [],
  cancel: () => {},
  speak: (u) => { queueMicrotask(() => u.onend?.()) },
}
```

Damit endet jede Ansage sofort, `isSpeaking` wird false, `announceWhileMuted` startet das Mic neu und `startCountdownAfterAnnouncement` startet den 5-s-Countdown deterministisch.

**Alternative:** Countdown-Dauer per Test-Hook verkürzen (z. B. `window.__E2E_CONFIRM_DELAY_MS__`). Abgelehnt – das würde Produktivcode nur für Tests ändern (verletzt "kein Produktivcode ändern"); stattdessen warten Tests mit Playwright-Timeouts (s. Decision 5).

### 4. TTS-Feedback-Ton (`playConfirmationTone`) im Mock

`AudioContext` wird bereits gemockt; der Mock braucht zusätzlich `createOscillator`/`createGain` mit `connect`, `start`, `stop`, `gain.setValueAtTime`/`exponentialRampToValueAtTime`, `currentTime` und `resume`, damit `playConfirmationTone()` nicht crasht. (Im aktuellen Mock aus `voice-input.spec.js` fehlen diese – nach Auto-Confirm würde der Ton-Code gegen den unvollständigen Mock laufen.)

### 5. Umgang mit dem 3-Sekunden-Countdown in Tests

`CONFIRM_DELAY_MS = 3000` in `app.js`. Drei Strategien, je nach Szenario:

- **Auto-Bestätigung testen:** explizit warten – `await expect(...).toContainText('1 Schläge', { timeout: 15000 })`. Genug Puffer für 3 s Countdown + TTS-Mock + Render-Intervall (250 ms).
- **Manuelles Bestätigen testen:** Klick auf `#confirm-shot` ("Bestätigen") – `handleConfirmShot` räumt den Countdown ab und bestätigt sofort. Schnell und deterministisch.
- **Korrektur testen:** Klick auf `#correct-shot` ("Korrigieren") → zurück zu `awaiting-result`, oder neue Spracheingabe/neuer Numpad-Wert → Countdown startet neu.

Playwright-Default-Expect-Timeout (5 s) ist für Auto-Confirm zu knapp → in den betroffenen Assertions `timeout` explizit erhöhen (z. B. 15000 ms).

### 6. Mapping alt → neu pro Spec

- `voice-input.spec.js`:
  - "recognizes spoken distance and saves shot only after confirm" → Session starten (Voice an) landet direkt in `awaiting-result` mit `.voice-status` "Hört zu …"; Mock liefert "dreiundsiebzig"; nach Chunk-Verarbeitung erscheint `.confirm-value` 73 mit Label "Erkannte Distanz" und `.countdown`; vor Countdown-Ende "0 Schläge"; Klick "Bestätigen" (oder 15 s warten für Auto-Confirm) → "1 Schläge".
  - "unrecognized speech shows error" → Mock liefert Unsinn; im Streaming-Pfad (`onResult` nur bei plausiblem Wert) gibt es **keinen** Error-Banner mehr für unplausible Transkripte – stattdessen bleibt die App in `awaiting-result` mit "Hört zu …". Test wird angepasst: Numpad bleibt sichtbar, manuelle Eingabe funktioniert. (Im Streaming-Modus ist `onError` nur für echte Aufnahme-/ASR-Fehler vorgesehen.)
  - "mic button hidden when voice disabled" → ohne Voice-Toggle: nach Session-Start `awaiting-result`, `.numpad` sichtbar, **kein** `.voice-status` mit "Hört zu". (Es gibt keinen Mic-Button mehr – die Assertion wird auf "kein Voice-Status / kein Zuhören" umgestellt.)
  - "voice toggle persists after reload" → unverändert (nur Settings-Persistenz), ggf. Helper verwenden.
- `voice-session.spec.js`:
  - "voice input button appears when voice is enabled" → umbenennen/umschreiben: nach Session-Start (Voice an) ist `.voice-status` mit "Hört zu …" sichtbar (Auto-Listen ohne Klick).
  - "hidden when disabled" → `.voice-status` "Hört zu" nicht sichtbar; Numpad da.
- `session-flow.spec.js` Test 1: "Eingeben"-Klicks nach Session-Start entfernen (State ist bereits `awaiting-result`); pro Schlag: Numpad → "Weiter" → jetzt `confirming-countdown` (Label "Erkannte Distanz") → "Bestätigen" (schneller als 3 s warten). **Hinweis beim Anwenden:** Der Undo-Button (`#undo-shot`) wird nur im transienten `announcing`-State gerendert, der im Hands-Free-Flow nie sichtbar wird (Start und Bestätigen transitionieren direkt nach `awaiting-result`) – „Rückgängig“ ist damit im UI nicht erreichbar. Der Test endet daher mit 2 Schlägen in der Stats-Ansicht; shot correction/deletion ist in der Stats-Ansicht unit-getestet. (Nach Nutzerentscheidung; Produktlücke bewusst nicht mit Produktcode behoben.)
- `session-input.spec.js`: "Eingeben"-Klick entfernen; direkt nach Session-Start `.input-display` vorbefüllt mit Ziel-Distanz, Numpad ersetzt, ± funktioniert.
- `settings.spec.js`, `offline.spec.js`, `clubs.spec.js`, `voice-settings.spec.js`: prüfen, ob sie nach Session-Start "Eingeben" klicken (offline.spec.js nicht, settings/clubs nicht) – voraussichtlich unverändert.

### 7. Test-Hooks: keine neuen nötig im Produktivcode

Alle nötigen Hooks existieren bereits (`__E2E_VOICE_MOCK__`, `__e2eTranscribe`, `__lastRecognition`, `__lastPartialTranscript`). Die Erweiterung beschränkt sich auf die **Seite des Mocks** (Warteschlange, MediaRecorder-Streaming-Verhalten, speechSynthesis). Falls sich beim Implementieren herausstellt, dass z. B. die Chunk-Rate hartkodiert ist und Tests flaky macht, ist ein optionaler `window.__E2E_CHUNK_MS__`-Hook denkbar – **aber** das wäre Produktivcode; nur mit ausdrücklicher Freigabe, sonst Playwright-seitige Steuerung (länger warten, mehrere requestData-Zyklen abwarten) bevorzugen.

## Risks / Trade-offs

- **[Flakiness durch Timing]** Countdown (3 s) + 250-ms-Render-Intervall + Chunk-Intervalle (500 ms) summieren sich → Mitigation: generous Playwright-Timeouts (15 s) bei Auto-Confirm-Assertions; manuelle "Bestätigen"-Klicks wo der Countdown nicht selbst getestet werden soll.
- **[Mock-Drift zum echten Recorder]** Der MediaRecorder-Mock kann vom echten Verhalten abweichen (z. B. `requestData` ohne Daten). → Mitigation: Mock spiegelt die in `recorder.js` tatsächlich verwendeten Aufrufe (`start(timeslice)`, `requestData()`, `stop()`, `ondataavailable`, `onstop`, `onerror`, `state`).
- **[Chromium speechSynthesis real vs. mock]** Ohne Mock feuert Chromium `onend` teils nie → Mitigation: Mock immer in Voice-Specs installieren (auch für Nicht-Voice-Flows, die TTS auslösen – Session-Start ansagt ja das Ziel! **Wichtig:** `handleStartSession` ruft `announceTarget` auf – ohne speechSynthesis-Mock hängt jeder Session-Start am Watchdog (3,5 s) oder Hard Cap (15 s). Daher Mock in **allen** Specs installieren, die eine Session starten, oder global via `test.beforeEach`/`use` in einer gemeinsamen Setup-Datei.)
- **[Leere Transkripte im Streaming-Mock]** `__e2eTranscribe` wird pro Chunk aufgerufen; ein Test mit festem Einzeltranskript würde bei jedem Chunk denselben Wert liefern → Wert wird mehrfach "erkannt" (Countdown reset). → Mitigation: Warteschlange, die nach dem letzten Eintrag leere Strings liefert.
- **[`fullyParallel: true` + gemeinsame IndexedDB]** Jeder Test bekommt einen eigenen Browser-Context (Playwright-Isolation) – kein Shared-State-Problem.

## Migration Plan

- Reine Test-Änderung; kein Rollout nötig. Reihenfolge: Helper-Datei → `voice-session.spec.js` → `voice-input.spec.js` → `session-flow.spec.js` → `session-input.spec.js` → Gesamtlauf `npm run test:e2e` grün → `npm test` (Unit-Tests) als Smoke-Check → `openspec validate`.
- Rollback: Tests sind versioniert; bei Regression einzelner Specs können diese vorübergehend mit `test.skip` markiert werden, ohne den Rest der Suite zu blockieren (nur als Notlösung, nicht als Endzustand).

## Open Questions

- Soll die Auto-Bestätigung nach 3 s in mindestens einem E2E-Test wirklich durchgewartet werden (langsamer, aber echter Regression-Schutz für `confirming-countdown` → auto-save), oder genügt "Bestätigen"-Klick + Unit-Test? **Empfehlung:** mindestens ein Test wartet den Countdown aus (mit 15-s-Timeout) – decided: ja, in `voice-input.spec.js`.
- Leere-Transkript-Verhalten der Warteschlange nach Verbrauch: leere Strings (Wert wird nicht neu getriggert) – confirmed, passt zu `extractDistance('') === null`.
