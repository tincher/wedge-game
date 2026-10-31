# Design

## Context

Baut auf `server-sync` auf: Die SQLite-Datenbank enthält `clubs`, `sessions`, `shots` (mit `unit`, `mode`, Ziel- und Ist-Distanz). Das Training läuft ausschließlich auf dem Server; die App konsumiert später nur das exportierte JSON (Change `model-inference-app`). Siehe proposal.md – Why.

## Goals / Non-Goals

**Goals:**
- Kleine, testbare, deterministische Pipeline: Laden → Normalisieren → Gewichten → Mischen → Exportieren
- Transparentes v1-Modell (gewichtetes Histogramm), das der Nutzer nachvollziehen kann
- Export-Schnittstelle, hinter der später auch Baum-/Regressionsmodelle oder ONNX stecken können, ohne den Contract zu ändern

**Non-Goals:**
- Modellgüte-Optimierung, Hyperparameter-Tuning, Cross-Validation
- Features über die Distanz hinaus (Wetter, Tagesform, Ermüdung)
- Automatisches Retraining (Trigger bleibt manuell: `uv run train`)

## Decisions

1. **v1 = gewichtetes Histogramm statt sofort Baum/Regression.** Die fachliche Anforderung ("häufiger verfehlte Distanzen öfter ansagen") ist eine Sampling-Verteilung über der Range – ein Histogramm liefert exakt das, ist JSON-trivial und deterministisch. Die konkrete Modellklasse wurde explizit auf später vertagt; die Export-Abstraktion (`exporter.py`) entkoppelt Trainingslogik vom Format. Alternative scikit-learn-Baum jetzt: verworfen (brächte Features, Serialisierung und Inferenz-Fragen auf den Tisch, ohne die Kernanforderung besser zu lösen).

2. **Modulstruktur im bestehenden `training/`-Paket:**
   - `data.py`: Laden der Carry-Schläge je Club aus SQLite; Einheiten-Konvertierung yd→m (0,9144); Ziel-Distanzen auf ganze Meter runden
   - `weights.py`: Fehlschlag-Markierung (`|actual − target| > threshold`), Fehlschlag-Rate je Distanz mit Laplace-Glättung `weight_d ∝ (fails_d + α) / (plays_d + 2α)`, α = 1; Normalisierung; anschließend Explorations-Mix `(1−ε)·w + ε·uniform`
   - `exporter.py`: Format-Registry (`json` implementiert), schreibt `server/models/<club_id>/<utc_timestamp>.json` und aktualisiert DB-Tabelle `models(club_id PK, club_name, path, generated_at, sample_count, threshold, epsilon, format)`
   - `clearml_log.py`: Kapsel – `try: import clearml` …, sonst Warnung; deaktivierbar per Env `WEDGE_CLEARML=0`
   - `cli.py`: argparse-CLI (`uv run train` via Projekteinstiegspunkt): Parameter `--club`, `--min-samples 30`, `--threshold 5.0`, `--epsilon 0.15`, `--format json`, `--db <pfad>`

3. **argparse statt zusätzlicher CLI-Dependency.** Stdlib reicht; weniger Abhängigkeiten für das kleine Umsetzungsmodell. Alternative typer/click: verworfen (unnötig für 5 Parameter).

4. **Registry in der Datenbank statt "neueste Datei im Ordner suchen".** `GET /api/model/{club_id}` liest den Registry-Eintrag und liefert die referenzierte Datei – atomarer Zeiger, keine Dateisystem-Races bei parallelem Training. Der Registry-Schreibzugriff erfolgt in derselben Transaktion wie die Metadaten.

5. **API-Implementierung:** `GET /api/model/{club_id}` lädt die JSON-Datei der Registry frisch von Platte (kein Cache), damit "Aktualität ohne Neustart" trivial gilt; 404 bei fehlendem Registry-Eintrag oder fehlender Datei (Letzteres = Warnung im Log). `GET /api/models` liest direkt aus der `models`-Tabelle.

6. **Keine neuen Pflicht-Dependencies.** v1 braucht nur Stdlib + FastAPI (bereits vorhanden). ClearML ist bewusst kein `uv add`, sondern wird zur Laufzeit erkannt – so ist "nicht verfügbar" der Normalfall der Entwicklung und der Fallback-Pfad ständig getestet.

## Risks / Trade-offs

- Wenig Daten → Glättung dominiert und die Verteilung nähert sich uniform an → gewollt und transparent; `sample_count` im Modell macht die Datenlage sichtbar.
- Rundung auf ganze Meter vergröbert Yard-Daten minimal (0,9144-Faktor) → akzeptiert; Distanz-Bins bleiben für den Anwendungsfall (1-m-/1-yd-Ansagen) fein genug.
- Schwellen-Definition (5 m fest) kann sich von der App-Einstellung unterscheiden, wenn dort geändert → CLI-Default dokumentiert; Konsistenz ist Konvention, kein Zwang (Statistik und Training sind bewusst entkoppelt konfigurierbar).
- Modell-Dateien wachsen über Zeit (eine pro Trainingslauf) → Gitignore + optionaler Aufräum-Hinweis in der CLI-Ausgabe; kein Auto-Löschen in v1.

## Open Questions

- Welche Modellklasse folgt auf das Histogramm (z. B. Gradient-Boosting auf Distanz → Fehlschlagwahrscheinlichkeit, Export als ONNX)? Wird mit mehr Datenlage und expliziter Entscheidung beantwortet; der JSON-Contract bleibt davon unberührt.
