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

Die App SHALL alle angezeigten Metriken sofort aktualisieren, wenn ein Schlag in der Übersicht geändert oder gelöscht wird.

#### Scenario: Statistik aktualisiert sich nach Korrektur

- **WHEN** der Nutzer einen Schlag korrigiert, wodurch die Anzahl der Treffer innerhalb der Schwelle steigt
- **THEN** zeigt die Übersicht die neuen Prozentwerte und Ø-Abweichungen ohne Neuladen an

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
