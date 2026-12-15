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

### Requirement: Credential-free dev mail catcher for multi-auth tests

The dev-tunnel start path SHALL provide an unauthenticated `mailpit` mail catcher under profile `dev-tunnel` in the dev-only file `docker-compose.dev-tunnel.yml`, whose `server.environment` entries carry the literal dev SMTP host, port and sender. The catcher's submission port MUST stay unpublished, its UI loopback-only, the image tag pinned, and the file MUST be absent from default and production starts without server-code or `.env.schema` changes.

#### Scenario: Multi auth test needs no SMTP credentials

- **WHEN** the stack is started with `docker compose -f docker-compose.yml -f docker-compose.dev-tunnel.yml --profile dev-tunnel up -d` and no SMTP settings exist in `.env`
- **THEN** the server starts in `multi` mode, `POST /api/auth/magic-link` returns 202, and the message appears in the mail catcher reachable only via loopback

#### Scenario: Catcher stays out of default and production models

- **WHEN** `docker compose config --format json` and `docker compose --profile tunnel config --format json` are inspected without the dev override file
- **THEN** no `mailpit` service exists and the server environment contains none of the literal dev SMTP values

### Requirement: One-command dev tunnel script

The repository SHALL provide `scripts/dev-tunnel.sh` as a POSIX shell script with the subcommands `up`, `url`, `mail` and `stop`, composing `docker-compose.yml` together with `docker-compose.dev-tunnel.yml` under profile `dev-tunnel`. Its commands MUST stay equivalent to the documented manual compose commands.

#### Scenario: Script prints the tunnel URL after start

- **WHEN** `sh scripts/dev-tunnel.sh up` is executed from the repo root
- **THEN** the stamped image is built, the stack with `cloudflared-dev` and `mailpit` starts, and the script waits for the quick-tunnel URL in the container logs and prints the `https://<name>.trycloudflare.com` URL

#### Scenario: Mail subcommand yields the newest magic link

- **WHEN** a magic-link request was handled by the started stack and `sh scripts/dev-tunnel.sh mail` is executed
- **THEN** the script prints the latest catcher message's full link starting with `https://<name>.trycloudflare.com#verify=`

#### Scenario: Stop leaves the base stack running

- **WHEN** `sh scripts/dev-tunnel.sh stop` is executed
- **THEN** `cloudflared-dev` and `mailpit` are stopped while `web` and `server` still answer `/api/health` on the loopback port
