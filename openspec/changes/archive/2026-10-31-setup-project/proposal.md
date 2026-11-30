# Proposal

## Why

Greenfield project: the Wedge Game PWA (offline-first golf distance training on the iPhone, voice interaction, sync to a home server, later ML-supported target announcements) lacks any foundation – no Git repository, no app/server structure, no build setup. This package creates the shared basis on which all follow-up packages (`app-core-game`, `voice-input-whisper`, `server-sync`, `training-pipeline`, `model-inference-app`) build.

## What Changes

- Initialize Git repository including `.gitignore` (node_modules, dist, .venv, `__pycache__`, DB files, models, OS artifacts)
- Define monorepo layout: `app/` (PWA) and `server/` (FastAPI + training pipeline)
- `app/`: Vite project (vanilla JS template, no framework) with `vite-plugin-pwa`, PWA manifest and service-worker setup (precaching of the app shell)
- `server/`: uv project (Python ≥ 3.11) with FastAPI + uvicorn, package structure for `api/` and `training/`, health endpoint, prepare SQLite storage location
- `README.md` (project overview, prerequisites, dev commands) and `AGENTS.md` (structure, conventions, commands for coding agents)

## Capabilities

### New Capabilities

None – pure project setup/tooling without spec-level system behavior. The change therefore sets `skip_specs: true` in `.openspec.yaml`.

### Modified Capabilities

None.

## Impact

- Defines the complete repo structure; all follow-up changes build on it
- New external dependencies: Node.js ≥ 20 (for `app/`), uv (for `server/`), Vite, vite-plugin-pwa, FastAPI, uvicorn
- No existing code affected (greenfield)
