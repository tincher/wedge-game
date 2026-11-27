# Spec Delta

## MODIFIED Requirements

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
