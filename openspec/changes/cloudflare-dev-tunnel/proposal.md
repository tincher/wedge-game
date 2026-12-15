# Proposal

## Why

Testing the deployed-like stack (PWA behind Caddy + FastAPI, including `multi` auth/passkeys) currently requires the real Cloudflare tunnel, a Cloudflare account/token and the production domain (`tincher.de`). For quick tests we want an ephemeral public HTTPS URL from a Cloudflare Quick Tunnel (`*.trycloudflare.com`) without touching DNS, tokens or the production tunnel – but WebAuthn and magic links need the relying-party id, origin and link base to match that random hostname, which changes on every start.

## What Changes

- **Dev tunnel service in the existing Compose file.** Add a `cloudflared-dev` service under a separate Compose profile `dev-tunnel` in `docker-compose.yml`. It runs a token-less Cloudflare Quick Tunnel against the internal static container (`http://web:80`), uses the same pinned `cloudflare/cloudflared` image, publishes no port, and logs the random `https://<name>.trycloudflare.com` URL. The default start and the production `tunnel` profile stay unchanged.
- **Request-derived auth settings for `*.trycloudflare.com` hosts.** In `multi` mode, requests whose Host is a valid single-label `*.trycloudflare.com` hostname use that hostname for WebAuthn relying-party id (`RP_ID`), origin (`https://<host>`) and magic-link base URL (`https://<host>`) instead of the configured production values. Requests on every other host keep the configured auth settings unchanged; startup validation of the multi-mode configuration remains unchanged.
- **Credential-free dev mail catcher.** Add `docker-compose.dev-tunnel.yml` (a dev-only file used solely by the dev-tunnel start path) with a pinned `mailpit` service under the same `dev-tunnel` profile: unauthenticated SMTP on the compose network (the server's `mail.py` logs in only when username *and* password are set) plus a web UI bound to loopback only. The override file sets literal `WEDGE_SMTP_HOST`/`PORT`/`FROM` values on the server for that start path, so multi-mode auth testing needs **no SMTP credentials**. Default and production starts never read the file and keep their `.env` SMTP.
- **One-command phone-test workflow for agents.** Add `scripts/dev-tunnel.sh` with `up` (stamped build + stack start, waits for and prints the tunnel URL), `url`, `mail` (prints the latest magic-link URL from the catcher via the loopback Mailpit API) and `stop`. Define the wanted behavior in `AGENTS.md`: when handing over work for testing on the phone, the agent starts the dev tunnel from the worktree and names the printed URL in the handover, alongside the existing worktree-path convention.
- **Documentation and deployment smoke.** Document the dev-tunnel workflow (script start, URL from `docker compose logs cloudflared-dev`, manual server-URL entry in the app, passkey caveat for ephemeral hostnames, one stack per machine because of the fixed compose project name). Extend the compose-model smoke test in `app/e2e/deployment.spec.js` and server tests for the host-derived auth behavior.

Out of scope: no app UI or server-URL default change (the app's prefilled `https://tincher.de` stays; the tunnel URL is entered manually in the sync settings), no production `tunnel` changes, no cloudflared-log scraping beyond printing the URL and no automatic configuration of the app, and no passkey portability across tunnel restarts.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `container-deployment`: adds the token-less Quick Tunnel service and the `mailpit` dev mail catcher in the `dev-tunnel` profile (main file plus dev-only override file), alongside the existing production tunnel service, and a one-command dev-tunnel script.
- `user-auth`: in `multi` mode, auth relying-party/origin/magic-link values derive per request from a strict `*.trycloudflare.com` Host; all other hosts keep the configured values.
- `e2e-tests`: the deployment smoke checks the `dev-tunnel` compose service/model, and server test coverage verifies the trycloudflare host-derivation and unchanged non-tunnel behavior.

## Impact

- **`docker-compose.yml`**: new `cloudflared-dev` service with profile `dev-tunnel`; existing `web`, `server`, `cloudflared` and volumes unchanged.
- **`docker-compose.dev-tunnel.yml`** (new, dev-only): `mailpit` service under profile `dev-tunnel` (pinned tag, UI loopback-bound only) and literal SMTP overrides on the server; never read by default or production starts.
- **`scripts/dev-tunnel.sh`** (new): POSIX-sh helper with `up`/`url`/`mail`/`stop`, building via `scripts/docker-build.sh` and composing with both files and the `dev-tunnel` profile.
- **Server auth config/routes** (`server/src/server/auth/config.py`, `server/src/server/api/auth_routes.py`): per-request effective auth settings derived from a validated Host header; passkey ceremonies and magic-link delivery use them. Mail code (`server/src/server/auth/mail.py`) is unchanged – unauthenticated relays already work.
- **Tests**: `server/tests/test_auth_config.py` or a new auth test module for host derivation/validation; `app/e2e/deployment.spec.js` for the compose-profile/service smoke.
- **Docs**: `README.md` and `AGENTS.md` dev-tunnel usage, including the agent-handover workflow (URL named in every handover for phone tests).
- **Not affected**: `.env.schema` / generated `env.py` (no new variable), `WEDGE_TUNNEL_TOKEN` and the production `tunnel` profile, app code/i18n, database schema.
