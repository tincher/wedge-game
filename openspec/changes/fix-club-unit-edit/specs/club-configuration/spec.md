# Club Configuration Specification

## MODIFIED Requirements

### Requirement: Schläger bearbeiten und löschen

Die App SHALL das Bearbeiten von Name und Range eines Schlägers sowie das Löschen eines Schlägers ermöglichen. Bereits aufgezeichnete Sessions und Schläge eines gelöschten Schlägers MUST erhalten bleiben.

**Bearbeiten erhält die gespeicherte Einheit.** Beim Speichern eines bearbeiteten Schlägers SHALL die Distanz in der Einheit gespeichert werden, in der sie eingegeben wurde; die gespeicherten Werte eines unveränderten Schlägers MUST unverändert bleiben.

#### Scenario: Range nachträglich anpassen

- **WHEN** der Nutzer die Maximaldistanz eines vorhandenen Schlägers ändert und speichert
- **THEN** verwendet der nächste Session-Start die neue Range

#### Scenario: Schläger mit Historie löschen

- **WHEN** der Nutzer einen Schläger löscht, zu dem bereits Schläge aufgezeichnet wurden
- **THEN** verschwindet der Schläger aus der Auswahl, die aufgezeichneten Schläge bleiben unverändert gespeichert

#### Scenario: Unveränderten Schläger in Meter-Anzeige speichern

- **WHEN** die Anzeige-Einheit Meter ist und der Nutzer einen Schläger (100–135 yd) öffnet und ohne Änderung speichert
- **THEN** bleiben minDistance/maxDistance/unit unverändert (100/135/yd) und die Anzeige bleibt bei 91–123 m

#### Scenario: Neuen Schläger in Meter-Anzeige anlegen

- **WHEN** die Anzeige-Einheit Meter ist und der Nutzer einen neuen Schläger 60–110 eingibt
- **THEN** wird er mit unit m und 60/110 gespeichert

#### Scenario: Geänderten Wert zurückrechnen

- **WHEN** der Nutzer einen Schläger in der Nicht-Standard-Einheit bearbeitet und dabei einen Wert ändert
- **THEN** wird der neue Wert in die gespeicherte Einheit zurückgerechnet, gerundet wie displayValue
