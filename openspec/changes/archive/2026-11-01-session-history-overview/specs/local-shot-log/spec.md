# Spec Delta

## MODIFIED Requirements

### Requirement: Vollständigkeit der Schlagdaten

Die App SHALL jeden Schlag vollständig speichern mit: Schlag-ID, Session-ID, Schläger-ID, Schlägername, Ziel-Distanz, Ist-Distanz, Einheit der Distanzen, Modus (Carry/Total), Zeitpunkt und Sync-Status.

#### Scenario: Gespeicherter Schlag ist vollständig

- **WHEN** ein bestätigter Schlag gespeichert wird
- **THEN** enthält der Datensatz alle genannten Felder mit korrekten Werten, einschließlich des Schlägernamens (z. B. "SW")

#### Scenario: Schlägername in der Statistik

- **WHEN** eine Session mit Schläger SW beendet und die Zusammenfassung angezeigt wird
- **THEN** zeigt die Statistik pro Schläger "SW" an, niemals "undefined"

#### Scenario: Alte Schläge ohne Schlägernamen

- **WHEN** ein Schlag vor Einführung des Schlägernamens gespeichert wurde und dessen Session angezeigt wird
- **THEN** wird der Schlägername aus der zugehörigen Session ergänzt, sodass kein "undefined" angezeigt wird
