# Spec Delta

## Purpose

Nimmt die auf dem Handy aufgezeichneten Übungsdaten (Schläger, Sessions, Schläge) serverseitig entgegen, validiert sie und speichert sie dauerhaft und duplikatfrei in SQLite.

## ADDED Requirements

### Requirement: Sync-Endpunkt mit ACK

Der Server SHALL einen Endpunkt `POST /api/sync` bereitstellen, der einen Batch aus `clubs`, `sessions` und `shots` (JSON) entgegennimmt, alle Datensätze in einer Transaktion speichert und mit den IDs aller gespeicherten Datensätze antwortet (`ackedSessionIds`, `ackedShotIds`, `ackedClubIds`).

#### Scenario: Erfolgreicher Batch-Upload

- **WHEN** ein gültiger Batch mit 1 Club, 1 Session und 10 Schlägen gesendet wird
- **THEN** antwortet der Server mit HTTP 200 und allen 12 IDs in den ACK-Listen, und die Datensätze sind in der Datenbank

### Requirement: Idempotente Speicherung

Der Server SHALL die client-generierten IDs als Primärschlüssel verwenden. Das wiederholte Senden identischer Datensätze MUST keine Duplikate erzeugen und MUST erneut mit den IDs bestätigt werden.

#### Scenario: Doppelter Upload desselben Batches

- **WHEN** derselbe Batch ein zweites Mal gesendet wird
- **THEN** antwortet der Server erneut mit HTTP 200 und denselben ACKs, und die Datensatzanzahl in der Datenbank bleibt unverändert

### Requirement: Validierung und Transaktionalität

Der Server MUST Pflichtfelder und Datentypen aller Datensätze validieren. Bei mindestens einem ungültigen Datensatz MUST er mit HTTP 422 und einer verständlichen Fehlerliste antworten und MUST keinen Datensatz des Batches speichern.

#### Scenario: Ungültiger Datensatz verwirft den Batch

- **WHEN** ein Batch einen Schlag ohne Ist-Distanz enthält
- **THEN** antwortet der Server mit HTTP 422 und einer Fehlerbeschreibung, und kein Datensatz des Batches ist gespeichert

### Requirement: Dauerhafte Persistenz

Die Daten SHALL in einer SQLite-Datei gespeichert werden, deren Pfad per Umgebungsvariable `WEDGE_DB_PATH` konfigurierbar ist (Default `server/data/wedge.db`). Daten MUST einen Server-Neustart überstehen.

#### Scenario: Neustart-sichere Daten

- **WHEN** der Server nach einem erfolgreichen Upload neu gestartet wird
- **THEN** sind die hochgeladenen Datensätze weiterhin in der Datenbank vorhanden

### Requirement: Schläger-Stammdaten als Upsert

Club-Datensätze SHALL der Server per Upsert speichern (aktualisieren bei gleicher ID), damit umbenannte Schläger oder geänderte Ranges aktualisiert werden; zugehörige Sessions und Schläge bleiben unverändert.

#### Scenario: Schläger-Umbenennung synchronisieren

- **WHEN** ein bereits gespeicherter Club mit gleicher ID aber neuem Namen erneut gesendet wird
- **THEN** aktualisiert der Server Name und Range, ohne die zugehörigen historischen Schläge zu verändern

### Requirement: Betrieb im Heimnetz

Der Server SHALL ohne Authentifizierung im Heimnetz betrieben werden und über eine konfigurierbare Host/Port-Kombination erreichbar sein (Reverse-Proxy unter `wedge.internal` liegt außerhalb dieses Systems).

#### Scenario: Health-Check erreichbar

- **WHEN** `GET /api/health` aufgerufen wird
- **THEN** antwortet der Server mit HTTP 200 und `{"status": "ok"}` ohne jede Authentifizierung
