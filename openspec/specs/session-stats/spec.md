# Session Stats Specification

## Purpose

Zeigt am Ende einer Übungseinheit die Treffergüte des Tages: Anteil der Schläge innerhalb der Fehlschlag-Schwelle und durchschnittliche absolute Abweichung – jeweils über alle Schläge und aufgeschlüsselt pro Schläger.

## Requirements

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

### Requirement: Treffergüte-Metriken

Die Statistik SHALL für alle Schläge der Session und getrennt pro verwendeten Schläger anzeigen: (a) Anteil der Schläge innerhalb der session-eigenen Fehlschlag-Schwelle in Prozent, (b) durchschnittliche absolute Abweichung. Ein Schlag liegt innerhalb der Schwelle je nach gespeichertem Modus der Session: `absolut` – absolute Abweichung ≤ Schwellenwert; `prozentual` – absolute Abweichung ≤ Ziel-Distanz × Schwellenwert / 100. Der Vergleich SHALL exakt und ohne Rundung erfolgen (Einheitenumrechnung des Schwellenwerts eingeschlossen); die Anzeige der Ø-Abweichung bleibt gerundet wie bisher. Pro Schläger wird dabei der Schlägername angezeigt; fehlt dieser, SHALL ein verständlicher Platzhalter (z. B. "Unbekannter Schläger") erscheinen statt "undefined". Vergleich und Anzeige erfolgen in der aktiven Anzeige-Einheit.

#### Scenario: Metriken gesamt und pro Schläger

- **WHEN** eine Session mit 10 Schlägen (Schläger SW: 6, Schläger GW: 4) beendet wird, davon 5 innerhalb der Schwelle
- **THEN** zeigt die Statistik gesamt 50 % innerhalb der Schwelle plus die Ø-Abweichung, sowie die entsprechenden beiden Werte separat für SW und für GW

#### Scenario: Prozentuale Schwelle

- **WHEN** eine Session mit prozentualer Schwelle von 10 % einen Schlag mit Ziel 80 und Ist 74 enthält (Abweichung 6)
- **THEN** zählt der Schlag als innerhalb der Schwelle, da 6 ≤ 80 × 10 / 100 = 8

#### Scenario: Absolute Schwelle im Vergleich

- **WHEN** eine Session mit absoluter Schwelle von 5 yd denselben Schlag (Ziel 80, Ist 74, Abweichung 6) enthält
- **THEN** zählt der Schlag als außerhalb der Schwelle, da 6 > 5

#### Scenario: Exakter Vergleich ohne Rundung

- **WHEN** die absolute Schwelle in einer anderen Einheit gespeichert ist als die Anzeige-Einheit und die umgerechnete Schwelle nicht ganzzahlig ist
- **THEN** entscheidet der exakte (ungerundete) Vergleich über innerhalb/außerhalb

#### Scenario: Schlägername statt undefined

- **WHEN** die Statistik eine Zeile pro Schläger rendert
- **THEN** enthält jede Zeile den gespeicherten Schlägernamen (bzw. bei Altdaten den Namen aus der Session, bzw. als letzten Fallback "Unbekannter Schläger") – niemals den Text "undefined"

### Requirement: Zugriff auf vergangene Sessions

Die Session-Zusammenfassung SHALL nicht nur nach dem Beenden der laufenden Session, sondern auch für jede beliebige vergangene Session aus der Sessions-Übersicht (Capability `session-history`) aufrufbar sein.

#### Scenario: Rückblick aus der Historie

- **WHEN** der Nutzer in der Sessions-Übersicht eine vergangene Session auswählt
- **THEN** wird die Statistik-Ansicht dieser Session mit allen ihren Schlägen angezeigt

### Requirement: Leere Session

Bei einer Session ohne Schläge SHALL die Statistik einen verständlichen Hinweis statt der Metriken anzeigen.

#### Scenario: Session ohne Schläge beendet

- **WHEN** eine Session ohne einen einzigen gespeicherten Schlag beendet wird
- **THEN** erscheint ein Hinweis wie "Keine Schläge aufgezeichnet" statt Prozentwerten

### Requirement: Offline-Verfügbarkeit

Die Statistik MUST vollständig lokal aus den gespeicherten Daten berechnet werden, ohne Netzwerkzugriff.

#### Scenario: Statistik im Flugmodus

- **WHEN** eine Session im Flugmodus beendet wird
- **THEN** wird die vollständige Statistik korrekt angezeigt

### Requirement: Zurück und Einstellungen aus der Zusammenfassung

Die Session-Zusammenfassung SHALL im Kopf einen 44×44-px-Zurück-Chevron (`←`, zugänglicher Name „Zurück“) links und einen zentrierten, einzeiligen Titel tragen; die Kopfzeile SHALL 57 px (±1 px) hoch sein. Der Chevron SHALL zum Ursprung zurückführen: wurde die Zusammenfassung aus der Sessions-Liste geöffnet, in die Sessions-Liste; nach dem Beenden einer Session oder bei einem Deep-Link ins Setup. Der Weg MUST keinen zusätzlichen History-Eintrag anlegen; bei einem Deep-Link ohne internen Vorgänger SHALL das aktuelle Ziel durch das Setup ersetzt werden. Der Fuß SHALL genau eine primäre Aktion („Neue Session“) und die sekundären Aktionen „CSV exportieren“ und „Einstellungen“ enthalten; ein „Alle Sessions“-Button MUST NOT mehr angeboten werden. „Einstellungen“ SHALL die Einstellungen öffnen, deren Zurück-Chevron wieder in die Zusammenfassung führt.

#### Scenario: Zurück in die Sessions-Liste

- **WHEN** der Nutzer in der Sessions-Liste eine Session öffnet und in der Zusammenfassung den Zurück-Chevron tippt
- **THEN** ist wieder die Sessions-Liste sichtbar, die History-Länge ist unverändert, und die Session-URL `#/statistik/<id>` ist verlassen

#### Scenario: Zurück nach dem Session-Ende

- **WHEN** der Nutzer eine Session beendet und in der Zusammenfassung den Zurück-Chevron tippt
- **THEN** ist wieder das Setup sichtbar

#### Scenario: Deep-Link-Zurück ersetzt auf Setup

- **WHEN** der Test `#/statistik/<id>` direkt öffnet und den Zurück-Chevron tippt
- **THEN** ist das Setup sichtbar und die History-Länge unverändert (Replace statt Push)

#### Scenario: Einstellungen und zurück

- **WHEN** der Nutzer in der Zusammenfassung „Einstellungen“ tippt und im Index den Zurück-Chevron tippt
- **THEN** ist wieder dieselbe Zusammenfassung sichtbar

#### Scenario: Kein „Alle Sessions“ mehr im Fuß

- **WHEN** die Zusammenfassung gerendert wird
- **THEN** enthält der Fuß „Neue Session“, „CSV exportieren“ und „Einstellungen“, aber keinen „Alle Sessions“-Button

#### Scenario: Kopf-Geometrie bei 390 px

- **WHEN** der Test die Zusammenfassung bei 390×844 öffnet
- **THEN** ist die Kopfzeile 57 px (±1 px) hoch, der Chevron 44×44 px ohne Umbruch und der Titel-Mittelpunkt innerhalb 1 px um die Viewport-Mitte

#### Scenario: Fokus nach Navigation

- **WHEN** der Nutzer aus der Sessions-Liste eine Session öffnet
- **THEN** ist die sichtbare `h1` das fokussierte Element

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

### Requirement: Trefferquote-Karte in der Zusammenfassung

Die zweite Kennzahl-Karte der Session-Zusammenfassung SHALL `Trefferquote` heißen und den Anteil der Schläge innerhalb der session-eigenen Schwelle als Prozentwert zeigen. Unmittelbar unter dem Wert SHALL die Karte die Schwelle in der aktiven Anzeige-Einheit nennen: im absoluten Modus `innerhalb <Wert> <Einheit>` (z. B. `innerhalb 5,5 yd`, Umrechnung über `formatDistance`, höchstens eine Nachkommastelle mit deutschem Dezimalkomma), im Prozent-Modus `innerhalb <Wert> % der Ziel-Distanz` ohne Distanz-Einheit. Stimmen gespeicherte Schwelle und Anzeige-Einheit überein, MUST kein zweiter Wert erscheinen. Fehlt der Session eine gespeicherte Schwelle (Altdaten), SHALL der Wert `–` lauten und die Zeile `ohne Schwelle`; eine 0-%-Quote MUST NOT erscheinen.

Beim ersten Anzeigen der Zusammenfassung SHALL genau ein Satz die Zahl in einfacher Sprache erklären („Sie zählt die Schläge, die innerhalb der Schwelle am Ziel liegen.“). Nach dem ersten Anzeigen MUST der Satz visuell nicht mehr erscheinen; die Karte SHALL dann nur noch Label, Wert und Schwelle zeigen. Der Satz MUST als zugängliche Beschreibung der Karte erhalten bleiben: Die Karte trägt `role="group"`, wird über das Label benannt und über `aria-describedby` mit dem Satz verbunden, der nach dem ersten Mal in einem `sr-only`-Element steht. Ohne gespeicherte Schwelle MUST weder der Satz erscheinen noch der Merker gesetzt werden. Der Merker SHALL ausschließlich lokal (`localStorage`) liegen, MUST NOT synchronisiert werden und MUST durch das Löschen der App-Daten zurücksetzbar sein.

#### Scenario: Karte heißt Trefferquote und nennt die Schwelle

- **WHEN** eine Session mit absoluter Schwelle 5 m bei Anzeige-Einheit Yards geöffnet wird
- **THEN** heißt die zweite Karte `Trefferquote`, zeigt den Prozentwert und darunter `innerhalb 5,5 yd`

#### Scenario: Gleiche Einheit ohne zweiten Wert

- **WHEN** eine Session mit absoluter Schwelle 5 yd bei Anzeige-Einheit Yards geöffnet wird
- **THEN** lautet die Schwellenzeile `innerhalb 5 yd` und enthält keine weitere Zahl

#### Scenario: Prozentuale Schwelle nennt keine Distanz

- **WHEN** eine Session mit prozentualer Schwelle 10 % geöffnet wird
- **THEN** lautet die Schwellenzeile `innerhalb 10 % der Ziel-Distanz` und enthält keine Distanz-Einheit

#### Scenario: Erster Besuch erklärt die Zahl

- **WHEN** die Zusammenfassung zum ersten Mal geöffnet wird und der lokale Merker noch nicht gesetzt ist
- **THEN** erscheint unter der Schwellenzeile sichtbar genau der Satz „Sie zählt die Schläge, die innerhalb der Schwelle am Ziel liegen.“

#### Scenario: Nach dem ersten Mal nur Label, Wert und Schwelle

- **WHEN** die Zusammenfassung nach dem ersten Anzeigen erneut geöffnet oder neu geladen wird
- **THEN** ist der Satz visuell nicht mehr sichtbar, die Karte zeigt nur Label, Wert und Schwelle, und der Satz steht als `sr-only`-Ziel von `aria-describedby` weiterhin im DOM

#### Scenario: Screenreader erreichen die Erklärung weiterhin

- **WHEN** ein Screenreader die Trefferquote-Karte als Gruppe ansteuert
- **THEN** wird sie über `Trefferquote` benannt und über `aria-describedby` mit dem Erklärsatz beschrieben, auch wenn dieser visuell ausgeblendet ist

#### Scenario: Gelöschte App-Daten setzen den Hinweis zurück

- **WHEN** der lokale Merker gelöscht wird und die Zusammenfassung erneut geöffnet wird
- **THEN** erscheint der Erklärsatz wieder sichtbar

#### Scenario: Altdaten ohne Schwelle erfinden keine Quote

- **WHEN** eine Session ohne gespeicherte Schwelle geöffnet wird
- **THEN** zeigt die Karte `Trefferquote`, den Wert `–` und die Zeile `ohne Schwelle`, aber keinen Erklärsatz und keine 0-%-Quote

#### Scenario: Karte bleibt im schmalen Layout lesbar

- **WHEN** die Zusammenfassung bei 320 × 568 oder bei 390 px mit 200 % Wurzel-Schrift geöffnet wird
- **THEN** bleibt `document.documentElement.scrollWidth` gleich `clientWidth`, und Label, Wert, Schwelle und Erklärsatz brechen innerhalb der Karte um, statt die Seite zu verbreitern

### Requirement: Session-Identität in der Zusammenfassung

Die Session-Zusammenfassung SHALL direkt unter dem Seitentitel und über der Trefferquote eine Metazeile mit Schläger, Datum und Dauer anzeigen. Die Metazeile SHALL die Form `Schläger · Datum · Dauer` haben, z. B. `7er Eisen · Sa, 28. Nov · 12 min`. Der geteilte Kopf (`app/src/ui/viewHeader.js`) MUST dafür unverändert bleiben: Der Titel bleibt `Session-Zusammenfassung`, einzeilig und ohne zweite Zeile.

Der Schläger SHALL aus dem in der Session gespeicherten `clubName` stammen. Fehlt er oder ist er leer, SHALL `Unbekannter Schläger` erscheinen. Das Datum SHALL aus `startedAt` in der lokalen Zeitzone über `Intl.DateTimeFormat('de-DE')` gebildet werden, mit kurzem Wochentag, Tag und kurzem Monat ohne nachgestellte Punkte (`Sa, 28. Nov`); eine neue Laufzeit-Abhängigkeit MUST NOT eingeführt werden. Die Dauer SHALL aus `startedAt` und `endedAt` als auf ganze Minuten gerundete Differenz erscheinen (`12 min`); liegt die Differenz unter einer Minute, SHALL `unter 1 min` erscheinen. Fehlt `endedAt` oder ist es ungültig oder liegt es vor `startedAt`, MUST das Dauer-Segment vollständig entfallen und insbesondere MUST NOT `0 min` erscheinen. Ist `startedAt` fehlend oder ungültig, MUST das Datum entfallen; die Zeile zeigt dann nur die tatsächlich vorhandenen Segmente. Altdaten MUST NOT durch geschätzte Werte ergänzt werden.

Die Metazeile SHALL umbrechen, statt abgeschnitten zu werden; eine Ellipse MUST NOT verwendet werden. Bei 320 px Breite und bei 200 % Textgröße MUST die Seite ohne horizontalen Überlauf bleiben (`document.scrollWidth === document.clientWidth`) und der Kopf seine bestehende einzeilige Geometrie behalten (keine zweite Zeile, unabhängig von der größeren Schrift). Die Überschrift SHALL über `aria-describedby` mit der Metazeile verbunden sein, sodass sie die Ansicht beschreibt; die Metazeile SHALL als Gruppe eine voll ausgeschriebene Beschreibung tragen (z. B. `7er Eisen, Samstag, 28. November, 12 Minuten`), ohne den sichtbaren abgekürzten Text zusätzlich anzusagen.

#### Scenario: Abgeschlossene Session nennt Schläger, Datum und Dauer

- **WHEN** eine Session mit Schläger `7er Eisen`, Start am Samstag, 28. November, und einer Dauer von 12 Minuten geöffnet wird
- **THEN** steht direkt unter dem Titel `7er Eisen · Sa, 28. Nov · 12 min`, und darunter folgen die Einheitenzeile, die Toleranzzeile und die Trefferquote

#### Scenario: Datum folgt der lokalen Zeitzone

- **WHEN** `startedAt` ein Zeitstempel ist, der in der lokalen Zeitzone auf Samstag, den 28. November fällt
- **THEN** nennt die Metazeile `Sa, 28. Nov`, unabhängig von der UTC-Darstellung des gespeicherten Werts

#### Scenario: Dauer wird auf Minuten gerundet

- **WHEN** zwischen `startedAt` und `endedAt` 12 Minuten und 20 Sekunden liegen
- **THEN** nennt die Metazeile `12 min`; bei 40 Sekunden nennt sie `unter 1 min`

#### Scenario: Offene Session erfindet keine Dauer

- **WHEN** eine Session ohne `endedAt` über `#/statistik/<id>` geöffnet wird
- **THEN** enthält die Metazeile Schläger und Datum, aber kein Dauer-Segment und nirgends `0 min`

#### Scenario: Ungültige Altdaten bleiben ehrlich

- **WHEN** eine Session ohne gültiges `startedAt` geöffnet wird
- **THEN** enthält die Metazeile kein Datum und keine Dauer, sondern nur den Schläger bzw. `Unbekannter Schläger`

#### Scenario: Fehlender Schlägername

- **WHEN** eine Session ohne gespeicherten `clubName` geöffnet wird
- **THEN** beginnt die Metazeile mit `Unbekannter Schläger` und enthält nicht `undefined`

#### Scenario: Lange Schlägernamen brechen um

- **WHEN** eine Session mit einem sehr langen Schlägernamen bei 320 px oder bei 390 px mit 200 % Wurzel-Schrift geöffnet wird
- **THEN** bleibt `document.documentElement.scrollWidth` gleich `clientWidth`, die Metazeile bricht um, und der Kopf bleibt einzeilig ohne zweite Zeile (bei 320 px weiterhin 57 px hoch)

#### Scenario: Screenreader bekommen Kontext ohne Doppelung

- **WHEN** ein Screenreader die Überschrift der Zusammenfassung fokussiert
- **THEN** wird sie über `aria-describedby` mit der Metazeile beschrieben, deren Gruppe die voll ausgeschriebene Form `7er Eisen, Samstag, 28. November, 12 Minuten` trägt, und der sichtbare abgekürzte Text wird nicht zusätzlich angesagt
