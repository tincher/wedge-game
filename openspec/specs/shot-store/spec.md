# shot-store Specification

## Purpose
Nimmt die auf dem Gerät aufgezeichneten Übungsdaten (Schläger, Sessions inkl. Toleranz, Schläge) serverseitig entgegen, validiert sie und speichert sie dauerhaft und duplikatfrei in SQLite – secret-geschützt und öffentlich betreibbar.

## Requirements

### Requirement: Sync-Endpunkt mit ACK

Der Server SHALL einen Endpunkt `POST /api/sync` bereitstellen, der einen Batch aus `clubs`, `sessions` und `shots` (JSON) entgegennimmt, alle Datensätze in einer Transaktion speichert und mit den IDs aller gespeicherten Datensätze antwortet (`ackedSessionIds`, `ackedShotIds`, `ackedClubIds`). Sessions SHALL die Toleranz-Felder (`toleranceMode`, `tolerance`, `toleranceUnit`) enthalten und speichern.

#### Scenario: Erfolgreicher Batch-Upload

- **WHEN** ein gültiger Batch mit 1 Club, 1 Session (inkl. Toleranz-Feldern) und 10 Schlägen gesendet wird
- **THEN** antwortet der Server mit HTTP 200 und allen 12 IDs in den ACK-Listen, und die Datensätze sind in der Datenbank

#### Scenario: Toleranz wird mitgespeichert

- **WHEN** eine Session mit toleranceMode=percent und tolerance=10 gespeichert wird
- **THEN** liegen Modus, Wert und Einheit der Toleranz in der Datenbank und stehen für Auswertungen (z. B. Export) zur Verfügung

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

Die Daten SHALL in einer SQLite-Datei gespeichert werden, deren Pfad per Umgebungsvariable `WEDGE_DB_PATH` konfigurierbar ist (Default `server/data/wedge.db`). Daten MUST einen Server-Neustart überstehen. Der Datenbankzugriff SHALL über eine austauschbare Storage-Schicht erfolgen, sodass ein späterer Wechsel (z. B. Postgres) die API nicht verändert.

#### Scenario: Neustart-sichere Daten

- **WHEN** der Server nach einem erfolgreichen Upload neu gestartet wird
- **THEN** sind die hochgeladenen Datensätze weiterhin in der Datenbank vorhanden

### Requirement: Schläger-Stammdaten als Upsert

Club-Datensätze SHALL der Server per Upsert speichern (aktualisieren bei gleicher ID), damit umbenannte Schläger oder geänderte Ranges aktualisiert werden; zugehörige Sessions und Schläge bleiben unverändert.

#### Scenario: Schläger-Umbenennung synchronisieren

- **WHEN** ein bereits gespeicherter Club mit gleicher ID aber neuem Namen erneut gesendet wird
- **THEN** aktualisiert der Server Name und Range, ohne die zugehörigen historischen Schläge zu verändern

### Requirement: Öffentlicher Betrieb mit Shared Secret

Der Sync-Endpunkt MUST per `Authorization: Bearer <secret>` gegen das serverseitig konfigurierte `WEDGE_SYNC_SECRET` (Umgebungsvariable) geprüft werden. Fehlendes oder falsches Secret SHALL mit HTTP 401 beantwortet werden. Ist kein Secret konfiguriert, MUST jeder Sync abgelehnt werden (fail closed). `GET /api/health` SHALL ohne Authentifizierung erreichbar bleiben. Der Server SHALL öffentlich (z. B. hinter Cloudflare mit TLS-Terminierung) betreibbar sein; Host/Port sind konfigurierbar.

#### Scenario: Sync mit gültigem Secret

- **WHEN** ein Batch mit korrektem Bearer-Secret gesendet wird
- **THEN** wird er verarbeitet und mit ACKs beantwortet

#### Scenario: Sync ohne oder mit falschem Secret

- **WHEN** ein Batch ohne oder mit falschem Bearer-Secret gesendet wird
- **THEN** antwortet der Server mit HTTP 401 und speichert nichts

#### Scenario: Fail closed ohne konfiguriertes Secret

- **WHEN** der Server ohne `WEDGE_SYNC_SECRET` läuft und ein Sync (mit beliebigem Secret) eingeht
- **THEN** wird der Sync abgelehnt und nichts gespeichert

#### Scenario: Health-Check bleibt offen

- **WHEN** `GET /api/health` aufgerufen wird
- **THEN** antwortet der Server mit HTTP 200 und `{"status": "ok"}` ohne Authentifizierung
