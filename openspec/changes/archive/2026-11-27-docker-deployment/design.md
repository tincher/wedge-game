# Design

## Context

Monorepo of `app/` (Vite PWA, vanilla JS, offline-first with service worker + Vosk models) and `server/` (FastAPI via uv, today only `GET /api/health`, SQLite path via `WEDGE_DB_PATH`). The app should soon be publicly reachable via Cloudflare; multi-user is the direction, user management comes later. See proposal.md – Why.

## Goals / Non-Goals

**Goals:**
- Reproducible deployment with one command; one public hostname, same-origin API
- Persistent data storage; configuration without secrets in the image
- Optional varlock mode for agent-safe debugging (schema instead of values, redacted logs)
- Cloudflare-ready: TLS terminated externally, one HTTP port

**Non-Goals:**
- Cloudflare tunnel/DNS configuration (infrastructure still unclear; separate later step)
- Auth/multi-user (comes with the `server-sync` revision or user-management change)
- Postgres or similar as database (deliberately later; the layout must allow the switch)
- Change of the dev workflow

## Decisions

1. **Two containers (Compose) instead of a combined image.** Static container (Caddy) + server container (FastAPI). *Alternatives:* (B) app container only – rejected because the server is to become public; (C) one combined image, FastAPI serves StaticFiles – rejected because the app will soon be public with a multi-user direction: separate images allow independent rebuilds, a heavy ML backend expansion without impairing the PWA and clean later scaling. The routing disadvantage of A is removed by decision 3.

2. **Caddy as static server/proxy.** *Alternative:* nginx – equivalent, but Caddy has the smaller configuration and gentle defaults. Important behind the tunnel: configure the site as `:80` (plain HTTP) so that Caddy's automatic HTTPS produces no ACME errors or redirect loops with Cloudflare ("Always Use HTTPS").

3. **One hostname, `/api/*` proxy in the static container** instead of two hostnames (`wedge.` + `api.`). Same-origin: no CORS, one tunnel ingress rule, one public surface for later auth. The `/api/*` proxy remains for internal calls (health checks, later same-origin use); the app itself uses the explicitly configured `serverUrl` for sync/model download (default pre-filled with the Cloudflare URL, see `server-sync` revision) – no empty default, no client-side `/api` fallback. *Alternative:* two hostnames – rejected (CORS configuration, two ingress rules, app must know the API URL).

4. **Multi-stage builds.** App: Node build stage (`npm ci && npm run build`) → Caddy runtime with `dist/`. Server: uv/Python stage → lean runtime; no Node in the final image. The varlock binary is copied from the versioned `ghcr.io/dmno-dev/varlock` into the server image (no curl/Node needed; note Alpine dependencies `ca-certificates`, `libstdc++`).

5. **SQLite now, swappable later.** Database in a volume, path via `WEDGE_DB_PATH`. Server access remains behind a thin storage layer (from `server-sync`); a later Postgres switch is a contained change: new container/adapter, same API. Nothing in the Docker layout hardcodes SQLite beyond volume/configuration. *Alternative:* Postgres right away – rejected (overhead for a single-user home server; the switch stays open).

6. **Plain env as default, optional varlock mode via compose override.** Standard: `environment:` in compose, self-hosters need no varlock. Optional: `docker-compose.varlock.yml` switches the entrypoint to `varlock run -- uvicorn …` and mounts `.env.schema` + encrypted env files; validation at start, redaction of sensitive values in logs, agent debugging via the schema without secret exposure. *Alternatives (official varlock Docker patterns):* CI-only validation – rejected because agents debugging in the container would see plaintext secrets; deploy-time freeze – rejected because no varlock wrapper/redaction runs at runtime. Honest limit: the process holds the sync secret in memory (unavoidable for an inbound secret); varlock protects at rest, in logs and the agent surface. **Dev and prod use different secrets**, so that the residual risk is practically none.

7. **Cloudflare-ready, but not configured.** One HTTP port; a later tunnel points to the static container. Caddy `:80` avoids auto-HTTPS/redirect loops; real client IPs later via `trusted_proxies` (Cloudflare ranges) – relevant only with auth/rate limiting.

## Risks / Trade-offs

- [Caddy auto-HTTPS behind tunnel] → configure the site explicitly as `:80`; the docs mention the redirect loop case
- [varlock binary enlarges the server image] → accepted (a few tens of MB); versioned GHCR image, no Node
- [SQLite volume ties the layout to a file DB] → storage layer + env configuration keep the Postgres switch contained
- [Public stack without auth until the sync change] → the stack is exposed publicly only with the `server-sync` revision (shared secret); until then it runs only locally/LAN
- [Compose override drifts from the main compose] → the override contains only entrypoint/mounts; the shared configuration remains in `docker-compose.yml`

## Migration Plan

1. Build images, start `docker compose up -d` locally; check the health check via the app origin
2. Check data persistence (volume survives `--force-recreate`)
3. Test the optional varlock mode with the override (validation + redaction)
4. Later: point the Cloudflare tunnel to the static port (separate change)
5. Rollback: `docker compose down`; the dev workflow remains usable unchanged

## Open Questions

- Concrete Cloudflare infrastructure (tunnel vs. direct proxy, domain, access policies) – deliberately deferred; does not change the specs/approach/tasks of this change (one HTTP port suffices for all variants)
