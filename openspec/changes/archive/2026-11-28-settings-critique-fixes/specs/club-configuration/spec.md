# Club Configuration Specification

## MODIFIED Requirements

### Requirement: Schläger bearbeiten und löschen

Die App SHALL das Bearbeiten von Name und Range eines Schlägers sowie das Löschen eines Schlägers ermöglichen. Bereits aufgezeichnete Sessions und Schläge eines gelöschten Schlägers MUST erhalten bleiben.

Bearbeiten SHALL ein sichtbarer Modus sein: ein Tippen auf die Zeile öffnet ein Panel mit dem Titel „Schläger bearbeiten – <Name>“, hervorgehobener Zeile, Scroll zur Zeile, Fokus im Namensfeld und den Aktionen „Abbrechen“ und „Änderungen speichern“. Die Aktionen SHALL je mindestens 44 px hoch und einzeilig sein (gestapelt, primäre Aktion unten und volle Breite), damit die Beschriftung bei 390 px nicht umbricht. Löschen SHALL eine ruhige Zeilenaktion sein (kein roter Pillen-Button); die In-App-Bestätigung nennt den Schläger und bietet Löschen/Abbrechen. Löschbestätigung und Bearbeitungsformular SHALL sich gegenseitig ausschließen (Öffnen der einen Aktion schließt die andere). Die Bestätigung SHALL mit Escape schließen, ohne zu löschen, und den Fokus auf den Löschen-Button der betroffenen Zeile zurückgeben. Nach dem Löschen SHALL eine Rückgängig-Snackbar (etwa 5 s, nur im Speicher) den Schläger mit seiner ursprünglichen ID wiederherstellen, sodass Historie und Session-Bezüge erhalten bleiben; nach dem Speichern eines Schlägers SHALL der Fokus auf der gespeicherten Zeile liegen.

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

#### Scenario: Bearbeitungsmodus ist sichtbar

- **WHEN** der Nutzer eine Schlägerzeile antippt
- **THEN** erscheint ein Panel mit Titel „Schläger bearbeiten – <Name>“, hervorgehobener Zeile, Fokus im Namensfeld und den Aktionen „Abbrechen“ und „Änderungen speichern“

#### Scenario: Bearbeiten-Aktionen bleiben einzeilig

- **WHEN** die Bearbeitung bei 390 px geöffnet ist
- **THEN** sind „Abbrechen“ und „Änderungen speichern“ je mindestens 44 px hoch, ohne umbrechende Beschriftung

#### Scenario: Löschen und Bearbeiten schließen sich aus

- **WHEN** eine Bearbeitung offen ist und der Nutzer für einen anderen Schläger Löschen antippt
- **THEN** schließt das Bearbeitungsformular, und nur die Bestätigung für den angetippten Schläger ist sichtbar

#### Scenario: Escape bricht das Löschen ab

- **WHEN** die Löschbestätigung offen ist und der Nutzer Escape drückt
- **THEN** ist die Bestätigung geschlossen, nichts wurde gelöscht, und der Fokus liegt auf dem Löschen-Button der Zeile

#### Scenario: Gespeicherter Schläger erhält den Fokus

- **WHEN** der Nutzer einen Schläger anlegt oder bearbeitet und speichert
- **THEN** liegt der Fokus auf dem Zeilen-Button des gespeicherten Schlägers

#### Scenario: Rückgängig nach Löschen

- **WHEN** der Nutzer einen Schläger löscht und innerhalb des Undo-Fensters Rückgängig tippt
- **THEN** ist der Schläger mit ursprünglicher ID wieder in der Liste; aufgezeichnete Schläge bleiben erhalten
