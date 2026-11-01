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

Die Statistik SHALL für alle Schläge der Session und getrennt pro verwendeten Schläger anzeigen: (a) Anteil der Schläge mit absoluter Abweichung ≤ Fehlschlag-Schwelle in Prozent, (b) durchschnittliche absolute Abweichung. Pro Schläger wird dabei der Schlägername angezeigt; fehlt dieser, SHALL ein verständlicher Platzhalter (z. B. "Unbekannter Schläger") erscheinen statt "undefined". Vergleich und Anzeige erfolgen in der aktiven Anzeige-Einheit.

#### Scenario: Metriken gesamt und pro Schläger

- **WHEN** eine Session mit 10 Schlägen (Schläger SW: 6, Schläger GW: 4) beendet wird, davon 5 innerhalb der Schwelle
- **THEN** zeigt die Statistik gesamt 50 % innerhalb der Schwelle plus die Ø-Abweichung, sowie die entsprechenden beiden Werte separat für SW und für GW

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
