# Design

## Context

Empty project directory, only `openspec/` exists. Target environments: iPhone (Safari, PWA) for the app; home server (macOS/Linux) at `http://wedge.internal` without auth for API + training. See proposal.md – Why.

## Goals / Non-Goals

**Goals:**
- Reproducible setup with two clearly separated sub-projects (`app/`, `server/`)
- One command to start each: app dev server (`npm run dev`), API server (`uv run uvicorn ...`)
- PWA foundation: installable, app shell available offline (precaching)
- Git history from the first scaffolding step

**Non-Goals:**
- Game logic, speech recognition, sync endpoints, training logic (all follow-up packages)
- CI/CD, deployment automation, reverse-proxy configuration (manual by the user)
- Auth of any kind (home network)

## Decisions

1. **Monorepo (`app/` + `server/`) instead of two repos.** Follow-up packages reach across (sync contract app ↔ server, model distribution), a shared history simplifies working through them with a smaller model. Alternative separate repos: rejected (overhead for a single-user project).

2. **Vite (vanilla template) + vite-plugin-pwa with generateSW.** Minimal bundle without a framework; Workbox precaching without own service-worker code. Alternative "entirely without build tool": rejected – manifest/service worker by hand is error-prone, and the later Whisper integration (transformers.js) needs a bundler anyway.

3. **One uv project in `server/` with packages `api/` and `training/`.** Training needs DB access and knows the export paths of the API – a shared venv avoids duplication and keeps the model contract in one place. Alternative uv workspace with two members: rejected (too complex for this project size).

4. **SQLite file under `server/data/` (gitignored), path overridable via env `WEDGE_DB_PATH`.** Models later under `server/models/` (also gitignored).

5. **Versions:** Python ≥ 3.11 (`.python-version` in the server/ project), Node ≥ 20 LTS (documented in README).

## Risks / Trade-offs

- iOS Safari PWA quirks (no automatic install prompt, possible IndexedDB eviction after long non-use) → document in README/AGENTS.md; mitigation (regular sync) is content of the follow-up packages.
- `generateSW` does not cover every caching detail (e.g. large Whisper model files later) → switch to `injectManifest` in follow-up packages if needed; the setup does not block that.
- Two toolchains (Node + uv) in the repo → clear separation of directories and commands in AGENTS.md to avoid confusion.
