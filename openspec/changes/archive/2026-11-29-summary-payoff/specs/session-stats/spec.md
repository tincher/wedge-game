# Session Stats Specification

## MODIFIED Requirements

### Requirement: Konsistente Statistik nach Bearbeitung

Die App SHALL alle angezeigten Metriken sofort aktualisieren, wenn ein Schlag in der Übersicht geändert, gelöscht oder wiederhergestellt wird. Nach dem Löschen SHALL die Zusammenfassung den neuen Stand ohne Neuladen zeigen und eine `role="status"`-Meldung mit `aria-live="polite"` den gelöschten Schlag nennen („„Schlag 4“ gelöscht.“) und „Rückgängig“ anbieten; nach „Rückgängig“ MUST der vorherige Stand inklusive aller Kennzahlen wiederhergestellt sein.

#### Scenario: Statistik aktualisiert sich nach Korrektur

- **WHEN** der Nutzer einen Schlag korrigiert, wodurch die Anzahl der Treffer innerhalb der Schwelle steigt
- **THEN** zeigt die Übersicht die neuen Prozentwerte und Ø-Abweichungen ohne Neuladen an

#### Scenario: Löschen aktualisiert und meldet den Schlag

- **WHEN** der Nutzer einen Schlag löscht
- **THEN** sinkt die Schlagzahl sofort um eins, die Kennzahlen werden neu berechnet, und eine Live-Region meldet „„Schlag 4“ gelöscht.“ mit der Aktion „Rückgängig“

#### Scenario: Rückgängig stellt Kennzahlen wieder her

- **WHEN** der Nutzer nach dem Löschen „Rückgängig“ tippt
- **THEN** enthält die Session wieder denselben Schlag, und alle Kennzahlen entsprechen exakt dem Stand vor dem Löschen

## ADDED Requirements

### Requirement: Ehrliche Einheiten in der Zusammenfassung

Die Zusammenfassung SHALL jede Distanz in der aktiven Anzeige-Einheit (`settings.unit`) anzeigen. In der Schlagliste MUST Ziel- und Ist-Distanz aus der gespeicherten Einheit des Schlags (`shot.unit`) in die Anzeige-Einheit umgerechnet werden (über `displayValue(shot.x, shot.unit, unit)`); eine gespeicherte Magnitude MUST NOT mit einer fremden Einheit beschriftet werden. Die absolute Toleranz SHALL ihren gespeicherten Wert mit höchstens einer Nachkommastelle und der gespeicherten Einheit nennen und, wenn diese von der Anzeige-Einheit abweicht, zusätzlich das umgerechnete Äquivalent: „Toleranz: ±5 m · 5,5 yd“. Stimmen gespeicherte und aktive Einheit überein, SHALL nur ein Wert erscheinen („Toleranz: ±5 yd“). Im Prozent-Modus SHALL die Zeile „Toleranz: 10 % der Ziel-Distanz“ lauten und keine Distanz-Einheit tragen. Zahlen SHALL mit deutschem Dezimalkomma und höchstens einer Nachkommastelle formatiert werden, ohne nachgestelltes „,0“. Die aktive Anzeige-Einheit SHALL genau einmal, unmittelbar unter dem Kopf, als Meta-Zeile „Entfernungen in Yards“ bzw. „Entfernungen in Metern“ genannt werden. Fehlt der Session eine gespeicherte Schwelle (Altdaten), SHALL die Toleranzzeile „Toleranz: nicht gespeichert“ lauten und keine Zahl nennen.

#### Scenario: In Metern gespeicherte Session in Yards

- **WHEN** eine Session mit Ziel 60 m, Ist 70 m und absoluter Schwelle 5 m bei Anzeige-Einheit Yards geöffnet wird
- **THEN** zeigt die Zeile „66 yd“ und „77 yd“, die Toleranzzeile „Toleranz: ±5 m · 5,5 yd“ und die Meta-Zeile „Entfernungen in Yards“; die Werte „60 yd“ und „70 yd“ erscheinen nirgends

#### Scenario: In Yards gespeicherte Session in Metern

- **WHEN** eine Session mit Ziel 100 yd, Ist 95 yd und absoluter Schwelle 5 yd bei Anzeige-Einheit Meter geöffnet wird
- **THEN** zeigt die Zeile „91 m“ und „87 m“ und die Toleranzzeile „Toleranz: ±5 yd · 4,6 m“

#### Scenario: Gleiche Einheit ohne Doppelung

- **WHEN** eine in Yards gespeicherte Session mit absoluter Schwelle 5 yd bei Anzeige-Einheit Yards geöffnet wird
- **THEN** lautet die Toleranzzeile „Toleranz: ±5 yd“ und enthält kein zweites Äquivalent

#### Scenario: Prozentuale Schwelle nennt keine Distanz

- **WHEN** eine Session mit prozentualer Schwelle 10 % geöffnet wird
- **THEN** lautet die Toleranzzeile „Toleranz: 10 % der Ziel-Distanz“

#### Scenario: Altdaten ohne Schwelle erfinden keine Toleranz

- **WHEN** eine Session ohne gespeicherte Schwelle geöffnet wird
- **THEN** lautet die Toleranzzeile „Toleranz: nicht gespeichert“ und nennt keine Zahl

#### Scenario: Einheit bleibt an der Zahl

- **WHEN** die Schlagliste bei 320 px gerendert wird
- **THEN** enthält jede Ziel-/Ist-Zelle Zahl und Einheit in einer Zeile, ohne Umbruch zwischen Zahl und Einheit

### Requirement: Schlag-Verdikt pro Zeile

Die Schlagliste SHALL pro Schlag ein Ergebnis anzeigen und dafür die Spalte `#` NICHT mehr rendern; die Spalten SHALL `Ziel`, `Ist`, `Ergebnis` und `Aktion` heißen. Das Ergebnis SHALL aus einer Marke (`✓` für innerhalb, `×` für außerhalb), dem Betrag der Abweichung und der Richtung („zu weit“ bei Ist > Ziel, „zu kurz“ bei Ist < Ziel) bestehen, z. B. „✓ 2 yd zu kurz“ oder „× 8 yd zu weit“; die Richtungsangabe trägt das Vorzeichen, die Zahl bleibt ohne „+“/„−“. Die Entscheidung innerhalb/außerhalb MUST exakt und ungerundet nach der session-eigenen Schwelle erfolgen (`isWithinTolerance`); die gerundete Anzeige MUST NOT über das Urteil entscheiden. Die Abweichung SHALL als ganze Zahl der Anzeige-Einheit aus der Differenz der angezeigten Ziel- und Ist-Werte gebildet werden; liegt die exakte Abweichung unter 1 Anzeige-Einheit, SHALL sie mit einer Nachkommastelle erscheinen, damit ein Fehlschlag nicht als „0“ erscheint. Bei Abweichung 0 SHALL „✓ 0 yd“ ohne Richtung erscheinen. Fehlt der Session eine gespeicherte Schwelle (Altdaten), SHALL die Ergebnis-Zelle „–“ mit dem Screenreader-Text „Keine Schwelle gespeichert“ zeigen, statt ein Urteil zu erfinden. Die Marke MUST das Urteil auch als Text tragen („Innerhalb der Schwelle“ bzw. „Außerhalb der Schwelle“ für Screenreader); Farbe MUST NOT alleiniger Träger sein: Treffer in Sight-Green-Schrift, Fehlschlag in Flag Shadow, ohne zusätzliche Fläche.

#### Scenario: Treffer mit Richtung

- **WHEN** ein Schlag Ziel 75 yd, Ist 73 yd bei absoluter Schwelle 5 yd gerendert wird
- **THEN** zeigt die Ergebnis-Zelle „✓ 2 yd zu kurz“ in Sight-Green-Schrift und der zugängliche Text nennt „Innerhalb der Schwelle“

#### Scenario: Fehlschlag mit Richtung

- **WHEN** ein Schlag Ziel 75 yd, Ist 83 yd bei absoluter Schwelle 5 yd gerendert wird
- **THEN** zeigt die Ergebnis-Zelle „× 8 yd zu weit“ in Flag-Shadow-Schrift und der zugängliche Text nennt „Außerhalb der Schwelle“

#### Scenario: Urteil folgt dem exakten Wert, nicht der Rundung

- **WHEN** die absolute Schwelle 5 m beträgt (5,47 yd) und ein Schlag eine exakte Abweichung von 5,4 yd bzw. 5,6 yd hat
- **THEN** gilt der erste Schlag als innerhalb und der zweite als außerhalb, obwohl die gerundete Schwelle „5 yd“ lautet

#### Scenario: Knapper Fehlschlag erscheint nicht als Null

- **WHEN** ein Schlag bei Anzeige-Einheit Yards eine exakte Abweichung von 0,4 yd hat und außerhalb der Schwelle liegt
- **THEN** zeigt die Ergebnis-Zelle „× 0,4 yd zu kurz“ statt „0 yd“

#### Scenario: Punktgenauer Schlag

- **WHEN** Ziel- und Ist-Distanz eines Schlags identisch sind
- **THEN** zeigt die Ergebnis-Zelle „✓ 0 yd“ ohne Richtungsangabe

#### Scenario: Altdaten ohne Schwelle tragen kein Urteil

- **WHEN** eine Session ohne gespeicherte Schwelle geöffnet wird
- **THEN** zeigt die Ergebnis-Zelle „–“ und der zugängliche Text nennt „Keine Schwelle gespeichert“

### Requirement: Schlagliste folgt dem Design-System und bleibt lesbar

Die Schlagliste SHALL dieselbe Metrik wie die Statistik-Tabelle verwenden: 0,9375 rem Schrift, Zellenpolster 10 px × 8 px, eine Haarlinie pro Zeile, gedämpfte Kopfzeilen in 500 (Flag Shadow) und `tabular-nums` für Zahlen. Jede Aktion SHALL mindestens 44 × 44 px groß sein und mindestens 12 px Abstand zur nächsten Aktion haben. Zahl und Einheit MUST in einem nicht umbrechenden Element stehen. Bei 320 px Breite und bei 200 % Textgröße MUST die Seite ohne horizontalen Überlauf bleiben (`document.scrollWidth === document.clientWidth`) und die Tabellenschrift MUST mit der Wurzel-Schriftgröße wachsen, statt durch Browser-Zoom verkleinert zu werden. Reichen die vier Spalten nicht (320 px bei normaler Schrift oder 200 % Text bei 390 px), SHALL die Zeile zweizeilig werden: „Ziel → Ist“ in der ersten Zeile, „Ergebnis“ und „Aktion“ in der zweiten.

#### Scenario: Metrik der Statistik-Tabelle

- **WHEN** die Schlagliste bei 390 px gerendert wird
- **THEN** entsprechen Schriftgröße, Zellenpolster, Zeilenlinie und Kopffarbe denen der by-Club-Tabelle

#### Scenario: Kein Überlauf bei 320 px

- **WHEN** die Zusammenfassung bei 320 × 568 geöffnet wird
- **THEN** ist `document.documentElement.scrollWidth` gleich `clientWidth`, und keine Zelle bricht zwischen Zahl und Einheit um

#### Scenario: Kein Schrumpfen bei 200 % Text

- **WHEN** die Wurzel-Schriftgröße auf 32 px gesetzt und die Zusammenfassung bei 390 px geöffnet wird
- **THEN** ist kein horizontaler Überlauf vorhanden, und die berechnete Schriftgröße der Tabellenzellen beträgt mindestens 24 px

#### Scenario: Zweizeilige Zeile im engen Layout

- **WHEN** die Zusammenfassung bei 320 px gerendert wird
- **THEN** stehen Ziel und Ist in der ersten Zeile sowie Ergebnis und Aktion in der zweiten Zeile jeder Schlagzeile

### Requirement: Bearbeitungszustand mit validiertem Feld

Die Schlagliste SHALL das Bearbeiten als eigenen Zustand öffnen: eine Editor-Unterzeile unter der Datenzeile mit einem Eingabefeld im `input-field`-Token (Night-Turf-Fläche, 1 px Rahmen, 10 px Radius, 1 rem Schrift, mindestens 44 px hoch), einem sichtbaren Einheiten-Suffix der Anzeige-Einheit (`yd` bzw. `m`) und den Aktionen „Speichern“ (primär), „Abbrechen“ und „Löschen“, jede mindestens 44 px hoch und mindestens 12 px voneinander entfernt. Die Höhe der Datenzeile und der übrigen Zeilen MUST sich beim Öffnen des Editors nicht ändern. „Speichern“ SHALL einen Wert, der leer, 0, negativ oder nicht numerisch ist, NICHT schreiben: der Editor bleibt offen, zeigt „Bitte eine Distanz größer als 0 eingeben.“ als `role="alert"`, setzt `aria-invalid="true"` am Feld und behält den Fokus im Feld. Ein gültiger Wert SHALL aus der Anzeige-Einheit in die gespeicherte Einheit des Schlags umgerechnet und ungerundet gespeichert werden (z. B. 77 yd in einer in Metern gespeicherten Session → 70,41 m ± 0,05), die Kennzahlen aktualisieren und den Fokus auf die Aktion der Zeile setzen. „Abbrechen“ SHALL ohne Schreibvorgang zum Anzeigezustand zurückkehren und den Fokus auf die Zeilenaktion setzen.

#### Scenario: Editor nutzt das Feld-Token und bleibt in der Zeile

- **WHEN** der Nutzer bei 390 px „Bearbeiten“ für einen Schlag antippt
- **THEN** ist das Feld mindestens 44 px hoch, hat eine Night-Turf-Fläche (nicht Weiß), mindestens 1 rem Schrift, zeigt das Einheiten-Suffix „yd“, und die Höhe der Datenzeile sowie der Nachbarzeilen bleibt unverändert

#### Scenario: Leerer Wert wird sichtbar abgelehnt

- **WHEN** der Nutzer das Feld leert und „Speichern“ antippt
- **THEN** erscheint „Bitte eine Distanz größer als 0 eingeben.“ als Alarm, das Feld trägt `aria-invalid="true"`, der Fokus bleibt im Feld und es wird nichts gespeichert

#### Scenario: Null wird sichtbar abgelehnt

- **WHEN** der Nutzer „0“ eingibt und „Speichern“ antippt
- **THEN** bleibt der Editor offen, zeigt dieselbe Fehlermeldung und schreibt nichts

#### Scenario: Gültiger Wert wird in die gespeicherte Einheit gerechnet

- **WHEN** eine in Metern gespeicherte Session in Yards angezeigt wird und der Nutzer im Editor 77 eingibt und speichert
- **THEN** enthält der gespeicherte Schlag `actualDistance` ≈ 70,41 m (Toleranz ±0,05) und die Kennzahlen sind aktualisiert

#### Scenario: Abbrechen schreibt nicht

- **WHEN** der Nutzer im Editor einen anderen Wert eingibt und „Abbrechen“ antippt
- **THEN** zeigt die Zeile wieder den gespeicherten Wert, der Datensatz ist unverändert und der Fokus liegt auf der Zeilenaktion

### Requirement: Löschen nur im Bearbeitungszustand, mit Rückgängig

Die Ruhezeile eines Schlags MUST NOT eine Löschaktion enthalten und SHALL genau eine Aktion tragen: eine leise, mindestens 44 × 44 px große Aktion „Bearbeiten“ mit dem zugänglichen Namen „Schlag <n> bearbeiten“ (n = Position in der Session). Löschen SHALL ausschließlich im Bearbeitungszustand angeboten werden und ohne Modal auskommen. Nach dem Löschen SHALL die bestehende Rückgängig-Snackbar (`.undo-snackbar`, `role="status"`, `aria-live="polite"`) „„Schlag <n>“ gelöscht.“ und die mindestens 44 px hohe Aktion „Rückgängig“ für etwa 5 Sekunden zeigen. „Rückgängig“ SHALL den exakten Datensatz wiederherstellen (gleiche ID, gleiche Werte, gleicher `syncStatus`) und keine anderen Datensätze verändern; der Fokus SHALL nach dem Löschen auf „Rückgängig“ und nach dem Wiederherstellen auf der Aktion der wiederhergestellten Zeile liegen. Nach Ablauf des Fensters oder beim Verlassen der Ansicht MUST die Rückgängig-Möglichkeit verschwinden. `window.confirm` MUST NOT verwendet werden.

#### Scenario: Ruhezeile bietet nur Bearbeiten

- **WHEN** die Zusammenfassung mit 12 Schlägen gerendert wird
- **THEN** enthält jede Schlagzeile genau eine Aktion („Bearbeiten“, ≥44 × 44 px) und keine sichtbare Löschaktion

#### Scenario: Löschen aus dem Editor

- **WHEN** der Nutzer eine Zeile bearbeitet und im Editor „Löschen“ antippt
- **THEN** verschwindet die Zeile, die Kennzahlen werden neu berechnet, und die Snackbar meldet „„Schlag 4“ gelöscht.“ mit „Rückgängig“, ohne Dialog

#### Scenario: Rückgängig stellt den Datensatz exakt wieder her

- **WHEN** der Nutzer nach dem Löschen „Rückgängig“ antippt
- **THEN** ist der Schlag mit derselben ID, denselben Werten und demselben `syncStatus` wieder in der Session, die Kennzahlen entsprechen dem Stand davor, und der Fokus liegt auf seiner Zeilenaktion

#### Scenario: Wiederherstellen erzeugt keinen zweiten Sync

- **WHEN** ein bereits synchronisierter Schlag gelöscht und rückgängig gemacht wird
- **THEN** trägt der wiederhergestellte Schlag weiterhin `syncStatus: 'synced'` und wird nicht erneut als `pending` hochgeladen

#### Scenario: Rückgängig-Fenster endet

- **WHEN** der Nutzer die Ansicht verlässt oder das Fenster von etwa 5 Sekunden verstreicht
- **THEN** wird keine Rückgängig-Aktion mehr angeboten und der Schlag bleibt gelöscht
