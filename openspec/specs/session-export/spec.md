# session-export Specification

## Purpose
Exportiert Übungsdaten als CSV-Dateien – eine einzelne Session oder alle lokal gespeicherten Sessions – rohwerttreu, self-describing und vollständig offline, damit sie extern ausgewertet oder gesichert werden können.

## Requirements

### Requirement: Einzel-Export aus der Session-Zusammenfassung

Die Session-Zusammenfassung SHALL einen Button "CSV exportieren" anbieten, der genau die Schläge dieser Session als CSV-Datei herunterlädt.

#### Scenario: Eine Session exportieren

- **WHEN** der Nutzer in der Zusammenfassung einer Session mit 10 Schlägen "CSV exportieren" tippt
- **THEN** wird eine CSV-Datei mit genau diesen 10 Schlägen (plus Header) heruntergeladen

### Requirement: Alle-Export aus den Einstellungen

Die Einstellungen SHALL einen Button "Alle exportieren" anbieten, der alle lokal gespeicherten Sessions (unsynced und synced) als eine kombinierte CSV-Datei herunterlädt.

#### Scenario: Alle Sessions exportieren

- **WHEN** der Nutzer in den Einstellungen "Alle exportieren" tippt und 3 Sessions mit insgesamt 25 Schlägen lokal gespeichert sind
- **THEN** wird eine CSV-Datei mit 25 Schlagzeilen (plus Header) heruntergeladen, neueste Session zuerst

#### Scenario: Keine Sessions vorhanden

- **WHEN** der Nutzer "Alle exportieren" tippt und keine Session lokal gespeichert ist
- **THEN** zeigt die App einen verständlichen Hinweis und erzeugt keine Datei

### Requirement: Eine Zeile pro Schlag mit Session-Kontext

Der Export SHALL eine Zeile pro Schlag enthalten, mit wiederholten Session-Metadaten. Spalten: `session_started`, `session_ended`, `club`, `mode`, `range_min`, `range_max`, `tolerance_mode`, `session_tolerance`, `tolerance_unit`, `shot_nr`, `target`, `actual`, `deviation`, `unit`, `within_threshold`, `synced`. Einzel- und Alle-Export verwenden dasselbe Schema.

#### Scenario: Schema ist identisch

- **WHEN** eine einzelne Session und alle Sessions exportiert werden
- **THEN** haben beide Dateien dieselben Spalten in derselben Reihenfolge

#### Scenario: Session ohne Schläge

- **WHEN** eine Session ohne Schläge einzeln exportiert wird
- **THEN** enthält die Datei nur den Header (keine Datenzeilen)

### Requirement: Rohwerttreue ohne Rundung

Der Export SHALL Ziel- und Ist-Distanz exakt so ausgeben, wie sie gespeichert sind, in der Einheit des Schlags (`unit`-Spalte); Zeilen dürfen verschiedene Einheiten enthalten. `deviation` SHALL die exakte ganzzahlige Differenz |Ist − Ziel| in der Einheit des Schlags sein. Es findet keine Umrechnung in die Anzeige-Einheit und keine Rundung statt.

#### Scenario: Gespeicherte Yards bleiben Yards

- **WHEN** ein Schlag mit Ziel 80 und Ist 74 in Yards gespeichert ist und die Anzeige-Einheit Meter ist
- **THEN** enthält die Zeile target=80, actual=74, deviation=6, unit=yd

### Requirement: Self-describing Toleranz und Treffer-Entscheidung

Jede Zeile SHALL die Toleranz der zugehörigen Session enthalten: `tolerance_mode` (`absolute`/`percent`), `session_tolerance` (Wert) und `tolerance_unit` (Einheit, in beiden Modi gefüllt). `within_threshold` SHALL aus der session-eigenen Schwelle mit exaktem, ungerundetem Check berechnet werden (absolut: Abweichung ≤ Schwelle; prozentual: Abweichung ≤ Ziel × Wert / 100), unabhängig von den aktuellen Einstellungen.

#### Scenario: Treffer aus Session-Schwelle

- **WHEN** eine Session mit 10 % Toleranz einen Schlag Ziel 80/Ist 74 enthält und exportiert wird
- **THEN** enthält die Zeile tolerance_mode=percent, session_tolerance=10, within_threshold=yes

#### Scenario: Einstellungen ändern den Export nicht

- **WHEN** der Nutzer die globale Schwelle nach dem Session-Ende ändert und die Session danach exportiert
- **THEN** bleibt within_threshold durch die beim Start gespeicherte Session-Schwelle bestimmt

### Requirement: CSV-Format und Dateinamen

Die Datei SHALL UTF-8-kodiert sein, Komma als Trennzeichen und Punkt als Dezimalzeichen verwenden, Zeitstempel im ISO-8601-Format ausgeben und eine Header-Zeile enthalten. Felder mit Trennzeichen/Anführungszeichen SHALL korrekt gequotet werden. Dateinamen SHALL `wedge-session-<datum>.csv` (Einzel-Export) bzw. `wedge-all-sessions-<datum>.csv` (Alle-Export) sein.

#### Scenario: Datei ist valide CSV

- **WHEN** eine Export-Datei in einer Tabellenkalkulation geöffnet wird
- **THEN** erscheinen alle Spalten korrekt getrennt mit Header, ohne Zeichensatz-Probleme

### Requirement: Offline-Verfügbarkeit

Der Export MUST vollständig lokal aus den gespeicherten Daten funktionieren, ohne Netzwerkzugriff.

#### Scenario: Export im Flugmodus

- **WHEN** das Gerät im Flugmodus ist und der Nutzer eine Session exportiert
- **THEN** wird die vollständige CSV-Datei korrekt erzeugt und heruntergeladen
