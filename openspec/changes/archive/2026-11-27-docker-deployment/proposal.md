# Proposal

## Why

The app should soon be publicly reachable (Cloudflare in front of the home server). Today only a dev operation exists: `npm run dev`/`preview` for the app and `uvicorn` on `127.0.0.1` for the server – without reproducible deployment, without a persistence concept and without public reachability.

## What Changes

- **Docker Compose deployment with two containers**: Caddy serves the production build of the PWA (incl. service worker and Vosk models) and proxies `/api/*` to the FastAPI container; one public hostname, same-origin, no CORS
- **Multi-stage Dockerfiles**: Node build stage → Caddy runtime; Python/uv stage → server runtime (no Node in the final image)
- **SQLite persistence in a volume** (`WEDGE_DB_PATH` points into it); storage access remains swappable (later e.g. Postgres)
- **Configuration via plain environment variables** (compose `environment:`); no secrets in the image
- **Optional varlock mode**: a compose override switches the server entrypoint to `varlock run --` (schema validation at start, redaction of sensitive values in logs); the default remains plain env for self-hosters
- **Cloudflare-ready, but Cloudflare itself is a non-goal**: one HTTP port, TLS terminated externally (tunnel); no tunnel configuration in this change
- **No auth in this change**; nothing is built in that would block multi-user later (auth comes with the `server-sync` revision or a later user-management change)

No **BREAKING** changes; the dev workflow (`npm run dev`, `uv run uvicorn`) remains unchanged.

## Capabilities

### New Capabilities

- `e2e-tests`: Playwright E2E coverage of the change (see `specs/e2e-tests/spec.md`)

- `container-deployment`: reproducible deployment of the app and the server as two containers with same-origin API routing, persistent data storage, configuration via environment variables and optional varlock mode

### Modified Capabilities

None.

## Impact

- **New:** `app/Dockerfile`, `app/Caddyfile`, `server/Dockerfile`, `docker-compose.yml`, `docker-compose.varlock.yml`, `.dockerignore`
- **`server/`:** bind in the container to `0.0.0.0` via `WEDGE_HOST`/`WEDGE_PORT` (declaration from `varlock-env-config`); SQLite file in the volume; storage layer remains swappable
- **`app/`:** no code change – only the production build is served
- **Docs:** README/AGENTS.md (deployment commands); coordination with `varlock-env-config` (secret declaration, optional Docker pattern) and `server-sync` (public operation)
- **Dependencies:** none hard; `varlock-env-config` should declare the variables before the optional varlock mode is used
