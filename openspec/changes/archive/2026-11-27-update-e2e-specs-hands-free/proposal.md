# Proposal

## Why

Der Change `hands-free-voice-input` (archiviert unter `openspec/changes/archive/2026-11-06-hands-free-voice-input/`) hat den Sprach-Input von Push-to-Talk auf kontinuierliches, hands-free Listening umgestellt: Auto-Listen nach der Ziel-Ansage, `confirming-countdown`-State mit 3-Sekunden-Auto-Bestätigung, manuelle Eingabe überschreibt Sprache, "Beenden" in allen States. Die Playwright-E2E-Suite in `app/e2e/` wurde dabei nicht angepasst: 8 von 14 Tests schlagen fehl, weil sie noch das alte UI erwarten (`#voice-input`-Button, Klick auf "Eingeben" nach Session-Start, `confirming`- statt `confirming-countdown`-State). Der neue Flow ist derzeit nur per Unit-Tests abgedeckt – die E2E-Suite als Regression-Schutz für den hands-free Flow auf dem iPhone fehlt.

## What Changes

- **Nur Testcode wird geändert** – kein Produktivcode (`app/src/`) wird angefasst.
- Die betroffenen Specs (`voice-input.spec.js`, `voice-session.spec.js`, `session-flow.spec.js`, `session-input.spec.js`) werden auf den neuen Hands-Free-Flow umgestellt: Session-Start landet direkt im Eingabe-Modus (`awaiting-result`, Numpad sichtbar, Zuhören aktiv), erkannter Sprachwert erscheint im `confirming-countdown`-State (`.confirm-value`, Label "Erkannte Distanz", `.countdown`), Auto-Bestätigung nach 3 s oder manuelles "Bestätigen", "Beenden" in jedem State.
- Die Voice-Mock-Hilfsfunktion (`installVoiceMocks`) wird in eine gemeinsame Datei (z. B. `app/e2e/helpers/voiceMocks.js`) ausgelagert und für den Streaming-Betrieb erweitert: `MediaRecorder`-Mock mit `start(timeslice)`/`requestData()`, wachsende Audio-Chunks, `speechSynthesis`/`SpeechSynthesisUtterance`-Mock, damit TTS-Ansagen im Test sofort enden und der Countdown deterministisch läuft. `window.__e2eTranscribe` soll eine Transkript-Warteschlange unterstützen, damit mehrere Spracherkennungen pro Session simuliert werden können.
- Neue/aktualisierte E2E-Szenarien: Auto-Listen nach Session-Start, Sprache wird ohne Button-Druck erkannt und nach Countdown auto-bestätigt, Korrektur per Sprache während des Countdowns, manuelle Eingabe überschreibt Sprachwert, "Beenden" während des Countdowns, Voice deaktiviert (kein Zuhören, Numpad funktioniert).
- Akzeptanz: `cd app && npm run test:e2e` läuft vollständig grün (14/14 bzw. entsprechend mehr Tests).

## Capabilities

### New Capabilities

- `e2e-tests`: Die Playwright-E2E-Suite als eigenes Test-Artefakt: Sie SHALL den hands-free Session-Flow (Auto-Listen, `confirming-countdown`, Auto-Bestätigung, manuelle Übersteuerung, Beenden in allen States) reproduzierbar und ohne echtes Mikrofon/TTS-Modell testen, mit definierter Mocking-Strategie für MediaRecorder/ASR/speechSynthesis.

### Modified Capabilities

- (keine – das Produktverhalten ändert sich nicht; `voice-shot-entry` und `practice-session` bleiben wie archiviert)

## Impact

- `app/e2e/voice-input.spec.js`, `app/e2e/voice-session.spec.js`, `app/e2e/session-flow.spec.js`, `app/e2e/session-input.spec.js`: Umstellung auf den neuen Flow.
- Neu: `app/e2e/helpers/` (o. ä.) mit der gemeinsamen Voice-Mock-Hilfe, von allen Voice-Specs importiert.
- `app/playwright.config.js`: ggf. nur kleine Anpassungen (z. B. Timeout für Countdown-Tests); `webServer` auf `vite preview` bleibt.
- Kein Produktivcode, keine Server-Änderung, keine neuen Dependencies.
