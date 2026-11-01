# Spec Delta

## MODIFIED Requirements

### Requirement: Treffergüte-Metriken

Die Statistik SHALL für alle Schläge der Session und getrennt pro verwendetem Schläger anzeigen: (a) Anteil der Schläge mit absoluter Abweichung ≤ Fehlschlag-Schwelle in Prozent, (b) durchschnittliche absolute Abweichung. Pro Schläger wird dabei der Schlägername angezeigt; fehlt dieser, SHALL ein verständlicher Platzhalter (z. B. "Unbekannter Schläger") erscheinen statt "undefined". Vergleich und Anzeige erfolgen in der aktiven Anzeige-Einheit.

#### Scenario: Metriken gesamt und pro Schläger

- **WHEN** eine Session mit 10 Schlägen (Schläger SW: 6, Schläger GW: 4) beendet wird, davon 5 innerhalb der Schwelle
- **THEN** zeigt die Statistik gesamt 50 % innerhalb der Schwelle plus die Ø-Abweichung, sowie die entsprechenden beiden Werte separat für SW und für GW

#### Scenario: Schlägername statt undefined

- **WHEN** die Statistik eine Zeile pro Schläger rendert
- **THEN** enthält jede Zeile den gespeicherten Schlägernamen (bzw. bei Altdaten den Namen aus der Session, bzw. als letzten Fallback "Unbekannter Schläger") – niemals den Text "undefined"

## ADDED Requirements

### Requirement: Zugriff auf vergangene Sessions

Die Session-Zusammenfassung SHALL nicht nur nach dem Beenden der laufenden Session, sondern auch für jede beliebige vergangene Session aus der Sessions-Übersicht (Capability `session-history`) aufrufbar sein.

#### Scenario: Rückblick aus der Historie

- **WHEN** der Nutzer in der Sessions-Übersicht eine vergangene Session auswählt
- **THEN** wird die Statistik-Ansicht dieser Session mit allen ihren Schlägen angezeigt
