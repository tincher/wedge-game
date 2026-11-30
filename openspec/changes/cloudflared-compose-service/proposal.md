## Why

The Cloudflare tunnel currently runs outside the repo: `docker ps` publishes the Caddy port on `0.0.0.0:8080`, and a `cloudflared` process is run separately (systemd or ad hoc). The public deployment thus depends on a second, hand-maintained mechanism that gets forgotten when the VM in the Proxmox guest network is set up from scratch – and the web port is reachable from every device in the guest network, although only the tunnel needs it.

## What Changes

- **`cloudflared` as third compose service**: token-based (remotely managed) tunnel with pinned image, `depends_on: web` and `restart: unless-stopped`; the service has no published port and is enabled via the compose profile `tunnel`, so that local dev operation and E2E continue unchanged without a token.
- **Ingress via the compose network instead of the host port**: The tunnel points to `http://web:80`. There is no longer a detour via `localhost:8080`.
- **`web` binds only to loopback**: `127.0.0.1:${WEDGE_HTTP_PORT}:80` instead of `0.0.0.0:${WEDGE_HTTP_PORT}:80`. Direct access for local checks and the existing `deployment.spec.js` remains possible, but the port is no longer reachable from the guest network.
- **New variable `WEDGE_TUNNEL_TOKEN`** in the `.env.schema` (`@sensitive`, no default); if it is missing, the tunnel container fails immediately with a visible cloudflared error message (`docker compose ps`: `Restarting`) instead of silently continuing without a tunnel.
- **Documentation**: README and AGENTS.md describe the three-part stack, the token workflow and the production start command with profile.

No **BREAKING** change for the dev workflow: `docker compose up -d` still starts only `web` and `server`. Public reachability is added with `docker compose --profile tunnel up -d`.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `container-deployment`: The stack comprises a third container (`cloudflared`), the web port is published only to loopback, and the tunnel ingress targets the internal service instead of a host port.
- `e2e-tests`: The deployment spec proves as a smoke step that `web` is bound exclusively to `127.0.0.1` and that the tunnel service exists in the compose model with profile `tunnel` and is configured without published ports.

## Impact

- **`docker-compose.yml`**: new service `cloudflared` (profile `tunnel`), `web` port binding to `127.0.0.1`
- **`.env.schema`**: new variable `WEDGE_TUNNEL_TOKEN` (`@sensitive`)
- **`app/e2e/deployment.spec.js`**: additional smoke scenarios (loopback binding, tunnel service in the compose model)
- **`README.md`, `AGENTS.md`**: deployment commands and tunnel token workflow
- **Not affected**: app code, server code, Caddy configuration, varlock override (the tunnel token remains a plain environment variable in both modes), dev workflow (`npm run dev`, `uv run uvicorn`)
