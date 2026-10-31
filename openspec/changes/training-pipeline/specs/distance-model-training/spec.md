# Spec Delta

## Purpose

Erzeugt aus den synchronisierten Schlägen pro Schläger eine reproduzierbare, gewichtete Verteilung über die Distanzen – Distanzen mit hoher Fehlschlag-Häufigkeit werden häufiger zum Training vorgeschlagen – und exportiert sie als maschinenlesbares Modell-Artefakt.

## ADDED Requirements

### Requirement: Trainings-CLI pro Schläger

Das System SHALL eine Kommandozeilen-Anwendung (`uv run train`) bereitstellen, die das Training für einen bestimmten Schläger oder alle Schläger ausführt. Es werden ausschließlich Schläge im Modus Carry verwendet.

#### Scenario: Training für alle Schläger

- **WHEN** der Nutzer das Training ohne Schläger-Filter startet
- **THEN** wird für jeden Schläger mit ausreichenden Carry-Daten ein eigenes Modell erzeugt

### Requirement: Mindestdatenlage

Das Training SHALL einen Schläger überspringen, wenn weniger gültige Schläge vorliegen als die konfigurierte Mindestanzahl (Default 30, per CLI-Parameter änderbar), und eine verständliche Meldung ausgeben.

#### Scenario: Zu wenige Daten

- **WHEN** ein Schläger nur 12 Carry-Schläge hat und das Training läuft
- **THEN** wird für diesen Schläger kein Modell exportiert und die Ausgabe nennt Grund und Schlagzahl

### Requirement: Einheiten-Normalisierung

Vor der Auswertung SHALL das Training alle Distanzen in die Basiseinheit Meter konvertieren (1 Yard = 0,9144 m) und Ziel-Distanzen auf ganze Meter runden. Das exportierte Modell trägt die Einheit Meter.

#### Scenario: Gemischte Einheiten in den Daten

- **WHEN** die Datenbank Schläge in Yards und in Metern enthält
- **THEN** basiert das Modell einheitlich auf Meter-Werten und deklariert `unit: "m"`

### Requirement: Fehlschlag-Gewichtung mit Glättung

Das Training SHALL pro ganzzahliger Ziel-Distanz im beobachteten Ziel-Bereich die Fehlschlag-Häufigkeit bestimmen (Fehlschlag = absolute Abweichung größer als die konfigurierte Schwelle, Default 5 m) und daraus mit Laplace-Glättung Gewichte proportional zur Fehlschlag-Häufigkeit bilden. Ungespielte Distanzen im Bereich MUST ein Gewicht größer null behalten; die Gewichte sind auf Summe 1 normalisiert.

#### Scenario: Höhere Fehlschlagrate ergibt höheres Gewicht

- **WHEN** Distanz 80 m in 70 % der Fälle verfehlt wurde und Distanz 100 m in 20 %
- **THEN** ist das Gewicht von 80 m im exportierten Modell höher als das von 100 m

#### Scenario: Ungespielte Distanz behält Restgewicht

- **WHEN** eine Distanz im beobachteten Bereich nie gespielt wurde
- **THEN** ist ihr Gewicht im Modell größer null

### Requirement: Explorations-Mix

Das exportierte Modell SHALL die gewichtete Verteilung mit einer uniformen Verteilung mischen: `(1 − ε) · gewichtet + ε · uniform`, mit konfigurierbarem ε (Default 0,15).

#### Scenario: Exploration ist eingerechnet

- **WHEN** ein Modell mit Default-ε exportiert wird
- **THEN** beträgt das kleinste Gewicht im Modell mindestens `ε / Anzahl der Distanzen` (Rundungstoleranz)

### Requirement: Reproduzierbarkeit

Das Training MUST bei gleichen Daten und Parametern identische Gewichte erzeugen.

#### Scenario: Zwei Läufe, gleiche Daten

- **WHEN** das Training zweimal hintereinander auf unveränderten Daten läuft
- **THEN** unterscheiden sich die exportierten Gewichte beider Modelle nicht

### Requirement: Modell-Export und Registry

Das Training SHALL das Modell als JSON-Datei unter `server/models/<club_id>/<timestamp>.json` ablegen mit den Feldern `club_id`, `club_name`, `unit`, `threshold`, `epsilon`, `generated_at`, `sample_count` und `weights` (Liste aus `distance` und `weight`), und den Registry-Eintrag des Schlägers in der Datenbank auf dieses Modell zeigen lassen.

#### Scenario: Export erzeugt Datei und Registry-Eintrag

- **WHEN** das Training für einen Schläger erfolgreich durchläuft
- **THEN** existiert die JSON-Datei am erwarteten Ort mit allen Feldern, und die Registry verweist auf sie

### Requirement: Austauschbare Export-Schnittstelle

Der Export SHALL über eine Format-Abstraktion laufen (Default `json`), sodass später weitere Formate (z. B. ONNX) ergänzt werden können, ohne die Trainingslogik zu ändern. Unbekannte Formate werden mit verständlichem Fehler abgelehnt.

#### Scenario: Unbekanntes Format

- **WHEN** das Training mit einem nicht unterstützten Format-Parameter gestartet wird
- **THEN** bricht es mit einer Fehlermeldung ab, ohne Dateien zu schreiben

### Requirement: Optionales ClearML-Logging

Wenn das Paket `clearml` verfügbar und konfiguriert ist, SHALL das Training Parameter, Metriken (z. B. Fehlschlagraten) und das Modell-Artefakt loggen. Wenn ClearML nicht verfügbar ist, MUST das Training trotzdem vollständig durchlaufen und lediglich eine Warnung ausgeben.

#### Scenario: Training ohne ClearML

- **WHEN** ClearML nicht installiert oder nicht konfiguriert ist und das Training läuft
- **THEN** endet es mit Exit-Code 0, das Modell ist exportiert, und eine Warnung weist auf das fehlende Logging hin
