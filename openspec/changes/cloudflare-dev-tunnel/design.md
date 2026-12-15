# Design

## Context

See `proposal.md` – Why. Today `docker-compose.yml` has `web` (Caddy → `server:8000`, `app/Caddyfile`) and `server`, plus the token-based production tunnel `cloudflared` under profile `tunnel`. The server resolves `AuthSettings` once at startup (`server/src/server/auth/config.py`), stores them on `app.state.auth_settings` and the `/api/auth/*` routes read them per request through `_multi_settings(request)` (`server/src/server/api/auth_routes.py`). In `multi` mode the WebAuthn relying-party id/origin and the magic-link base URL are fixed configuration values, which cannot match a random `https://<name>.trycloudflare.com` hostname.

## Goals / Non-Goals

**Goals:**

- One Compose-only quick-tunnel service in the existing `docker-compose.yml` under profile `dev-tunnel`, reachable without a Cloudflare account, token or domain.
- Full `multi` auth flow (magic link and passkey registration/assertion) works through the random `*.trycloudflare.com` hostname without per-run URL configuration or restarting the server.
- Default start and the existing production `tunnel` profile are untouched.

**Non-Goals:**

- Automatically reading the tunnel URL from container logs or reconfiguring/restarting the server.
- A new `.env.schema` variable or a production opt-in toggle (decision 2).
- Passkey portability across tunnel restarts or across the tunnel host and the production domain.
- Extracting the URL automatically into the app's sync settings; the app keeps its `https://tincher.de` prefill and the tunnel URL is entered manually.

## Decisions

1. **Single compose file with profile `dev-tunnel` and service `cloudflared-dev`.** The service uses the same pinned `cloudflare/cloudflared` image, no `TUNNEL_TOKEN`, `command: tunnel --no-autoupdate --url http://web:80`, `depends_on: web`, `restart: unless-stopped`, no `ports` and label `wedge.tunnel.ingress: "http://web:80"` for consistency. It has no profile `tunnel`, so `docker compose --profile dev-tunnel up -d` enables it while default and production starts stay unchanged. A separate override file or helper script was rejected as unnecessary; the operator reads the emitted `https://<name>.trycloudflare.com` URL from `docker compose logs cloudflared-dev`. *Trade-off:* restarting the tunnel can produce a new URL; logs must be read again.

2. **Auto-trust only strict single-label `*.trycloudflare.com` Host headers in `multi` mode.** A helper in `auth/config.py` derives effective `AuthSettings` per request: it takes the `Host` header, lower-cases it and accepts only `<one dns label>.trycloudflare.com` (label 1–63 chars, alphanumerics and inner hyphens, no further dots, no port). For a valid match it replaces only `rp_id` with the hostname, `origin` with `https://<hostname>` and `magic_link_url` with `https://<hostname>`; mode, SMTP, token TTL, registration policy, rate limit and legacy email stay from the startup configuration. Every other host (including `trycloudflare.com` itself, nested labels and suffix lookalikes) returns the configured settings unchanged. *Alternatives:* an override file or a helper container with Docker-socket access (more moving parts, conflicts with the Compose-only request); a new explicit flag (user chose automatic trust for quick tests). *Trade-off:* this widens auth behavior for requests with a spoofed tunnel-like Host header even on a production deployment (see Risks).

3. **Apply derived settings only where auth URLs/ceremonies are built.** `_multi_settings(request)` uses the effective settings, so magic-link initiation, passkey options and passkey verification all see the tunnel origin; `/api/auth/mode`, logout and data endpoints stay unchanged. Startup validation of `multi` mode remains unchanged: a test instance still supplies required values (placeholders suffice for the three URL/identity fields because tunnel requests override them) and working SMTP for magic links. The configured values stay the fail-closed production path.

4. **Host propagation through Caddy.** Derivation uses the incoming `Host` header at FastAPI. Caddy's `reverse_proxy` normally preserves the client Host; the implementation verifies this on a running stack and, if the pinned Caddy version does not, keeps it by setting `header_up Host {http.request.host}` in the `/api/*` handler. Cloudflare Quick Tunnel forwards the public hostname as Host.

5. **Smoke tests on the compose model; server tests on HTTP behavior.** No live Cloudflare connection is required in tests. `app/e2e/deployment.spec.js` inspects `docker compose --profile dev-tunnel config --format json` (and the profile/service lists) for `cloudflared-dev`; `server/tests/test_dev_tunnel_auth.py` tests `effective` auth derivation and the auth endpoints with `Host: <name>.trycloudflare.com` versus configured/other/lookalike hosts, including magic-link base and WebAuthn options.

6. **No database or schema change.** Credentials registered under a tunnel hostname are stored normally; because WebAuthn binds them to that relying-party id, they stop working after the tunnel hostname changes. Magic link remains the recovery path, and a new passkey can be registered each run. This is documented as a test limitation.

## Risks / Trade-offs

- [Host-header spoofing can influence magic-link URLs/passkey RP IDs when a request carries a `*.trycloudflare.com` Host] → Strict suffix/label validation, active only in `multi` mode and only for the three URL/identity fields; production hosts keep configured values. If this becomes unacceptable, a follow-up explicit config flag can gate it off; the user requested the automatic-trust variant for quick tests.
- [Tunnel URL changes on restart] → URL is read from `docker compose logs cloudflared-dev`; old passkeys bound to the previous hostname stop working (documented), magic link re-registration works.
- [Passkeys registered on the tunnel do not work on `tincher.de` and vice versa] → Expected WebAuthn origin behavior; document clearly and use magic link to recover/test.
- [Caddy or cloudflared could rewrite Host] → Verified on the running stack; Caddy `header_up Host` is the documented fallback.
- [Dev tunnel exposes the local stack publicly without authentication in front of it] → Only started explicitly via profile `dev-tunnel`; app auth still protects data; stop with `docker compose stop cloudflared-dev` after testing.

## Migration Plan

1. Build and start the stack: `sh scripts/docker-build.sh && docker compose --profile dev-tunnel up -d`.
2. Read the public URL from `docker compose logs cloudflared-dev`, open it, and enter it as the server URL in the app's sync settings (multi config + SMTP needed for auth testing; placeholders are fine for `WEDGE_AUTH_RP_ID`/`ORIGIN`/`MAGIC_LINK_URL` because tunnel requests derive them).
3. Test app, sync, magic link and passkey flows on the tunnel host.
4. Rollback: `docker compose stop cloudflared-dev`; `web` and `server` keep running, default/production starts are unaffected.
