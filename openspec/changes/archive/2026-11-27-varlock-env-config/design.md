# Design

## Context

Today `server/src/server/api/config.py` reads `WEDGE_DB_PATH` directly from `os.environ` (default `server/data/wedge.db`); `app/vite.config.js` uses `process.env.HTTPS` as a dev flag for the HTTPS preview. There is no `.env` file, no declaration and no validation. Conventions: Python exclusively via `uv` (no manual dependencies), vanilla JS app without framework, small and focused commits. See proposal.md – Why.

## Goals / Non-Goals

**Goals:**
- A committed declaration of all project variables as a contract for people, tools and AI agents
- Validation at process start with named errors; typed access in server code without a new Python dependency
- Repo without plaintext secrets; sensitive values redacted in logs/terminal output
- Full backward compatibility for `WEDGE_DB_PATH` (default and override unchanged)

**Non-Goals:**
- App side (`app/`): the app has no own env variables today; `@varlock/vite-integration` remains a later option in case app variables are added. The preview's `HTTPS` dev flag remains plain `process.env`
- External secret providers (1Password, Vault): initially device encryption in `.env.local`; a plugin resolver can be added later without restructuring the schema
- Credential proxy for agent processes: currently no external API calls from the agent context whose keys would need protection
- Configuration of OpenCode/OpenChamber itself (model keys etc.) – see proposal.md

## Decisions

1. **Standalone binary instead of npm/uv dependency.** varlock is installed as a standalone binary (`curl -sSfL https://varlock.dev/install.sh | sh`, alternatively Homebrew). Neither `app/package.json` nor `server/pyproject.toml` receives a dependency; the `uv` convention remains untouched, and the schema lives repo-global instead of per package. *Alternative:* npm dev dependency in the app project – rejected because the schema describes project and not app configuration and the Python side would need no varlock package anyway.

2. **Schema in the repo root, Python codegen for the server.** `.env.schema` declares `WEDGE_DB_PATH` (`@type=filesystem-path`, default `server/data/wedge.db`), `WEDGE_HOST` (default `127.0.0.1`), `WEDGE_PORT` (`@type=number`, default `8000`) and `WEDGE_ENV` (`@type=enum(development, production)`); `@generatePythonEnv(path=server/src/server/env.py)` generates the typed, dependency-free env module, `config.py` reads `ENV.WEDGE_DB_PATH` in the future. *Alternative:* Pydantic settings – rejected (new dependency, no docs-on-hover, no schema file as contract).

3. **Commit the generated file.** `env.py` is regenerated on every `varlock load`/`varlock run` and committed (deterministic output, a few lines). This keeps `pytest` and CI independent of a codegen step, and the diff in review shows configuration changes explicitly. *Alternative:* gitignored generated file – rejected (extra CI effort, worse agent transparency).

4. **Values via device encryption in `.env.local`.** As long as real secrets are missing, the default case suffices (defaults from the schema, no `.env.local` needed). The first sensitive variable (e.g. ML provider key) is stored encrypted via `varlock encrypt`; `.env.local` is gitignored. *Alternative:* 1Password plugin right away – rejected (no need, could be added later additively).

5. **All start commands with the `varlock run --` prefix.** README and AGENTS.md document `varlock run -- uv run uvicorn …` as well as `varlock run -- uv run pytest`; a forgotten prefix fails with the clear varlock error message („nicht unter varlock gestartet“), not with unclear `None` values. *Alternative:* auto re-exec in the Python entry point (documented by varlock) – rejected (additional complexity, venv interpreter pitfalls on macOS).

6. **Leak protection as a plain git hook.** `varlock scan --staged` in `.git/hooks/pre-commit`; the project uses no hook manager, a simple hook suffices. The scan compares resolved secret values with the staging area.

7. **Install the agent skill project-wide.** `npx skills add dmno-dev/varlock -a opencode` installs the varlock rules (schema checklist, `--agent` flags, CLI usage) for OpenCode; documented in AGENTS.md. OpenChamber needs no varlock reference at all – it only inherits the repo.

8. **`WEDGE_SYNC_SECRET` as the first `@sensitive` variable.** The shared secret of the sync endpoint (from the `server-sync` revision) is declared in the schema (`@sensitive`, no defaults with a real value); the server reads it via the typed env module. Dev and prod use different secrets so that a leak in the dev context does not open the prod instance. *Alternative:* secret only at runtime without schema declaration – rejected (agent context and validation missing).

9. **Docker: plain env as default, optional varlock runtime mode.** Containers are configured via plain environment variables (self-hosters need no varlock); optionally a Compose override (from `docker-deployment`) switches the entrypoint to `varlock run --` – schema validation at start, redaction of sensitive values in container logs, agent debugging via the schema without secret values. The varlock binary is copied from the versioned `ghcr.io/dmno-dev/varlock` into the server image. *Alternatives (official varlock Docker patterns):* CI-only validation – rejected because agents debugging the container would see plaintext secrets; deploy-time freeze – rejected because no varlock wrapper/redaction runs at runtime. Limit: the process holds the secret in memory (unavoidable for an inbound secret); varlock protects at rest, logs and the agent surface.

## Risks / Trade-offs

- [New tool as a dev prerequisite] → one-time binary installation; without secrets the default case works immediately; AGENTS.md documents the installation next to the certificate steps
- [Developer starts without `varlock run`] → `env.py` throws an explicit varlock message on the first `ENV` access (import without side effects), naming the missing prefix
- [Drift between schema and generated `env.py`] → regeneration on every `load`/`run`; a commit that changes the schema contains the regenerated state
- [Secret scan only effective when a secret exists] → accepted; the hook takes effect automatically as soon as the first `@sensitive` variable exists
- [Hooks in `.git/hooks/` are not synchronized] → deliberately simple; documented one-liner in the README instead of a hook manager dependency

## Migration Plan

1. Create `.env.schema` with defaults that exactly match today's behavior (no behavior jump)
2. Generate and commit `env.py`; switch `config.py`; pytest green (existing tests already check DB path behavior)
3. Switch README/AGENTS.md commands to `varlock run --`; install hook and skill
4. Rollback: revert schema + `config.py` – no data relation, no migration needed

## Open Questions

- Which secret provider (device encryption vs. 1Password plugin) for the first real key of the `training-pipeline` change – can be decided when the key exists; the schema structure does not change because of it
