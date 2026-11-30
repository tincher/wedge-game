# Tasks

## 1. Schema and Codegen

- [x] 1.1 Create `.env.schema` in the repo root according to design.md (decision 2): `WEDGE_DB_PATH` (`@type=filesystem-path`, default `server/data/wedge.db`), `WEDGE_HOST` (default `127.0.0.1`), `WEDGE_PORT` (`@type=number`, default `8000`), `WEDGE_ENV` (`@type=enum(development, production)`), each with a description; `@generatePythonEnv(path=server/src/server/env.py)` as root decorator. Verify: `varlock load` runs without errors and lists all four variables with defaults
- [x] 1.2 Generate `server/src/server/env.py` (`varlock load`) and commit it; extend `.gitignore` with `!.env.schema` and explicitly ignore `.env.local`. Verify: `env.py` exists and is committed; `git check-ignore .env.local` reports ignored, `git check-ignore .env.schema` reports not ignored

## 2. Server: Typed Env Access

- [x] 2.1 Switch `server/src/server/api/config.py` to `ENV.WEDGE_DB_PATH` from `server.env`; default maintenance (PROJECT_ROOT/fallback) is dropped because the schema declares the default. Verify: `varlock run -- uv run python -c "from server.api.config import get_db_path; print(get_db_path())"` outputs `server/data/wedge.db`
- [x] 2.2 Ensure compatibility: overriding `WEDGE_DB_PATH` via the plain environment variable remains effective (requirement „Kompatible Umgebungsvariablen-Injektion“). Verify: `WEDGE_DB_PATH=/tmp/x.db varlock run -- uv run python -c "…get_db_path()…"` outputs `/tmp/x.db`; existing pytest suite via `varlock run -- uv run pytest` green
- [x] 2.3 Check the validation error picture (requirement „Validierung scheitert früh beim Start“): temporarily declare an `@required` variable without a value or `WEDGE_PORT` with non-numeric content. Verify: `varlock load` aborts and names the variable and expected type; then restore the schema

## 3. Dev Workflow and Protection

- [x] 3.1 README.md and AGENTS.md: document the varlock installation (standalone binary) and switch all server/test commands to the `varlock run --` prefix (app commands `npm run dev`/`build`/`test` unchanged; only serve/pytest commands). Verify: documentation commands are copy-pasteable and match design.md decision 5
- [x] 3.2 Create pre-commit hook: `varlock scan --staged` in `.git/hooks/pre-commit` plus a one-line installation note in the README (hooks do not synchronize via Git). Verify: temporarily resolve a `@sensitive` test variable with a plaintext value, stage the value in a file and commit – hook blocks; then clean up
- [x] 3.3 Install the varlock agent skill for OpenCode (`npx skills add dmno-dev/varlock -a opencode`) and mention it in AGENTS.md (schema checklist, `--agent` flags). Verify: skill file is in the OpenCode skills directory; AGENTS.md refers to it
- [x] 3.4 Check redaction (requirement „Redaktion sensibler Werte in Ausgaben“): temporarily declare a `@sensitive` variable, start a process via `varlock run` that prints the value to stdout. Verify: output shows the redacted value; then clean up

## 4. End-to-End Verification

- [x] 4.1 Full run: `varlock run -- uv run uvicorn server.api:create_app --factory --host 127.0.0.1 --port 8000` starts, `GET /api/health` responds `{"status": "ok"}`. Verify: health check green; server use with sync from the running `server-sync` change remains possible unchanged
- [x] 4.2 Complete suite green: `varlock run -- uv run pytest` (server) and `npm test` in the app directory (app unchanged). Verify: both runs without errors; starting the server without the `varlock run` prefix fails with a clear varlock error message instead of silent defaults
- [x] 4.3 E2E/CI smoke according to the e2e-tests spec DELTA: start the server via `varlock run --`, `npm run test:e2e` (app suite) green; starting with an invalid `WEDGE_PORT` aborts with a named error message; `WEDGE_SYNC_SECRET` appears redacted in logs. Verify: CI steps or `npm run test:e2e` green

## 5. Sync Secret and Docker Coordination

- [x] 5.1 Add `WEDGE_SYNC_SECRET` (`@sensitive`, with description, no plaintext default) to `.env.schema` and regenerate/commit `env.py`. Verify: `varlock load` lists the variable; `env.py` contains the typed access; no value in the repo
- [x] 5.2 Store the dev secret via `varlock encrypt` in `.env.local`; document that prod uses a different value (server-side as an environment variable, e.g. in the Compose override). Verify: `varlock run -- uv run python -c "from server.env import ENV; print(ENV.WEDGE_SYNC_SECRET)"` shows the redacted value; the scan hook blocks a plaintext commit of the value
- [x] 5.3 Document the Docker pattern (README/AGENTS.md): plain-env default for containers, optional varlock override (`docker-compose.varlock.yml` from `docker-deployment`), varlock binary from the versioned GHCR image. Verify: docs consistent with `docker-deployment` design.md decision 6; override starts with validation + redaction (joint test with docker-deployment task 3.2)
