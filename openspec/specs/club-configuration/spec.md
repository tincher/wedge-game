# Club Configuration Specification

## Purpose

Ermöglicht dem Nutzer, seine Schläger samt individueller Distanz-Ranges und zentrale Spieleinstellungen (Anzeige-Einheit, Fehlschlag-Schwelle) dauerhaft lokal auf dem Gerät zu verwalten.

## Requirements

### Requirement: Schläger anlegen

Die App SHALL das Anlegen eines Schlägers mit Name und Distanz-Range (Mindest- und Maximaldistanz in der aktiven Anzeige-Einheit) ermöglichen. Die Range MUSS validiert werden: beide Werte größer als 0 und Mindestdistanz kleiner als Maximaldistanz.

#### Scenario: Erfolgreiches Anlegen

- **WHEN** der Nutzer einen Schläger mit Name "SW", Mindestdistanz 60 und Maximaldistanz 110 anlegt
- **THEN** erscheint der Schläger in der Schlägerliste und steht im Spielflow zur Auswahl

#### Scenario: Ungültige Range wird abgewiesen

- **WHEN** der Nutzer eine Range eingibt, bei der die Mindestdistanz größer oder gleich der Maximaldistanz ist
- **THEN** zeigt die App eine Fehlermeldung und speichert den Schläger nicht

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

### Requirement: Anzeige-Einheit umschalten

Die App SHALL eine umschaltbare Anzeige-Einheit (Yards oder Meter, Default Yards) bereitstellen. Gespeicherte Werte MUST in ihrer Eingabeeinheit unverändert bleiben; die Umrechnung (1 Yard = 0,9144 m) erfolgt nur zur Anzeige, gerundet auf ganze Zahlen.

#### Scenario: Wechsel von Yards auf Meter

- **WHEN** die Anzeige-Einheit von Yards auf Meter umgeschaltet wird
- **THEN** zeigt die App alle Distanzangaben umgerechnet in Metern an, ohne die gespeicherten Werte zu verändern

### Requirement: Fehlschlag-Schwelle konfigurieren

Die App SHALL die Fehlschlag-Schwelle als Default für neue Sessions konfigurierbar machen – bestehend aus Modus und Wert. Modus `absolut`: eine Distanz in der aktiven Anzeige-Einheit (Default 5 m), ganzzahlig. Modus `prozentual`: ein Anteil der Ziel-Distanz in Prozent, Dezimalwerte erlaubt (z. B. 7.5 %). Die Schwelle dient der Statistik-Auswertung und später der Fehlschlag-Definition im Training. Jede Session erhält beim Start eine eigene, unveränderliche Kopie der Schwelle (Capability `practice-session`).

#### Scenario: Schwelle ändern

- **WHEN** der Nutzer den Default-Wert oder -Modus der Fehlschlag-Schwelle in den Einstellungen ändert
- **THEN** verwendet jede neu gestartete Session die neue Schwelle als Vorbelegung; bereits laufende oder beendete Sessions behalten ihre gespeicherte Schwelle

#### Scenario: Prozentuale Schwelle konfigurieren

- **WHEN** der Nutzer den Modus auf prozentual setzt und 7.5 als Wert eingibt
- **THEN** ist der Default für neue Sessions eine Toleranz von 7.5 % der Ziel-Distanz

#### Scenario: Absolute Schwelle bleibt ganzzahlig

- **WHEN** der Nutzer im absoluten Modus einen nicht-ganzzahligen Wert eingibt
- **THEN** zeigt die App eine Fehlermeldung und speichert den Wert nicht

### Requirement: Lokale Persistenz der Konfiguration

Schläger und Einstellungen MUST lokal und dauerhaft auf dem Gerät gespeichert werden, ohne Netzwerkverbindung.

#### Scenario: Konfiguration überlebt App-Neustart

- **WHEN** die App nach dem Anlegen von Schlägern und dem Ändern von Einstellungen vollständig geschlossen und offline wieder geöffnet wird
- **THEN** sind alle Schläger und Einstellungen unverändert verfügbar
