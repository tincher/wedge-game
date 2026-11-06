# Proposal

## Why

Heute muss der Nutzer im Spielflow für jede Eingabe zuerst den "Eingeben"-Button drücken und bei Sprache den Mikrofon-Button gedrückt halten (Push-to-Talk). Auf dem iPhone beim Golftraining ist das unpraktisch: Hände sind voller Schläger, Gras, Handschuh. Der Flow soll vollständig hands-free sein, sobald die Session läuft.

## What Changes

- **Spracheingabe wird kontinuierlich**: Statt Push-to-Talk hört die App während der Session dauerhaft zu und erkennt Distanzen aus dem laufenden Audiostream.
- **Automatische Bestätigung**: Nachdem die App einen Wert verstanden hat, wartet sie 3 Sekunden auf eine Korrektur. Bleibt es still, bestätigt sie den Schlag mit einem kurzen tiefen Ton und sagt das nächste Ziel an.
- **Manuelle Eingabe bleibt Fallback**: Numpad, ±-Buttons und der "Eingeben"-Button bleiben erhalten. Manuelle Eingaben überschreiben jederzeit einen erkannten Sprachwert.
- **Audio-Feedback**: Verstandene Werte werden vorgelesen; die Auto-Bestätigung erfolgt per kurzem tiefem Ton statt Sprachausgabe.
- **Session-Übersicht zum Nachbearbeiten**: Nach Session-Ende kann der Nutzer einzelne Schläge in der Übersicht korrigieren oder löschen.
- **BREAKING**: `voice-shot-entry` ändert von Push-to-Talk auf Continuous-Listening; die bisherige explizite Bestätigungspflicht per Knopfdruck entfällt für die Spracheingabe.

## Capabilities

### New Capabilities

- (keine neuen Capabilities)

### Modified Capabilities

- `voice-shot-entry`: Eingabe-Modus ändert von Push-to-Talk auf kontinuierliches, hands-free Listening inkl. automatischer Bestätigung durch Bestätigungston.
- `practice-session`: Flow wechselt in den Eingabe-Modus automatisch nach der Ziel-Ansage; Spracheingabe läuft während der gesamten Session im Hintergrund.
- `session-stats`: Übersicht nach Session-Ende ermöglicht das nachträgliche Bearbeiten und Löschen einzelner Schläge.

## Impact

- `app/src/voice/*`: Recorder muss streamen/chunken können; ASR muss Partial- und Final-Results liefern.
- `app/src/state/sessionMachine.js`: Neuer Zustand/Countdown für "Wert gehört, warte auf Korrektur oder Stille".
- `app/src/ui/app.js` und `app/src/ui/sessionView.js`: Steuerung des kontinuierlichen Mikrofons, Audio-Feedback, Countdown-Anzeige.
- `app/src/ui/statsView.js`: Editier-UI für Schläge in der Session-Übersicht.
- `app/src/repos/shotsRepo.js`: Update/Delete-Operationen für einzelne Schläge.
