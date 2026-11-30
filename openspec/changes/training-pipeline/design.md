# Design

## Context

Builds on `server-sync`: The SQLite database contains `clubs`, `sessions`, `shots` (with `unit`, `mode`, target and actual distance). Training runs exclusively on the server; the app later only consumes the exported JSON (change `model-inference-app`). See proposal.md – Why.

## Goals / Non-Goals

**Goals:**
- Small, testable, deterministic pipeline: load → normalize → weight → mix → export
- Transparent v1 model (weighted histogram) that the user can follow
- Export interface behind which tree/regression models or ONNX can later sit without changing the contract

**Non-Goals:**
- Model quality optimization, hyperparameter tuning, cross-validation
- Features beyond the distance (weather, daily form, fatigue)
- Automatic retraining (the trigger remains manual: `uv run train`)

## Decisions

1. **v1 = weighted histogram instead of immediately tree/regression.** The business requirement ("announce frequently missed distances more often") is a sampling distribution over the range – a histogram delivers exactly that, is JSON-trivial and deterministic. The concrete model class was explicitly deferred; the export abstraction (`exporter.py`) decouples training logic from the format. Alternative scikit-learn tree now: rejected (would bring features, serialization and inference questions to the table without solving the core requirement better).

2. **Module structure in the existing `training/` package:**
   - `data.py`: loading the Carry shots per club from SQLite; unit conversion yd→m (0.9144); rounding target distances to whole meters
   - `weights.py`: miss marking (`|actual − target| > threshold`), miss rate per distance with Laplace smoothing `weight_d ∝ (fails_d + α) / (plays_d + 2α)`, α = 1; normalization; then exploration mix `(1−ε)·w + ε·uniform`
   - `exporter.py`: format registry (`json` implemented), writes `server/models/<club_id>/<utc_timestamp>.json` and updates the DB table `models(club_id PK, club_name, path, generated_at, sample_count, threshold, epsilon, format)`
   - `clearml_log.py`: capsule – `try: import clearml` …, otherwise warning; can be disabled via env `WEDGE_CLEARML=0`
   - `cli.py`: argparse CLI (`uv run train` via project entry point): parameters `--club`, `--min-samples 30`, `--threshold 5.0`, `--epsilon 0.15`, `--format json`, `--db <path>`

3. **argparse instead of an additional CLI dependency.** Stdlib suffices; fewer dependencies for the small implementation model. Alternative typer/click: rejected (unnecessary for 5 parameters).

4. **Registry in the database instead of "look for the newest file in the folder".** `GET /api/model/{club_id}` reads the registry entry and delivers the referenced file – atomic pointer, no filesystem races on parallel training. The registry write happens in the same transaction as the metadata.

5. **API implementation:** `GET /api/model/{club_id}` loads the JSON file of the registry fresh from disk (no cache), so that "freshness without restart" holds trivially; 404 if the registry entry is missing or the file is missing (the latter = warning in the log). `GET /api/models` reads directly from the `models` table.

6. **No new mandatory dependencies.** v1 needs only stdlib + FastAPI (already present). ClearML is deliberately not a `uv add`, but recognized at runtime – that way "not available" is the normal case of development and the fallback path is constantly tested.

## Risks / Trade-offs

- Little data → smoothing dominates and the distribution approaches uniform → intended and transparent; `sample_count` in the model makes the data situation visible.
- Rounding to whole meters coarsens yard data minimally (0.9144 factor) → accepted; distance bins remain fine enough for the use case (1-m/1-yd announcements).
- Threshold definition (5 m fixed) can differ from the app setting if it is changed there → CLI default documented; consistency is convention, not compulsion (statistics and training are deliberately decoupled and configurable).
- Model files grow over time (one per training run) → gitignore + optional cleanup notice in the CLI output; no auto-deletion in v1.

## Open Questions

- Which model class follows the histogram (e.g. gradient boosting on distance → miss probability, export as ONNX)? Will be answered with more data and an explicit decision; the JSON contract remains untouched by this.
