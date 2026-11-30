# container-deployment Specification

## Purpose
Provides app and server as a reproducible two-container deployment: one public hostname with same-origin API routing, persistent data storage and configuration via environment variables – optionally secured with varlock.

## Requirements

### Requirement: Deployment as a two-container stack

The deployment SHALL consist of two containers: a static container that serves the production build of the PWA, and a server container with the FastAPI application. A single compose command SHALL start both containers. The dev workflow (`npm run dev`, `uv run uvicorn`) remains unaffected by this.

#### Scenario: Stack starts with one command

- **WHEN** `docker compose up -d` is executed in the repo root
- **THEN** both containers run, and the app is reachable via the configured port in the browser

### Requirement: Same-origin API routing

The static container SHALL serve the PWA (incl. service worker and language models) and forward requests under `/api/*` to the server container. App and API SHALL thus be reachable under the same origin; CORS configuration is not required.

#### Scenario: Health check via the app origin

- **WHEN** `GET /api/health` is called on the port of the static container
- **THEN** the server answers with HTTP 200 and `{"status": "ok"}`, without a second origin or a CORS header being needed

#### Scenario: PWA delivery including offline assets

- **WHEN** the app is loaded via the static container
- **THEN** app shell, service worker and the precached language models are served, so that the PWA stays offline-capable

### Requirement: Persistent data storage

The SQLite database SHALL lie in a Docker volume that `WEDGE_DB_PATH` points to. Data MUST survive container restarts and container recreation. The database path remains configurable via the environment variable.

#### Scenario: Data survives container recreation

- **WHEN** data is stored in the database and the server container is recreated afterwards (`docker compose up -d --force-recreate`)
- **THEN** the stored data is still present

### Requirement: Configuration via environment variables without secrets in the image

The stack SHALL be configurable via plain environment variables (among others `WEDGE_DB_PATH`, `WEDGE_HOST`, `WEDGE_PORT`). The image and the compose files MUST NOT contain secret values; self-hosters SHALL be able to operate the stack without varlock.

#### Scenario: Self-hosting without varlock

- **WHEN** a self-hoster sets the environment variables via the compose environment and executes `docker compose up -d`
- **THEN** the stack starts without a varlock installation and uses the set values

#### Scenario: No secret in the image

- **WHEN** the built images are inspected (layers, history, file system)
- **THEN** no resolved secret value is contained

### Requirement: Optional varlock mode

A compose override SHALL optionally start the server container via `varlock run --`, so that the configuration is validated against the `.env.schema` at startup and values declared as sensitive are redacted in logs. Without the override, the stack SHALL run in plain-env mode. The varlock binary is copied from a versioned official image into the server image; the app images contain no varlock.

#### Scenario: Varlock mode validates at startup

- **WHEN** the stack is started with the varlock override and an invalid configuration
- **THEN** the start of the server container fails with a named error message, instead of running with invalid values

#### Scenario: Redaction in varlock mode

- **WHEN** the server runs in varlock mode and writes a value declared as sensitive to its standard output
- **THEN** the value appears redacted in the container logs

### Requirement: Cloudflare-ready without own TLS configuration

The stack SHALL provide exactly one public HTTP port, behind which an external TLS terminator (e.g. Cloudflare Tunnel) can be operated. The static container SHALL serve plain HTTP and enforce no automatic HTTPS redirects, so that no redirect loops arise behind a TLS terminator. The TLS/tunnel configuration itself is not part of this change.

#### Scenario: Operation behind a TLS terminator

- **WHEN** an external proxy terminates TLS and forwards requests via HTTP to the static container
- **THEN** the app is served without the container's HTTPS redirect, and no redirect loop arises
