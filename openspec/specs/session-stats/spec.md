# Session Stats Specification

## Purpose

Zeigt am Ende einer Übungseinheit die Treffergüte des Tages: Anteil der Schläge innerhalb der Fehlschlag-Schwelle und durchschnittliche absolute Abweichung – jeweils über alle Schläge und aufgeschlüsselt pro Schläger.

## Requirements

### Requirement: Statistik nach Session-Ende

Nach dem Beenden einer Session SHALL die App automatisch die Zusammenfassung dieser Session anzeigen.

#### Scenario: Zusammenfassung erscheint

- **WHEN** der Nutzer eine laufende Session beendet
- **THEN** wird ohne weiteren Nutzerschritt die Statistik-Ansicht der Session gezeigt

### Requirement: Treffergüte-Metriken

Die Statistik SHALL für alle Schläge der Session und getrennt pro verwendetem Schläger anzeigen: (a) Anteil der Schläge mit absoluter Abweichung ≤ Fehlschlag-Schwelle in Prozent, (b) durchschnittliche absolute Abweichung. Vergleich und Anzeige erfolgen in der aktiven Anzeige-Einheit.

#### Scenario: Metriken gesamt und pro Schläger

- **WHEN** eine Session mit 10 Schlägen (Schläger SW: 6, Schläger GW: 4) beendet wird, davon 5 innerhalb der Schwelle
- **THEN** zeigt die Statistik gesamt 50 % innerhalb der Schwelle plus die Ø-Abweichung, sowie die entsprechenden beiden Werte separat für SW und für GW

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
