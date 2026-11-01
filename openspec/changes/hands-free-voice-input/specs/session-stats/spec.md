# Spec Delta

## MODIFIED Requirements

### Requirement: Statistik nach Session-Ende

Nach dem Beenden einer Session SHALL die App automatisch die Zusammenfassung dieser Session anzeigen. Die Übersicht SHALL dem Nutzer ermöglichen, jeden einzelnen Schlag nachträglich zu korrigieren oder zu löschen.

#### Scenario: Zusammenfassung erscheint

- **WHEN** der Nutzer eine laufende Session beendet
- **THEN** wird ohne weiteren Nutzerschritt die Statistik-Ansicht der Session gezeigt

#### Scenario: Schlag in der Übersicht korrigieren

- **WHEN** der Nutzer in der Session-Übersicht einen Schlag bearbeitet und die Ist-Distanz von 73 auf 75 ändert
- **THEN** wird der Schlag mit dem neuen Wert gespeichert und die Statistik aktualisiert

#### Scenario: Schlag in der Übersicht löschen

- **WHEN** der Nutzer in der Session-Übersicht einen Schlag löscht
- **THEN** wird der Schlag aus der Session entfernt und die Statistik aktualisiert

## ADDED Requirements

### Requirement: Konsistente Statistik nach Bearbeitung

Die App SHALL alle angezeigten Metriken sofort aktualisieren, wenn ein Schlag in der Übersicht geändert oder gelöscht wird.

#### Scenario: Statistik aktualisiert sich nach Korrektur

- **WHEN** der Nutzer einen Schlag korrigiert, wodurch die Anzahl der Treffer innerhalb der Schwelle steigt
- **THEN** zeigt die Übersicht die neuen Prozentwerte und Ø-Abweichungen ohne Neuladen an
