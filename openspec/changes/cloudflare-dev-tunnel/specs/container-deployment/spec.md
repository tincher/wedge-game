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

### Requirement: One-command dev tunnel script

The repository SHALL provide `scripts/dev-tunnel.sh` as a POSIX shell script with the subcommands `up`, `url` and `stop`, composing `docker-compose.yml` under profile `dev-tunnel`. Its commands MUST stay equivalent to the documented manual compose commands, and it MUST NOT echo `.env` secret values.

#### Scenario: Script prints the tunnel URL after start

- **WHEN** `sh scripts/dev-tunnel.sh up` is executed from the repo root with working SMTP settings in the gitignored `.env`
- **THEN** the stamped image is built, `web`, `server` and `cloudflared-dev` start, and the script waits for the quick-tunnel URL in the cloudflared logs and exits having printed the `https://<name>.trycloudflare.com` URL

#### Scenario: Missing relay warns before the build

- **WHEN** `sh scripts/dev-tunnel.sh up` is executed while the resolved configuration has `WEDGE_AUTH_MODE=multi` but no usable `WEDGE_SMTP_HOST`/`WEDGE_SMTP_FROM`
- **THEN** the script prints a warning naming the missing variables before starting the build

#### Scenario: Stop leaves the base stack running

- **WHEN** `sh scripts/dev-tunnel.sh stop` is executed
- **THEN** only `cloudflared-dev` is stopped while `web` and `server` still answer `/api/health` on the loopback port
