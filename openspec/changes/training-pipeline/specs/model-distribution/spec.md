# Spec Delta

## Purpose

Stellt das jeweils aktuelle trainierte Modell pro Schläger per HTTP bereit, damit die App es auf Knopfdruck herunterladen und lokal nutzen kann.

## ADDED Requirements

### Requirement: Aktuelles Modell pro Schläger abrufen

Der Server SHALL unter `GET /api/model/{club_id}` das aktuell registrierte Modell des Schlägers als JSON ausliefern. Existiert kein Modell für den Schläger, MUST er mit HTTP 404 antworten.

#### Scenario: Modell vorhanden

- **WHEN** für den Schläger ein Modell trainiert und registriert wurde und `GET /api/model/{club_id}` aufgerufen wird
- **THEN** antwortet der Server mit HTTP 200 und dem vollständigen Modell-JSON

#### Scenario: Kein Modell vorhanden

- **WHEN** für den Schläger kein Modell existiert und der Endpunkt aufgerufen wird
- **THEN** antwortet der Server mit HTTP 404

### Requirement: Modell-Übersicht

Der Server SHALL unter `GET /api/models` eine Liste aller registrierten Modelle mit `club_id`, `club_name`, `generated_at` und `sample_count` ausliefern.

#### Scenario: Übersicht nach zwei Trainings

- **WHEN** für zwei Schläger Modelle trainiert wurden und `GET /api/models` aufgerufen wird
- **THEN** enthält die Antwort beide Einträge mit den genannten Feldern

### Requirement: Aktualität ohne Server-Neustart

Nach einem neuen Training SHALL der Endpunkt ohne Server-Neustart das neue Modell ausliefern.

#### Scenario: Neues Modell wird sofort sichtbar

- **WHEN** erneut trainiert und danach `GET /api/model/{club_id}` aufgerufen wird, ohne den Server neu zu starten
- **THEN** liefert der Endpunkt das neue Modell mit dem neueren `generated_at`
