# Tasks

## 1. Server: Datenbankschicht

- [ ] 1.1 DB-Modul `db.py`: Verbindung über `WEDGE_DB_PATH` (Default `server/data/wedge.db`), Schema-Erzeugung per `CREATE TABLE IF NOT EXISTS` für `clubs`, `sessions`, `shots` gemäß design.md. Verify: pytest-Test legt temporäre DB an und prüft Tabellenexistenz
- [ ] 1.2 Insert-Funktionen: `INSERT OR IGNORE` für sessions/shots, Upsert (`INSERT OR REPLACE`) für clubs, jeweils transaktional. Verify: pytest-Tests für Insert, doppelten Insert (kein Duplikat) und Club-Upsert grün

## 2. Server: Sync-Endpunkt

- [ ] 2.1 Pydantic-Modelle für den Batch (`clubs`, `sessions`, `shots` mit Pflichtfeldern und Typen gemäß design.md) definieren. Verify: FastAPI-Doku (`/docs`) zeigt das Schema; ungültiges JSON wird mit 422 abgelehnt
- [ ] 2.2 `POST /api/sync` implementieren: Validierung, eine Transaktion pro Batch, Antwort mit `ackedClubIds`, `ackedSessionIds`, `ackedShotIds`. Verify: pytest mit FastAPI TestClient – erfolgreicher Batch (200 + ACKs, Daten in DB), doppelter Batch (200 + ACKs, keine Duplikate), ungültiger Batch (422, DB leer) grün

## 3. App: Sync-Service

- [ ] 3.1 Modul `syncService.js`: Snapshot der `pending`-Datensätze (clubs → sessions → shots), Upload per `fetch` mit 15-s-Timeout, ACK-Auswertung. Verify: vitest mit gemocktem fetch – Request-Aufbau und ACK-Parsing korrekt
- [ ] 3.2 Lösch-Logik: exakt die geackten IDs lokal löschen (keine anderen), `lastSync` (Zeitpunkt, Anzahl) in `settings` speichern. Verify: vitest mit fake-indexeddb – Teil-ACK löscht nur Teilmenge; Fehlerfall löscht nichts

## 4. App: Sync-UI

- [ ] 4.1 Sync-Bereich: Upload-Button mit Zähler ausstehender Datensätze, Deaktivierung während des Uploads, Erfolgsmeldung mit Anzahl und Zeitpunkt, verständliche Fehlermeldungen. Verify: manueller Test gegen lokal laufenden Server
- [ ] 4.2 Verbindungstest in den Einstellungen: ruft `GET /api/health` der konfigurierten URL ab und zeigt das Ergebnis an. Verify: erfolgreicher Test im Heimnetz, Fehlermeldung bei falscher URL
- [ ] 4.3 Anzeige des letzten erfolgreichen Syncs (Zeitpunkt + Anzahl), persistent gespeichert. Verify: Anzeige stimmt nach App-Neustart noch

## 5. End-to-End-Verifikation

- [ ] 5.1 Integrationstest auf dem iPhone: Server lokal starten, App im Heimnetz öffnen, 3 Schläge aufzeichnen, Upload auslösen. Verify: Schläge in der SQLite-DB vorhanden (direkter DB-Zugriff), lokal gelöscht, Wiederholung des Uploads erzeugt keine Duplikate; Upload bei abgeschaltetem Server schlägt fehl und lokale Daten bleiben erhalten
