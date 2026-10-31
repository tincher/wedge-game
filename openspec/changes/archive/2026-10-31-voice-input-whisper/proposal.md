# Proposal

## Why

Die Hauptinteraktion mit der App soll Sprache sein: Der Nutzer sagt die geschlagene Distanz an, statt sie einzutippen. Auf dem iPhone erfüllt nur On-Device-Erkennung die Anforderungen: komplett offline nutzbar, Audio verlässt niemals das Gerät, keine Kosten, keine Abhängigkeit von Apple-/Google-Servern.

## What Changes

- **On-Device-ASR** im Browser auf Basis von Whisper (multilingual, tiny als Default) via transformers.js; Inferenz lokal (WebGPU wenn verfügbar, sonst WASM)
- **Push-to-Talk-Aufnahme** im Ergebnis-Schritt des Spielflows (Mikrofon-Button, maximale Aufnahmedauer mit Auto-Stop)
- **Deutsches Zahlen-Parsing**: Extraktion der gesprochenen Distanz aus dem Transkript (Zahlenwörter und Ziffern), Plausibilitätscheck gegen die aktive Range
- **Bestätigungspflicht**: Der erkannte Wert fließt in den bestehenden Bestätigungsflow aus `practice-session` ein (Anzeige + TTS-Rückfrage, Speichern nur nach Bestätigung); Korrektur per erneuter Spracheingabe oder manueller Eingabe
- **Modell-Management**: Einmaliger Download der Modell-Dateien (~40–80 MB) mit Fortschrittsanzeige, danach gecacht und offline verfügbar
- **Fallback**: Die manuelle Eingabe bleibt jederzeit gleichwertig erreichbar

## Capabilities

### New Capabilities

- `voice-shot-entry`: Sprachbasierte Erfassung der Ist-Distanz – offline, privat, mit Bestätigungspflicht und manuellem Fallback

### Modified Capabilities

Keine – die Spracheingabe nutzt den in `practice-session` definierten Bestätigungsflow, ändert ihn aber nicht.

## Impact

- `app/`: neue Dependency `@huggingface/transformers`, ASR-/Aufnahme-/Parsing-Module, UI-Erweiterung im Ergebnis-Schritt, Service-Worker-Runtime-Caching für Modell-Dateien
- Keine Server-Änderungen
- Baut auf `app-core-game` auf (Bestätigungsflow, State Machine, Einstellungen)
