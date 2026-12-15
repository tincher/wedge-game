# Proposal

## Why

Testing the deployed-like stack (PWA behind Caddy + FastAPI, including `multi` auth/passkeys) currently requires the real Cloudflare tunnel, a Cloudflare account/token and the production domain (`tincher.de`). For quick tests we want an ephemeral public HTTPS URL from a Cloudflare Quick Tunnel (`*.trycloudflare.com`) without touching DNS, tokens or the production tunnel – but WebAuthn and magic links need the relying-party id, origin and link base to match that random hostname, which changes on every start.

## What Changes

- **Dev tunnel service in the existing Compose file.** Add a `cloudflared-dev` service under a separate Compose profile `dev-tunnel` in `docker-compose.yml`. It runs a token-less Cloudflare Quick Tunnel against the internal static container (`http://web:80`), uses the same pinned `cloudflare/cloudflared` image, publishes no port, and logs the random `https://<name>.trycloudflare.com` URL. The default start and the production `tunnel` profile stay unchanged.
- **Request-derived auth settings for `*.trycloudflare.com` hosts.** In `multi` mode, requests whose Host is a valid single-label `*.trycloudflare.com` hostname use that hostname for WebAuthn relying-party id (`RP_ID`), origin (`https://<host>`) and magic-link base URL (`https://<host>`) instead of the configured production values. Requests on every other host keep the configured auth settings unchanged; startup validation of the multi-mode configuration remains unchanged.
- **Real-inbox auth tests via the existing SMTP surface.** The dev-tunnel start uses the same compose `server` service, which already receives SMTP settings from the gitignored root `.env` (`env_file`): with the operator's relay credentials there, magic links sent through the tunnel flow arrive in the real phone inbox – no mail catcher, no fake sink, no server or `.env.schema` changes.
- **One-command phone-test workflow for agents.** Add `scripts/dev-tunnel.sh` with `up` (stamped build + stack start, waits for and prints the tunnel URL), `url` and `stop`. Define the wanted behavior in `AGENTS.md`: when handing over work for testing on the phone, the agent starts the dev tunnel from the worktree and names the printed URL in the handover, alongside the existing worktree-path convention.
- **Documentation and deployment smoke.** Document the dev-tunnel workflow (script start, URL from `docker compose logs cloudflared-dev`, manual server-URL entry in the app, real-inbox magic links, passkey caveat for ephemeral hostnames, one stack per machine because of the fixed compose project name). Extend the compose-model smoke test in `app/e2e/deployment.spec.js` and server tests for the host-derived auth behavior.

Out of scope: no app UI or server-URL default change (the app's prefilled `https://tincher.de` stays; the tunnel URL is entered manually in the sync settings), no production `tunnel` changes, no cloudflared-log scraping beyond printing the URL and no automatic configuration of the app, no dev mail catcher or console sink, and no passkey portability across tunnel restarts.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `container-deployment`: adds the token-less Quick Tunnel service in the `dev-tunnel` profile alongside the existing production tunnel service, and a one-command dev-tunnel script.
- `user-auth`: in `multi` mode, auth relying-party/origin/magic-link values derive per request from a strict `*.trycloudflare.com` Host; all other hosts keep the configured values.
- `e2e-tests`: the deployment smoke checks the `dev-tunnel` compose service/model, and server test coverage verifies the trycloudflare host-derivation and unchanged non-tunnel behavior.

## Impact

- **`docker-compose.yml`**: new `cloudflared-dev` service with profile `dev-tunnel`; existing `web`, `server`, `cloudflared`, the `env_file: .env` SMTP surface and volumes unchanged.
- **`scripts/dev-tunnel.sh`** (new): POSIX-sh helper with `up`/`url`/`stop`, building via `scripts/docker-build.sh` and composing with the single file and the `dev-tunnel` profile.
- **Server auth config/routes** (`server/src/server/auth/config.py`, `server/src/server/api/auth_routes.py`): per-request effective auth settings derived from a validated Host header; passkey ceremonies and magic-link delivery use them. Mail code (`server/src/server/auth/mail.py`) is unchanged.
- **Tests**: `server/tests/test_auth_config.py` or a new auth test module for host derivation/validation; `app/e2e/deployment.spec.js` for the compose-profile/service smoke.
- **Docs**: `README.md` and `AGENTS.md` dev-tunnel usage, including the agent-handover workflow (URL named in every handover for phone tests).
- **Not affected**: `.env.schema` / generated `env.py` (no new variable), `WEDGE_TUNNEL_TOKEN` and the production `tunnel` profile, app code/i18n, database schema.
