# Delta: practice-session

## MODIFIED Requirements

### Requirement: Ergebniserfassung mit Bestätigung

Die App SHALL die Eingabe der tatsächlichen Distanz über eine numerische Eingabe ermöglichen. Zusätzlich SHALL die App während der gesamten Session kontinuierlich auf gesprochene Distanzen hören. Nach Erkennung eines Werts oder nach einer manuellen Eingabe wartet die App 3 Sekunden auf eine Korrektur; bei Stille wird der Schlag mit Ziel-Distanz, Ist-Distanz, Einheit, Modus und Zeitpunkt automatisch gespeichert.

#### Scenario: Eingabe bestätigen speichert den Schlag

- **WHEN** die App das Ziel 80 ansagt, der Nutzer "dreiundsiebzig" sagt und 3 Sekunden still bleibt
- **THEN** wird der Schlag mit Ziel-Distanz 80 und Ist-Distanz 73 gespeichert

#### Scenario: Eingabe korrigieren verwirft den Entwurf

- **WHEN** die App den Wert 73 angesagt hat und der Nutzer während der Korrektur-Phase auf "Korrigieren" tippt
- **THEN** wird der aktuelle Entwurf verworfen und eine neue Eingabe ist möglich

#### Scenario: Manuelle Eingabe speichert Schlag

- **WHEN** der Nutzer im Ergebnis-Schritt 73 über das Numpad eingibt und 3 Sekunden keine weitere Eingabe erfolgt
- **THEN** wird der Schlag mit Ist-Distanz 73 gespeichert
