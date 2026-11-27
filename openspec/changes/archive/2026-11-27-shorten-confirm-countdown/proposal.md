# Proposal: shorten-confirm-countdown

## Why

Die Korrektur-Phase nach einer erkannten oder manuell eingegebenen Distanz dauert aktuell 5 Sekunden. Das bremst den flüssigen, hands-free Spielflow: Nach jedem Schlag wartet der Nutzer unnötig lang auf die Auto-Bestätigung und die Ansage des nächsten Ziels. Ursprünglich (Change `hands-free-voice-input`) waren 3 Sekunden vorgesehen; dieser Wert soll nun verbindlich werden.

## What Changes

- Die Korrektur-/Bestätigungsphase nach Wert-Erkennung oder manueller Eingabe wird von **5 Sekunden auf 3 Sekunden** verkürzt.
- `CONFIRM_DELAY_MS` in `app/src/ui/app.js` wird von `5000` auf `3000` gesetzt.
- Unit-Tests, die die 5-Sekunden-Dauer hart codieren (`app/src/ui/app.test.js`), werden auf 3 Sekunden angepasst.
- Die betroffenen Requirements/Scenarios in den Specs `voice-shot-entry` und `practice-session` werden von „5 Sekunden" auf „3 Sekunden" geändert.

Keine Änderung am Countdown-Mechanismus selbst (Start erst nach TTS-Ansage, Reset bei neuer Eingabe, 250-ms-Renderintervall, manueller Bestätigungs-/Korrigieren-Button bleiben wie gehabt).

## Capabilities

### New Capabilities

_(keine)_

### Modified Capabilities

- `voice-shot-entry`: Requirement „Bestätigungspflicht" sowie die Scenarios in „Sprachaufnahme per Push-to-Talk", „Audio-Feedback für erkannte Werte" und „Audio-Feedback für Auto-Bestätigung" ändern die Korrektur-Phase von 5 auf 3 Sekunden.
- `practice-session`: Requirement „Ergebniserfassung mit Bestätigung" (Text und Scenarios) ändert die Korrektur-Wartezeit von 5 auf 3 Sekunden.

## Impact

- **Code:** `app/src/ui/app.js` (`CONFIRM_DELAY_MS`), `app/src/ui/app.test.js` (Timer-Assertions, Testbeschreibungen). `sessionView.test.js` und `sessionMachine` sind nicht betroffen (die 4500-ms-Annahme im View-Test ist unabhängig vom Konstantenwert, das Timeout liegt in `app.js`).
- **Specs:** `openspec/specs/voice-shot-entry/spec.md`, `openspec/specs/practice-session/spec.md` (via Sync beim Archivieren dieses Changes).
- **Andere Changes:** Das laufende Change `update-e2e-specs-hands-free` referenziert `CONFIRM_DELAY_MS = 5000` und darauf abgestimmte Playwright-Timeouts (15 000 ms) in seinen Planungsartefakten. Die dort geplanten Warte-Timeouts bleiben mit 3 s Countdown funktionierend (Puffer wird nur größer); die Textreferenzen auf 5 s/5000 werden dort beim Anwenden bzw. bei einer kleinen Artefakt-Aktualisierung nachgezogen.
- **Keine Breaking Changes** für Datenformat, API oder Persistenz – reine Verhaltens-/UX-Anpassung.
