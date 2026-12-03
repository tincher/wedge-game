# Tasks

## 1. Data preparation

- [x] 1.1 `data.py`: load Carry shots per club from SQLite (only `mode = "carry"`, join on clubs for names), unit conversion yd→m (0.9144), round target and actual distances to whole meters. Verify: pytest with test database (mixed units, Total shots) – only Carry, correctly converted

## 2. Weighting & mix

- [x] 2.1 `weights.py`: miss marking (`|actual − target| > threshold`), miss rate per integer target distance in the observed range, Laplace smoothing (α = 1), normalization to sum 1. Verify: pytest with hand example – expected weights match to 6 decimal places; unplayed distance > 0
- [x] 2.2 Exploration mix `(1−ε)·w + ε·uniform` as a separate function. Verify: pytest – minimum weight ≥ ε/N (tolerance), sum = 1

## 3. Export & registry

- [x] 3.1 Add the DB table `models` (schema per design.md) via `CREATE TABLE IF NOT EXISTS` at startup. Verify: pytest – table exists after app/CLI start in a fresh DB
- [x] 3.2 `exporter.py`: format registry with `json` exporter (all mandatory fields per spec), file under `server/models/<user_id>/<club_id>/<utc_timestamp>.json`, registry update in the same transaction; unknown format → clear error. Verify: pytest – file exists with valid JSON schema, registry points to it; error case writes nothing

## 4. CLI & ClearML

- [x] 4.1 `clearml_log.py`: optional capsule (`try/except Import`, env `WEDGE_CLEARML=0` disables), logs parameters, miss rates and artifact path if available. Verify: pytest simulates missing ClearML – training runs, warning appears
- [x] 4.2 `cli.py` with argparse: `--club`, `--min-samples` (30), `--threshold` (5.0), `--epsilon` (0.15), `--format` (json), `--db`; project entry point `uv run train`; minimum data check with understandable message; clean exit codes. Verify: `uv run train --help` runs; end-to-end on a test database creates model + registry; reproducibility test (two runs → identical weights) green

## 5. API endpoints

- [x] 5.1 `GET /api/model/{club_id}`: read registry, deliver file fresh from disk, 404 on missing model. Verify: pytest with TestClient – 200 with model JSON after training, 404 without model, no restart needed after retraining
- [x] 5.2 `GET /api/models`: list of all registry entries with `club_id`, `club_name`, `generated_at`, `sample_count`. Verify: pytest with TestClient – both cases (empty, two entries) green
- [x] 5.3 Per-user scoping (`openspec/implementation-order.md`, caveat 1): key the `models` table by `user_id` + `club_id`, export artifacts under `server/models/<user_id>/<club_id>/`, and protect both endpoints with `require_user` so `GET /api/model/{club_id}` / `GET /api/models` only ever return the requesting user's models. Verify: pytest – same club id for two accounts yields two isolated models; a foreign club id is 404; both endpoints are 401 without a token
- [x] 5.4 CLI user targeting: `--user <email-or-id>` trains one account, without it (or with an explicit `--all-users`) every account is trained over its own clubs/shots; both modes documented in `--help`. Verify: pytest – a `--user` run trains only that account's models, an all-users run trains both; `uv run train --help` names both modes

## 6. End-to-end verification

- [x] 6.1 Real data path: fill the server DB with example shots (or use real sync data), run `uv run train`, retrieve both endpoints via curl. Verify: model JSON complete and plausible (higher weights at higher miss rates)
- [x] 6.2 Server-side smoke/CI for this pure server change (no app code): the pytest suite walks training → registry → both endpoints (`server/tests/test_training_export.py`, `server/tests/test_model_api.py`, per the `e2e-tests` spec DELTA), and `varlock run -- uv run --project server pytest` is the gate; the existing app suite stays green unchanged (`cd app && npm run test:e2e`) and no `app/e2e` spec is added – the model-guided app behaviour belongs to `model-inference-app`. Verify: pytest green including the new modules, existing E2E suite green without a new spec
