# Proposal

## Why

Die Ziel-Ansagen sollen adaptiv werden: Distanzen, die der Nutzer häufig verfehlt, sollen öfter trainiert werden. Dafür braucht es eine reproduzierbare Trainings-Pipeline auf dem Server, die aus den synchronisierten Schlägen pro Schläger eine gewichtete Distanz-Verteilung erzeugt und sie der App zum Download bereitstellt. Die konkrete Modellklasse bleibt bewusst offen; v1 implementiert ein transparentes, gewichtetes Histogramm hinter einer austauschbaren Export-Schnittstelle.

## What Changes

- **Trainings-CLI** (`uv run train …`): liest die SQLite-Datenbank, filtert auf Modus Carry, trainiert pro Schläger (ab konfigurierbarer Mindest-Schlagzahl, Default 30)
- **Gewichtung**: Fehlschlag = absolute Abweichung über Schwelle (Default 5 m, konfigurierbar); Gewicht einer Distanz proportional zur Fehlschlag-Häufigkeit mit Laplace-Glättung (ungespielte Distanzen behalten ein Restgewicht); zusätzlich Explorations-Mix mit uniformer Verteilung (ε, Default 0,15)
- **Export**: JSON-Modell (Club, Einheit Meter, Schwelle, ε, Zeitpunkt, Stichprobengröße, Gewichte je Distanz) unter `server/models/<club_id>/`, plus Modell-Registry in der Datenbank (Zeiger auf das jeweils aktuelle Modell); Export über eine Format-Schnittstelle, die später auch ONNX bedienen kann
- **ClearML optional**: wenn das Paket verfügbar und konfiguriert ist, werden Parameter, Metriken und das Modell-Artefakt geloggt; wenn nicht, läuft das Training unverändert weiter (Warnung)
- **Server-Endpunkte**: `GET /api/model/{club_id}` (aktuelles Modell als JSON, 404 wenn keines existiert) und `GET /api/models` (Übersicht)

## Capabilities

### New Capabilities

- `e2e-tests`: Playwright-E2E-Abdeckung des Changes (siehe `specs/e2e-tests/spec.md`)

- `distance-model-training`: Erzeugt aus den gespeicherten Schlägen pro Schläger eine reproduzierbare, gewichtete Distanz-Verteilung (Fehlschlag-Häufigkeit) und exportiert sie als Modell-Artefakt
- `model-distribution`: Stellt das jeweils aktuelle Modell pro Schläger per HTTP zum Download bereit

### Modified Capabilities

Keine.

## Impact

- `server/`: neues Subpackage `training/` (CLI, Datenaufbereitung, Gewichtung, Export, optionales ClearML), zwei neue API-Endpunkte, DB-Tabelle `models` (Registry), Ablage `server/models/` (gitignored)
- Keine App-Änderungen (der Download kommt in `model-inference-app`)
- Baut auf `server-sync` auf (Datenbasis) und `setup-project` (uv-Struktur)
