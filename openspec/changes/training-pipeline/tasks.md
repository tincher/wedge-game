# Tasks

## 1. Data preparation

- [ ] 1.1 `data.py`: load Carry shots per club from SQLite (only `mode = "carry"`, join on clubs for names), unit conversion yd→m (0.9144), round target and actual distances to whole meters. Verify: pytest with test database (mixed units, Total shots) – only Carry, correctly converted

## 2. Weighting & mix

- [ ] 2.1 `weights.py`: miss marking (`|actual − target| > threshold`), miss rate per integer target distance in the observed range, Laplace smoothing (α = 1), normalization to sum 1. Verify: pytest with hand example – expected weights match to 6 decimal places; unplayed distance > 0
- [ ] 2.2 Exploration mix `(1−ε)·w + ε·uniform` as a separate function. Verify: pytest – minimum weight ≥ ε/N (tolerance), sum = 1

## 3. Export & registry

- [ ] 3.1 Add the DB table `models` (schema per design.md) via `CREATE TABLE IF NOT EXISTS` at startup. Verify: pytest – table exists after app/CLI start in a fresh DB
- [ ] 3.2 `exporter.py`: format registry with `json` exporter (all mandatory fields per spec), file under `server/models/<club_id>/<utc_timestamp>.json`, registry update in the same transaction; unknown format → clear error. Verify: pytest – file exists with valid JSON schema, registry points to it; error case writes nothing

## 4. CLI & ClearML

- [ ] 4.1 `clearml_log.py`: optional capsule (`try/except Import`, env `WEDGE_CLEARML=0` disables), logs parameters, miss rates and artifact path if available. Verify: pytest simulates missing ClearML – training runs, warning appears
- [ ] 4.2 `cli.py` with argparse: `--club`, `--min-samples` (30), `--threshold` (5.0), `--epsilon` (0.15), `--format` (json), `--db`; project entry point `uv run train`; minimum data check with understandable message; clean exit codes. Verify: `uv run train --help` runs; end-to-end on a test database creates model + registry; reproducibility test (two runs → identical weights) green

## 5. API endpoints

- [ ] 5.1 `GET /api/model/{club_id}`: read registry, deliver file fresh from disk, 404 on missing model. Verify: pytest with TestClient – 200 with model JSON after training, 404 without model, no restart needed after retraining
- [ ] 5.2 `GET /api/models`: list of all registry entries with `club_id`, `club_name`, `generated_at`, `sample_count`. Verify: pytest with TestClient – both cases (empty, two entries) green

## 6. End-to-end verification

- [ ] 6.1 Real data path: fill the server DB with example shots (or use real sync data), run `uv run train`, retrieve both endpoints via curl. Verify: model JSON complete and plausible (higher weights at higher miss rates)
- [ ] 6.2 E2E: `app/e2e/training-pipeline.spec.js` (Playwright, `/api/model/*` via `page.route` mocks with model JSON in the export format) according to the e2e-tests spec DELTA – the model exported by training is loaded in the app and controls the target announcements; `/api/models` overview; 404 → random fallback. Verify: `npm run test:e2e` green, incl. new spec
