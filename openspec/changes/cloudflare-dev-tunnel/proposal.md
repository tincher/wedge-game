# Proposal

## Why

Testing the deployed-like stack (PWA behind Caddy + FastAPI, including `multi` auth/passkeys) currently requires the real Cloudflare tunnel, a Cloudflare account/token and the production domain (`tincher.de`). For quick tests we want an ephemeral public HTTPS URL from a Cloudflare Quick Tunnel (`*.trycloudflare.com`) without touching DNS, tokens or the production tunnel – but WebAuthn and magic links need the relying-party id, origin and link base to match that random hostname, which changes on every start.

## What Changes

- **Dev tunnel service in the existing Compose file.** Add a `cloudflared-dev` service under a separate Compose profile `dev-tunnel` (single `docker-compose.yml`, no script). It runs a token-less Cloudflare Quick Tunnel against the internal static container (`http://web:80`), uses the same pinned `cloudflare/cloudflared` image, publishes no port, and logs the random `https://<name>.trycloudflare.com` URL. The default start and the production `tunnel` profile stay unchanged.
- **Request-derived auth settings for `*.trycloudflare.com` hosts.** In `multi` mode, requests whose Host is a valid single-label `*.trycloudflare.com` hostname use that hostname for WebAuthn relying-party id (`RP_ID`), origin (`https://<host>`) and magic-link base URL (`https://<host>`) instead of the configured production values. Requests on every other host keep the configured auth settings unchanged; startup validation of the multi-mode configuration remains unchanged.
- **Documentation and deployment smoke.** Document the `docker compose --profile dev-tunnel up -d` workflow (read the URL from `docker compose logs cloudflared-dev`, enter it manually as the app's server URL, passkey caveat for ephemeral hostnames). Extend the compose-model smoke test in `app/e2e/deployment.spec.js` and server tests for the host-derived auth behavior.

Out of scope: no app UI or server-URL default change (the app's prefilled `https://tincher.de` stays; the tunnel URL is entered manually in the sync settings), no production `tunnel` changes, no automatic extraction/configuration of the URL from cloudflared logs, and no passkey portability across tunnel restarts.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `container-deployment`: adds the token-less Quick Tunnel service in the `dev-tunnel` profile alongside the existing production tunnel service.
- `user-auth`: in `multi` mode, auth relying-party/origin/magic-link values derive per request from a strict `*.trycloudflare.com` Host; all other hosts keep the configured values.
- `e2e-tests`: the deployment smoke checks the `dev-tunnel` compose service/model, and server test coverage verifies the trycloudflare host-derivation and unchanged non-tunnel behavior.

## Impact

- **`docker-compose.yml`**: new `cloudflared-dev` service with profile `dev-tunnel`; existing `web`, `server`, `cloudflared` and volumes unchanged.
- **Server auth config/routes** (`server/src/server/auth/config.py`, `server/src/server/api/auth_routes.py`): per-request effective auth settings derived from a validated Host header; passkey ceremonies and magic-link delivery use them.
- **Tests**: `server/tests/test_auth_config.py` or a new auth test module for host derivation/validation; `app/e2e/deployment.spec.js` for the compose profile/service smoke.
- **Docs**: `README.md` and `AGENTS.md` dev-tunnel usage.
- **Not affected**: `.env.schema` / generated `env.py` (no new variable), `WEDGE_TUNNEL_TOKEN` and the production `tunnel` profile, app code/i18n, database schema.
