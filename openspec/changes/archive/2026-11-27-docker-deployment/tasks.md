# Tasks

## 1. App Image (Static + Proxy)

- [x] 1.1 Create `app/Caddyfile`: site `:80`, `root` to the build, `file_server`, `reverse_proxy /api/* server:8000`; no HTTPS redirect. Verify: Caddy configuration validates (`caddy validate`), proxy rule present
- [x] 1.2 `app/Dockerfile` (multi-stage): Node stage with `npm ci && npm run build`, Caddy runtime with `dist/` + Caddyfile. Verify: `docker build` successful; the final image contains no Node/node_modules, but `dist/sw.js` and the Vosk models

## 2. Server Image

- [x] 2.1 `server/Dockerfile` (multi-stage): uv/Python build stage (`uv sync`), lean runtime; varlock binary via `COPY --from=ghcr.io/dmno-dev/varlock:<pin>` incl. `ca-certificates`/`libstdc++`; entrypoint starts uvicorn with `WEDGE_HOST`/`WEDGE_PORT` (default in the container `0.0.0.0:8000`). Verify: build successful; container starts and `GET /api/health` responds
- [x] 2.2 Build the entrypoint so that plain env works without varlock and the varlock override only swaps entrypoint/mounts. Verify: container starts without varlock configuration just with set environment variables

## 3. Compose Stack

- [x] 3.1 `docker-compose.yml`: services `web` (app image, port mapping) and `server` (server image, volume for SQLite, `WEDGE_DB_PATH` into the volume, `environment:` for configuration); no secrets in the file. Verify: `docker compose up -d` starts both containers; `GET /api/health` via the web port responds `{"status": "ok"}`
- [x] 3.2 `docker-compose.varlock.yml` (override): entrypoint `varlock run --`, mounts for `.env.schema` + encrypted env files. Verify: starting with the override validates the configuration; an invalid value makes the server container fail with a named error message; a sensitive value appears redacted in `docker compose logs`
- [x] 3.3 `.dockerignore` (node_modules, dist, .venv, data, models, certs, .env.local, .git). Verify: build context contains no ignored files; no secret lands in the image (layer inspection)

## 4. Persistence and Configuration

- [x] 4.1 Verify volume persistence: save data, `docker compose up -d --force-recreate server`, check data. Verify: data stock unchanged
- [x] 4.2 Verify env override: set `WEDGE_DB_PATH` to another path in the volume. Verify: server uses the new path; health check green

## 5. Docs and End-to-End

- [x] 5.1 README/AGENTS.md: deployment commands (plain + varlock override), volume note, cloud-ready note (one HTTP port, TLS external, `:80` configuration against redirect loops). Verify: commands are copy-pasteable
- [x] 5.2 End-to-end: start the stack, load the PWA in the browser (service worker registered, assets from the build), check sync health via same-origin, recreate containers, check data. Verify: all steps green; dev workflow (`npm run dev`, `uv run uvicorn`) remains usable unchanged
- [x] 5.3 E2E: `app/e2e/deployment.spec.js` (Playwright against the Compose stack, `E2E_BASE_URL` to the Caddy test port, skipped via env guard when no stack is running) according to the e2e-tests spec DELTA – app shell + service worker + Vosk models from the container, offline after `setOffline(true)`, same-origin `/api/health` via Caddy, persistence across `--force-recreate`. Verify: spec green against the running stack; `npm run test:e2e` unchanged green without a stack
