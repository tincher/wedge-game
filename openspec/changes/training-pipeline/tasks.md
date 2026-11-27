# Tasks

## 1. Datenaufbereitung

- [ ] 1.1 `data.py`: Carry-Schläge je Club aus SQLite laden (nur `mode = "carry"`, Join auf clubs für Namen), Einheiten-Konvertierung yd→m (0,9144), Ziel- und Ist-Distanzen auf ganze Meter runden. Verify: pytest mit Testdatenbank (gemischte Einheiten, Total-Schläge) – nur Carry, korrekt konvertiert

## 2. Gewichtung & Mix

- [ ] 2.1 `weights.py`: Fehlschlag-Markierung (`|actual − target| > threshold`), Fehlschlag-Rate je ganzzahliger Ziel-Distanz im beobachteten Bereich, Laplace-Glättung (α = 1), Normalisierung auf Summe 1. Verify: pytest mit Handbeispiel – erwartete Gewichte stimmen auf 6 Nachkommastellen; ungespielte Distanz > 0
- [ ] 2.2 Explorations-Mix `(1−ε)·w + ε·uniform` als eigene Funktion. Verify: pytest – minimales Gewicht ≥ ε/N (Toleranz), Summe = 1

## 3. Export & Registry

- [ ] 3.1 DB-Tabelle `models` (Schema gemäß design.md) per `CREATE TABLE IF NOT EXISTS` beim Start ergänzen. Verify: pytest – Tabelle existiert nach App-/CLI-Start in frischer DB
- [ ] 3.2 `exporter.py`: Format-Registry mit `json`-Exporter (alle Pflichtfelder gemäß Spec), Datei unter `server/models/<club_id>/<utc_timestamp>.json`, Registry-Update in derselben Transaktion; unbekanntes Format → klarer Fehler. Verify: pytest – Datei existiert mit valideem JSON-Schema, Registry zeigt darauf; Fehlerfall schreibt nichts

## 4. CLI & ClearML

- [ ] 4.1 `clearml_log.py`: optionale Kapsel (`try/except Import`, Env `WEDGE_CLEARML=0` deaktiviert), loggt Parameter, Fehlschlagraten und Artefakt-Pfad wenn verfügbar. Verify: pytest simuliert fehlendes ClearML – Training läuft, Warnung erscheint
- [ ] 4.2 `cli.py` mit argparse: `--club`, `--min-samples` (30), `--threshold` (5.0), `--epsilon` (0.15), `--format` (json), `--db`; Projekteinstiegspunkt `uv run train`; Mindestdaten-Check mit verständlicher Meldung; Exit-Codes sauber. Verify: `uv run train --help` läuft; End-to-End auf Testdatenbank erzeugt Modell + Registry; Reproduzierbarkeits-Test (zwei Läufe → identische Gewichte) grün

## 5. API-Endpunkte

- [ ] 5.1 `GET /api/model/{club_id}`: Registry lesen, Datei frisch von Platte liefern, 404 bei fehlendem Modell. Verify: pytest mit TestClient – 200 mit Modell-JSON nach Training, 404 ohne Modell, kein Neustart nach erneutem Training nötig
- [ ] 5.2 `GET /api/models`: Liste aller Registry-Einträge mit `club_id`, `club_name`, `generated_at`, `sample_count`. Verify: pytest mit TestClient – beide Fälle (leer, zwei Einträge) grün

## 6. End-to-End-Verifikation

- [ ] 6.1 Realdaten-Pfad: Server-DB mit Beispiel-Schlägen füllen (oder echte Sync-Daten verwenden), `uv run train` ausführen, beide Endpunkte per curl abrufen. Verify: Modell-JSON vollständig und plausibel (höhere Gewichte bei höheren Fehlschlagraten)
- [ ] 6.2 E2E: `app/e2e/training-pipeline.spec.js` (Playwright, `/api/model/*` via `page.route`-Mocks mit Modell-JSON im Export-Format) gemäß e2e-tests-Spec-DELTA – vom Training exportiertes Modell wird in der App geladen und steuert die Ziel-Ansagen; `/api/models`-Übersicht; 404 → Random-Fallback. Verify: `npm run test:e2e` grün, inkl. neuer Spec
