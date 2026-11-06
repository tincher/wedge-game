# Spec Delta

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

### Requirement: Fortlaufender Spielflow

Nach dem Speichern eines Schlags SHALL die App unmittelbar die nächste Ziel-Distanz ansagen und die Spracherkennung fortsetzen, ohne dass Schläger, Range oder Modus erneut gewählt oder ein Button gedrückt werden muss.

#### Scenario: Nächster Schlag in derselben Session

- **WHEN** ein Schlag durch Auto-Bestätigung gespeichert wurde
- **THEN** sagt die App eine neue Ziel-Distanz an und das Mikrofon bleibt aktiv

## ADDED Requirements

### Requirement: Automatischer Wechsel in den Eingabe-Modus

Nach der Ansage einer Ziel-Distanz SHALL die App automatisch in den Ergebnis-Erfassungs-Modus wechseln und die Spracherkennung aktivieren. Der "Eingeben"-Button bleibt als manuelle Alternative sichtbar.

#### Scenario: Ziel-Ansage aktiviert Eingabe-Modus

- **WHEN** die App eine neue Ziel-Distanz angesagt hat
- **THEN** ist die Spracherkennung aktiv und der Nutzer kann sofort eine Distanz sprechen

#### Scenario: Manuelle Eingabe über "Eingeben"-Button

- **WHEN** der Nutzer nach einer Ziel-Ansage den "Eingeben"-Button tippt
- **THEN** zeigt die App das Numpad an und die Spracherkennung läuft parallel

### Requirement: Session jederzeit über Button beenden

Die App SHALL in jedem Zustand der laufenden Session einen "Beenden"-Button anbieten, über den der Nutzer die Session abschließen kann. Beim Beenden wird die laufende Aufnahme gestoppt.

#### Scenario: Beenden während Spracherkennung

- **WHEN** der Nutzer während der Korrektur-Phase "Beenden" tippt
- **THEN** wird der aktuelle Entwurf verworfen, die Aufnahme gestoppt und die Session beendet
