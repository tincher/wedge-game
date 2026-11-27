# Proposal

## Why

Die Fehlschlag-Schwelle ist heute eine feste absolute Distanz (Default 5 m), global für alle Sessions. Für das Training soll die Toleranz pro Session wählbar sein – als absolute Distanz oder als Prozentsatz der Ziel-Distanz (z. B. Ziel 80, Ist 74: bei 10 % innerhalb, bei 5 yd außerhalb).

## What Changes

- **Zwei Schwellen-Modi**: `absolut` (Distanz ≤ Schwellenwert, in der Session-Einheit) und `prozentual` (Abweichung ≤ Ziel-Distanz × Wert / 100)
- **Einstellungen**: Default-Modus + Default-Wert konfigurierbar; absolut ganzzahlig in der aktiven Anzeige-Einheit (Default 5 m), prozentual mit Dezimalwerten (z. B. 7.5 %)
- **Session-Setup**: Modus und Wert werden aus den Einstellungen vorbefüllt und können **nur dort** pro Session überschrieben werden (absoluter Wert in die Session-Einheit umgerechnet); nach dem Start unveränderlich
- **Session-Datenmodell**: jede Session speichert ihren Schwellen-Modus, Wert und Einheit dauerhaft bei sich
- **Statistik**: der Innerhalb-Check wird modusabhängig und exakt (ohne Rundung); die Anzeige (Treffer-%, Ø-Abweichung) bleibt wie bisher
- Keine nachträgliche Anpassung der Schwelle in der Session-Zusammenfassung (bewusste Entscheidung)

## Capabilities

### New Capabilities

- `e2e-tests`: Playwright-E2E-Abdeckung des Changes (siehe `specs/e2e-tests/spec.md`)

### Modified Capabilities

- `club-configuration`: die Fehlschlag-Schwelle wird von einer festen absoluten Distanz zu einem konfigurierbaren Default aus Modus (absolut/prozentual) + Wert
- `practice-session`: das Session-Setup erlaubt die einmalige Override der Schwelle (Modus + Wert) und speichert sie dauerhaft mit der Session
- `session-stats`: die Treffergüte-Metriken verwenden die session-eigene Schwelle und einen modusabhängigen, exakten Innerhalb-Check

## Impact

- **`app/`:** `settingsRepo`/`configView` (Modus + Wert), `setupView` (Override-UI), `sessionsRepo`/`sessionMachine` (Session-Felder `toleranceMode`, `tolerance`, `toleranceUnit`), `logic/stats.js` (modusabhängiger Check), Tests
- **Folge-Changes (Abhängigkeiten):** `server-sync`-Revision übernimmt die Toleranz-Felder in den Session-Payload; `app-csv-export` und `server-csv-export` exportieren sie als self-describing Spalten
- **Annahme:** es gibt keine Alt-Sessions ohne Toleranz-Felder (kein Fallback nötig)
