# Tasks

## 1. Gemeinsame E2E-Helper mit Voice-/TTS-Mocks

- [x] 1.1 Datei `app/e2e/helpers/voiceMocks.js` anlegen mit Exporten `installVoiceMocks(page, transcripts)`, `addClub(page, { name, min, max })`, `enableVoice(page)` und `startSession(page)`. Mock-Inhalt: `window.__E2E_VOICE_MOCK__ = true`, `window.__e2eTranscribe` als Transkript-Warteschlange (pro Aufruf nächster Eintrag, danach `''`), Fake-`getUserMedia`-Stream, `MediaRecorder`-Mock mit `start(timeslice)`/`requestData()`/`stop()` und `state`, `AudioContext`-Mock inkl. `createOscillator`/`createGain`/`currentTime`/`resume` (für `playConfirmationTone`) und `decodeAudioData` mit wachsendem Puffer, `OfflineAudioContext`-Mock, `speechSynthesis`/`SpeechSynthesisUtterance`-Mock der bei `speak()` sofort `onend` feuert. Verify: `node --check` bzw. Import in Vitest-ladbar; erster importierender Spec läuft.
- [x] 1.2 `speechSynthesis`-Mock so einbauen, dass **jeder** Spec, der eine Session startet, ihn installiert (Session-Start ruft `announceTarget` auf – ohne Mock hängt der Start am 3,5-s-Watchdog/15-s-Hard-Cap). Verify: Session-Start in einem Test ohne Voice-Toggle dauert < 2 s bis `awaiting-result` sichtbar.

## 2. voice-session.spec.js umstellen

- [x] 2.1 Test "voice input button appears when voice is enabled" umschreiben: Club anlegen, Voice aktivieren, Session starten → ohne weiteren Klick `.voice-status` mit "Hört zu …" sichtbar (Auto-Listen). Verify: `npx playwright test e2e/voice-session.spec.js` grün.
- [x] 2.2 Test "hidden when voice is disabled" anpassen: nach Session-Start ist `.numpad` sichtbar und `.voice-status` zeigt kein "Hört zu". Verify: derselbe Lauf grün.

## 3. voice-input.spec.js umstellen

- [x] 3.1 Test "recognizes spoken distance …" auf neuen Flow: Session-Start mit Voice-Mock (Warteschlange mit "dreiundsiebzig") landet direkt in `awaiting-result` ("Hört zu …"); nach Chunk-Verarbeitung `.confirm-value` = 73, `.confirm-label` = "Erkannte Distanz", `.countdown` sichtbar; vor Countdown-Ende Header "0 Schläge"; dann Klick "Bestätigen" (`#confirm-shot`) → "1 Schläge" und `.target-display`/neues Ziel bzw. `awaiting-result`. Verify: Spec grün.
- [x] 3.2 Auto-Bestätigung per Countdown in einem Test durchwarten: nach Erkennung 73 mit `await expect(header).toContainText('1 Schläge', { timeout: 15000 })` auf die automatische Speicherung nach 3 s warten. Verify: Spec grün und in 3 aufeinanderfolgenden Läufen stabil (`npx playwright test e2e/voice-input.spec.js --repeat-each=3`).
- [x] 3.3 Test "unrecognized speech": Mock liefert Unsinn → App bleibt in `awaiting-result` ("Hört zu …"), `.numpad` sichtbar; manuelle Eingabe 80 + "Weiter" → `confirming-countdown` mit `.confirm-value` 80. Verify: Spec grün.
- [x] 3.4 Test "voice disabled": nach Session-Start ohne Voice-Toggle `.numpad` sichtbar, kein "Hört zu"-Status. Test "voice toggle persists after reload" mit Helper umsetzen, Verhalten unverändert. Verify: Spec grün.

## 4. session-flow.spec.js und session-input.spec.js umstellen

- [x] 4.1 `session-flow.spec.js` Test 1: "Eingeben"-Klicks nach Session-Start entfernen; pro Schlag Numpad → "Weiter" (landet in `confirming-countdown`) → "Bestätigen"; "Beenden" bleibt; Stats zeigt 2 Schläge. (Undo-Schritt entfernt: `#undo-shot` ist im Hands-Free-Flow nicht erreichbar, nur im transienten `announcing`-State gerendert – siehe design.md §6.) Test 2 ("empty session") ggf. "Beenden" direkt nach Start klicken (State ist bereits `awaiting-result`, Button existiert dort). Verify: `npx playwright test e2e/session-flow.spec.js` grün.
- [x] 4.2 `session-input.spec.js`: "Eingeben"-Klick entfernen; direkt nach Session-Start `.input-display` mit Ziel-Distanz vorbefüllt, Numpad ersetzt, ± funktioniert. Verify: Spec grün.

## 5. Restliche Specs prüfen und Gesamtlauf

- [x] 5.1 `settings.spec.js`, `offline.spec.js`, `clubs.spec.js`, `voice-settings.spec.js` lesen und bestätigen, dass sie nicht auf das alte Voice-UI zugreifen (kein `#voice-input`, kein "Eingeben" nach Session-Start); ggf. speechSynthesis-Mock via Helper ergänzen, falls ein Session-Start vorkommt. Verify: diese 4 Specs einzeln grün. **Abweichung beim Anwenden:** `settings/clubs/voice-settings` unverändert grün. `offline.spec.js` war unabhängig vom Voice-Flow kaputt (kein Planungs-Issue, aber Blocker für 5.2): Der generierte SW hat kein `clients.claim()`, die erste Seite wird also nie kontrolliert, und ein Reload einer unkrollierten Seite umgeht den SW (Chromium) – das Warten auf `controller.state === 'activated'` und das Offline-Reload auf derselben Seite konnten nie gelingen. Test umgebaut: wartet auf aktive Registration → neue Top-Level-Navigation (`/?relaunch=1`, wie Home-Screen-Relaunch) → dann offline reloaden. 3× stabil grün.
- [x] 5.2 Gesamtlauf `cd app && npm run test:e2e` – alle Tests grün (0 failures), inklusive aller Voice- und Session-Specs. Verify: Exit-Code 0, Reporter list zeigt keine failed tests. (15/15 grün)
- [x] 5.3 Smoke-Check Unit-Tests `cd app && npm test` (darf durch reine Test-Änderungen nicht gebrochen sein). Verify: vitest exit 0. (121/121 grün)
- [x] 5.4 `openspec validate --change "update-e2e-specs-hands-free"` ausführen und sicherstellen, dass der Change valide ist. Verify: validate exit 0, keine Fehler. (CLI-Syntax: `openspec validate "update-e2e-specs-hands-free"`)
