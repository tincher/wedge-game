# Proposal

## Why

The project configuration (DB path, host/port, future keys for ML training and external services) is today implicitly scattered via `os.environ`: `WEDGE_DB_PATH` is read directly in `server/src/server/api/config.py`, the HTTPS flag in `app/vite.config.js` from `process.env` – without declaration, validation or documentation. As soon as secrets are added (training pipeline, model providers), plaintext `.env` files threaten to end up unintentionally in logs, agent transcripts (OpenCode/OpenChamber mirror terminal output to phone and browser) or commits.

## What Changes

- **`.env.schema` in the repo root (committed)** – declares all project variables with type, default, validation and documentation (`@type`, `@sensitive`, `@generatePythonEnv`). It is the machine-readable configuration surface: OpenCode agents receive full context (names, types, descriptions) without ever seeing a secret value.
- **Values encrypted instead of plaintext** – local overrides live in the gitignored `.env.local` via varlock device encryption (`varlock encrypt`); a plaintext secret file never exists in the repo at any point.
- **Typed env module for the server** – `@generatePythonEnv` generates `server/src/server/env.py` (typed `ENV`, no dependencies); `config.py` reads `ENV.WEDGE_DB_PATH` instead of `os.environ`.
- **All start commands via `varlock run`** – server, tests and scripts are started with resolved, validated configuration; invalid/missing values fail at start with a clear error message instead of at runtime.
- **Leak protection as pre-commit hook** – `varlock scan --staged` detects accidentally committed secret values (classic AI agent error pattern).
- **Varlock agent skill for OpenCode** – installs rules (schema checklist, CLI usage, `--agent` flags) so that the agent handles configuration work in a schema-compliant way.
- **`WEDGE_SYNC_SECRET` as the first real sensitive variable** – the shared secret of the sync endpoint (from the `server-sync` revision) is declared `@sensitive` in the schema; dev and prod use different values.
- **Optional varlock Docker pattern** – containers get plain environment variables (self-hoster default); optionally the server container starts via `varlock run --` (Compose override from `docker-deployment`) with schema validation and log redaction. varlock remains a dev/optional tool, not a Python dependency.
- **`.gitignore`** – `!.env.schema` (ensure readability for agents/tools), ignore `.env.local`.

No **BREAKING** changes: `WEDGE_DB_PATH` remains effective as an environment variable (varlock injects it unchanged), default paths and behavior stay the same.

## Capabilities

### New Capabilities

- `e2e-tests`: Playwright E2E coverage of the change (see `specs/e2e-tests/spec.md`)

- `env-config`: declared, validated and typed project configuration via a committed `.env.schema`; values never in plaintext in the repo, validation fails early at process start, redaction of sensitive values in log output

### Modified Capabilities

None. (The `shot-store` requirement on the configurability of `WEDGE_DB_PATH` remains unaffected, since varlock continues to inject the variable as a plain environment variable.)

## Impact

- **Repo root:** `.env.schema` (new, committed), `.env.local` (new, gitignored), `.gitignore`, `README.md`, `AGENTS.md` (commands with the `varlock run --` prefix, certificate/dev commands unchanged)
- **`server/`:** `src/server/api/config.py` reads from the generated `env.py` (committed, deterministically generated); `pyproject.toml` unchanged – varlock runs as a standalone binary, does **not** become a Python dependency (convention: Python exclusively via `uv`)
- **`app/`:** no change – non-goal (see design.md): the app has no own env variables today; `@varlock/vite-integration` remains a later option
- **Dev workflow:** varlock standalone binary as a prerequisite (install via `curl -sSfL https://varlock.dev/install.sh | sh`); all `uv run`/serve commands receive the `varlock run --` prefix
- **OpenCode/OpenChamber:** no configuration of the tools themselves; they inherit a repo whose configuration surface is agent-safe (skill installed, scan hook, redaction)
- **Coordination:** `server-sync` (reads `WEDGE_SYNC_SECRET`, fail closed) and `docker-deployment` (plain-env default + optional varlock override; varlock binary from the versioned GHCR image in the server image)
