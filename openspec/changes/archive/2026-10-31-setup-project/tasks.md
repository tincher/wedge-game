# Tasks

## 1. Git & Basis

- [x] 1.1 Run `git init` and create `.gitignore` with entries for `node_modules/`, `dist/`, `.venv/`, `__pycache__/`, `*.pyc`, `server/data/`, `server/models/`, `.DS_Store`. Verify: `git status` runs without errors, `git check-ignore node_modules server/data` matches
- [x] 1.2 Create the first commit `chore: initial project setup`. Verify: `git log --oneline` shows exactly this commit

## 2. App Scaffold (app/)

- [x] 2.1 Create Vite project with vanilla template in `app/` (`npm create vite@latest app -- --template vanilla`). Verify: `npm install && npm run dev` starts and is reachable in the browser
- [x] 2.2 Install `vite-plugin-pwa` and configure it in `vite.config.js`: `generateSW` strategy, manifest (name "Wedge Game", `display: standalone`, theme color, icon placeholder 192/512). Verify: `npm run build` produces `dist/` with `sw.js` and `manifest.webmanifest`
- [x] 2.3 Clean up `index.html` as app shell: container element for views, `lang="de"`, viewport meta, noscript notice. Verify: `npm run build && npm run preview` shows the shell
- [x] 2.4 Install the app in Safari on the iPhone via "Add to Home Screen" and open it once offline (airplane mode). Verify: app shell loads without network

## 3. Server Scaffold (server/)

- [x] 3.1 Create uv project in `server/` (`uv init --package`), pin Python ≥ 3.11 (`.python-version`). Verify: `uv sync` runs without errors
- [x] 3.2 Add dependencies: `uv add fastapi "uvicorn[standard]"`. Verify: `uv lock` updated, `uv sync` ok
- [x] 3.3 Create package structure: `src/<package>/api/` (FastAPI app factory) and `src/<package>/training/` (empty package with a short README file as placeholder). Verify: `uv run python -c "from <package>.api import create_app"` without errors
- [x] 3.4 Implement health endpoint `GET /api/health` → `{"status": "ok"}`. Verify: start server via `uv run uvicorn ... --factory`, `curl http://localhost:8000/api/health` returns 200 with the JSON
- [x] 3.5 Create directories `server/data/` and `server/models/` (with `.gitkeep`), wire the database path convention `WEDGE_DB_PATH` (default `server/data/wedge.db`) into the API configuration. Verify: env override readable via a small Python call

## 4. Documentation

- [x] 4.1 `README.md` in the root: project overview (Wedge Game, offline PWA + home server), prerequisites (Node ≥ 20, uv), dev commands for `app/` and `server/`. Verify: every documented command run once
- [x] 4.2 `AGENTS.md` in the root: repo layout, conventions (no framework in app/, Python exclusively via uv, small commits), OpenSpec workflow note. Verify: file is in the root and describes the actual structure

## Workflow follow-up

- After completing all tasks: archive the change (`/opsx-archive`) and verify the result.
