# Proposal

## Why

Der Kern des Produkts: Auf dem Golfplatz sollen Schläge vollständig offline aufgezeichnet werden – Schläger und Distanz-Range wählen, Ziel-Distanz per Sprachansage erhalten, das tatsächliche Ergebnis eingeben, speichern, nächste Ansage. Ohne diesen Kern gibt es nichts zu synchronisieren (server-sync) und keine Daten fürs Training (training-pipeline).

## What Changes

- **Schläger-Verwaltung**: Schläger mit Name und Distanz-Range (min/max) anlegen, bearbeiten, löschen; lokal persistiert
- **Einstellungen**: Anzeige-Einheit umschaltbar Yards/Meter (Default Yards), Fehlschlag-Schwelle konfigurierbar (fest, Default 5 m), Sprache der Ansagen Deutsch
- **Spielflow**: Schläger wählen → Range und Modus (Carry/Total, Default Carry) bestätigen → App sagt Ziel-Distanz an (uniform random in Range, TTS + visuell) → Ist-Distanz manuell eingeben → Bestätigungsschritt → Speicherung → nächste Ziel-Ansage; Undo des letzten Schlags; Session beenden
- **Offline-Speicherung**: Alle Sessions und Schläge in IndexedDB mit stabiler Client-ID und Sync-Status `pending` (Quelle für den späteren Upload)
- **Session-Zusammenfassung**: Nach Session-Ende Treffergüte anzeigen – Anteil innerhalb der Fehlschlag-Schwelle und durchschnittliche absolute Abweichung, jeweils gesamt und pro Schläger

## Capabilities

### New Capabilities

- `club-configuration`: Verwaltung der Schläger samt Distanz-Ranges sowie der zentralen Spieleinstellungen (Einheit, Fehlschlag-Schwelle), lokal persistiert
- `practice-session`: Ablauf einer Übungseinheit – Setup, Ziel-Ansage per TTS, Ergebniserfassung mit Bestätigung und Undo, Session beenden
- `local-shot-log`: Offline-first, verlustfreie lokale Speicherung von Sessions und Schlägen inklusive Sync-Status als verlässliche Quelle für den späteren Upload
- `session-stats`: Treffergüte-Auswertung einer beendeten Session (Anteil innerhalb Schwelle, durchschnittliche Abweichung), gesamt und pro Schläger

### Modified Capabilities

Keine (Greenfield).

## Impact

- `app/`: komplette UI- und State-Logik, IndexedDB-Zugriffsschicht, TTS-Integration; vitest für Logik-Module
- Keine Server-Änderungen
- Baut auf `setup-project` auf; Spracheingabe (Whisper) kommt in `voice-input-whisper` obendrauf und nutzt den hier definierten Bestätigungsflow
