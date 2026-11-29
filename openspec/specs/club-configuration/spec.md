# Club Configuration Specification

## Purpose

Ermöglicht dem Nutzer, seine Schläger samt individueller Distanz-Ranges und zentrale Spieleinstellungen (Anzeige-Einheit, Fehlschlag-Schwelle) dauerhaft lokal auf dem Gerät zu verwalten.

## Requirements

### Requirement: Schläger anlegen

Die App SHALL das Anlegen eines Schlägers mit Name und Distanz-Range (Mindest- und Maximaldistanz in der aktiven Anzeige-Einheit) ermöglichen. Die Range MUSS validiert werden: beide Werte größer als 0 und Mindestdistanz kleiner als Maximaldistanz. Der Name MUST nicht leer sein. Das Anlegen SHALL über eine `+ Hinzufügen`-Aktion auf der Schläger-Seite erfolgen; das Formular ist nicht dauerhaft offen, sondern erscheint erst nach `+ Hinzufügen` mit dem Titel „Schläger hinzufügen“ und der Aktion „Hinzufügen“.

#### Scenario: Erfolgreiches Anlegen

- **WHEN** der Nutzer einen Schläger mit Name "SW", Mindestdistanz 60 und Maximaldistanz 110 anlegt
- **THEN** erscheint der Schläger in der Schlägerliste und steht im Spielflow zur Auswahl

#### Scenario: Ungültige Range wird abgewiesen

- **WHEN** der Nutzer eine Range eingibt, bei der die Mindestdistanz größer oder gleich der Maximaldistanz ist
- **THEN** zeigt die App eine Fehlermeldung und speichert den Schläger nicht

#### Scenario: Anlegen hinter Hinzufügen

- **WHEN** der Nutzer die Schläger-Seite öffnet
- **THEN** ist das Formular nicht dauerhaft offen; erst `+ Hinzufügen` öffnet es mit der Aktion „Hinzufügen“

#### Scenario: Leerer Name wird abgewiesen

- **WHEN** der Nutzer einen Schläger ohne Namen (oder nur Leerzeichen) anlegt
- **THEN** zeigt die App eine Fehlermeldung und speichert den Schläger nicht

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

### Requirement: Anzeige-Einheit umschalten

Die App SHALL eine umschaltbare Anzeige-Einheit (Yards oder Meter, Default Yards) bereitstellen. Gespeicherte Werte MUST in ihrer Eingabeeinheit unverändert bleiben; die Umrechnung (1 Yard = 0,9144 m) erfolgt nur zur Anzeige, gerundet auf ganze Zahlen.

#### Scenario: Wechsel von Yards auf Meter

- **WHEN** die Anzeige-Einheit von Yards auf Meter umgeschaltet wird
- **THEN** zeigt die App alle Distanzangaben umgerechnet in Metern an, ohne die gespeicherten Werte zu verändern

### Requirement: Fehlschlag-Schwelle konfigurieren

Die App SHALL die Fehlschlag-Schwelle als Default für neue Sessions konfigurierbar machen – bestehend aus Modus und Wert. Modus `absolut`: eine Distanz in der aktiven Anzeige-Einheit (Default 5 in der Anzeige-Einheit, bei Default Yards also 5 yd), ganzzahlig. Modus `prozentual`: ein Anteil der Ziel-Distanz in Prozent, Dezimalwerte erlaubt (z. B. 7.5 %). Die absolute Schwelle wird in der Anzeige-Einheit eingegeben und gespeichert; `thresholdUnit` folgt der Anzeige-Einheit. Ein Wechsel der Anzeige-Einheit übernimmt den Wert unverändert und rechnet ihn nicht um. Die Schwelle dient der Statistik-Auswertung und später der Fehlschlag-Definition im Training. Jede Session erhält beim Start eine eigene, unveränderliche Kopie der Schwelle (Capability `practice-session`).

#### Scenario: Schwelle ändern

- **WHEN** der Nutzer den Default-Wert oder -Modus der Fehlschlag-Schwelle in den Einstellungen ändert
- **THEN** verwendet jede neu gestartete Session die neue Schwelle als Vorbelegung; bereits laufende oder beendete Sessions behalten ihre gespeicherte Schwelle

#### Scenario: Absolute Schwelle erscheint in der Anzeige-Einheit

- **WHEN** die Anzeige-Einheit Yards ist und der Nutzer die Einstellungen für Einheit und Schwelle öffnet
- **THEN** ist das Feld als `Toleranz (Yards)` beschriftet, zeigt den gespeicherten Wert 5 und nennt im Hinweis Yards als Anzeige-Einheit; ein zusätzliches umgerechnetes Äquivalent erscheint nicht

#### Scenario: Einheitwechsel lässt den Schwellenwert unverändert

- **WHEN** die absolute Schwelle 5 in Yards gespeichert ist und der Nutzer die Anzeige-Einheit auf Meter umschaltet
- **THEN** bleibt das Feld bei 5, `thresholdUnit` wechselt zu Meter und der gespeicherte Wert bleibt 5; es findet keine Umrechnung statt

#### Scenario: Alte Meterschwelle wandert ohne Umrechnung in die Anzeige-Einheit

- **WHEN** eine bestehende Installation die Anzeige-Einheit Yards und eine absolute Schwelle von 5 m speichert und die App startet
- **THEN** wird `thresholdUnit` auf Yards gesetzt, während der Wert 5 unverändert bleibt; die Anzeige zeigt `Toleranz (Yards)` mit 5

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

### Requirement: Schlägerliste sortiert und lesbar

Die App SHALL die Schlägerliste aufsteigend nach minDistance (in die aktive Anzeige-Einheit umgerechnet) sortieren, bei Gleichstand nach Maxdistanz und Name. Distanzangaben SHALL tabellarische Ziffern (`tabular-nums`) nutzen. Lange Namen SHALL mit Ellipse gekürzt werden, sodass kein horizontaler Scroll entsteht.

#### Scenario: Aufsteigende Reihenfolge

- **WHEN** der Nutzer Schläger mit unterschiedlichen Mindestdistanzen anlegt
- **THEN** erscheint die Liste aufsteigend nach Mindestdistanz, nicht in zufälliger UUID-Reihenfolge

#### Scenario: Lange Namen werden gekürzt

- **WHEN** ein Schläger einen sehr langen Namen hat
- **THEN** wird der Name mit Ellipse gekürzt und die Seite scrollt nicht horizontal

### Requirement: Leerer Bag-Zustand

Die App SHALL einen Leerzustand mit Erklärung und CTA anzeigen, wenn keine Schläger vorhanden sind, statt einer leeren Liste neben einem offenen Formular.

#### Scenario: Leere Schlägerliste

- **WHEN** der Nutzer die Schläger-Seite ohne angelegte Schläger öffnet
- **THEN** erscheint eine Erklärung (z. B. „Noch keine Schläger“) und eine CTA zum Anlegen

### Requirement: Trefferflächen und zugängliche Namen der Schlägerzeilen

Die App SHALL für Schlägerzeilen Trefferflächen von mindestens 44×44 px mit mindestens 12 px Abstand bereitstellen. Der zugängliche Name jedes Zeilen-Buttons (Bearbeiten und Löschen) SHALL den Schlägernamen enthalten.

#### Scenario: Trefferflächen groß genug

- **WHEN** die Schlägerzeilen bei 390 px Breite gerendert werden
- **THEN** sind die Zeilen-Buttons mindestens 44×44 px groß und mindestens 12 px voneinander entfernt

#### Scenario: Zugängliche Namen enthalten den Schläger

- **WHEN** ein Screenreader die Zeilen-Buttons liest
- **THEN** enthält jeder zugängliche Name den Schlägernamen (z. B. „SW bearbeiten“, „SW löschen“)
