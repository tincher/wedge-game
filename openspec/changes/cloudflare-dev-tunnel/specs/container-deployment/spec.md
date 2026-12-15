# Spec Delta

## ADDED Requirements

### Requirement: Quick tunnel profile for ephemeral public tests

The stack SHALL provide a token-less Cloudflare Quick Tunnel service `cloudflared-dev` under a separate Compose profile `dev-tunnel` in the single `docker-compose.yml`. The service MUST use the pinned `cloudflare/cloudflared` image, publish no port, reach the static container via the internal service name (`http://web:80`), run without depending on `WEDGE_TUNNEL_TOKEN`, and print the random `https://*.trycloudflare.com` URL to its logs.

#### Scenario: Dev tunnel starts with profile only

- **WHEN** `docker compose --profile dev-tunnel up -d` is executed in the repo root without `WEDGE_TUNNEL_TOKEN`
- **THEN** `web`, `server` and `cloudflared-dev` run, the quick-tunnel logs contain an `https://<name>.trycloudflare.com` URL that serves the app and `/api/health`, and `cloudflared-dev` publishes no port

#### Scenario: Dev tunnel does not change default or production start

- **WHEN** `docker compose up -d` is executed without a profile and `docker compose --profile tunnel config --format json` is inspected
- **THEN** default start runs only `web` and `server`, and the production `cloudflared` service with its token requirement and profile `tunnel` is unchanged
