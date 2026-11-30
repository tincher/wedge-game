## Context

The compose stack runs in the Proxmox guest network and currently consists of `web` (Caddy, `app/Caddyfile`, `:80`) and `server` (FastAPI). `docker ps` shows `0.0.0.0:8080->80/tcp`; the tunnel runs outside the repo. See proposal.md – Why. The varlock override only swaps the server entrypoint and remains untouched by this change.

## Goals / Non-Goals

**Goals:**

- The tunnel is part of the same compose model as the app and starts with one command.
- No port of the stack is reachable from the guest network; the only host binding is loopback.
- Local dev operation and the existing E2E suite work unchanged without a tunnel token.
- No secret value in the repo or in an image.

**Non-Goals:**

- Cloudflare DNS, public hostname and edge settings (WAF, rate limits, Access) – these stay in the dashboard.
- Automatic token rotation or secret management via varlock.
- A healthcheck for the tunnel container (see Decisions 6).

## Decisions

1. **Token-based, remotely managed tunnel instead of a local `config.yml` with credentials JSON.** The container only receives a token; ingress rules live in the Cloudflare dashboard. *Alternative:* locally managed tunnel with `config.yml` + `credentials.json` in the mount – easier to version, but puts a long-lived credentials file on the VM and needs an additional mount. The token is the smaller attack surface and can be rotated in one command. Price: The ingress rule (`hostname → http://web:80`) is not versioned in the repo; README documents it as the target state.

2. **Compose profile `tunnel` instead of a mandatory variable or permanent operation.** *Alternatives:* (a) `${WEDGE_TUNNEL_TOKEN:?}` – fails without a token and thereby breaks `docker compose up -d`, the E2E suite and every local start; (b) always start the service – without a token a restart loop with misleading logs arises. The profile keeps the default start unchanged and turns public operation into a deliberate, one-flag decision (`docker compose --profile tunnel up -d`).

3. **Ingress to `http://web:80` via the compose network instead of the host port.** The tunnel does not become dependent on the published port number; a port change in `WEDGE_HTTP_PORT` does not affect the tunnel. In addition, the need to publish the port in the guest network at all disappears.

4. **`web` binds only to `127.0.0.1`.** Keeps `curl http://localhost:8080/api/health` and `E2E_BASE_URL=http://localhost:8080` unchanged, but removes reachability from the guest network. *Trade-off:* Direct access from another device in the guest network no longer works – intended; for ad-hoc tests an SSH port forward over Tailscale serves.

5. **Pinned `cloudflare/cloudflared` image, no `latest`.** Matches the existing convention (`caddy:2.10-alpine`, `python:3.13-alpine`, `ghcr.io/dmno-dev/varlock:1.25.0`). The concrete version is chosen from the current stable tag during implementation and recorded in the task.

6. **No healthcheck for `cloudflared`.** The official image brings no reliable shell/HTTP tooling guarantee, and `/ready` requires an additional metrics listener. Instead, `restart: unless-stopped`, `depends_on: web` and the connector status in the Cloudflare dashboard carry the operational safety.

7. **Token via environment variable to `cloudflared`, not via `--token` argument.** An argument appears in the process list (`docker inspect`, `ps`) and in compose logs; the environment variable `TUNNEL_TOKEN` is the way documented by Cloudflare for the container. If the pinned version does not read the variable, the implementation falls back to `--token ${WEDGE_TUNNEL_TOKEN}` – then the entry in `docker inspect` remains as a deliberate, documented limit.

8. **E2E checks the compose model, not the tunnel connection.** `deployment.spec.js` reads `docker compose --profile tunnel config --format json`; that is deterministic without Cloudflare credentials and proves the actual assurance (loopback binding, profile, no port, internal ingress). A live connection would remain dependent on external factors and would be worthless as a test.

9. **Loosely interpolated token instead of mandatory interpolation (`:?`).** `cloudflare/cloudflared` is based on distroless (no shell, thus no guard script), and compose evaluates `${WEDGE_TUNNEL_TOKEN:?…}` on load for **all** services, also for inactive profiles – the start without profile and the E2E suite would fail on it. The token is therefore passed as `${WEDGE_TUNNEL_TOKEN:-}`; if it is missing, cloudflared aborts immediately with exit 255 and the usage error, `docker compose ps` shows `Restarting`. That is visible but – unlike a compose mandatory variable – does not name the variable name; README and this design name the limit. A later switch to a local `config.yml` would not improve anything here.

## Risks / Trade-offs

- [Ingress rules are not versioned in the repo] → README names the target state (`hostname → http://web:80`); a later switch to a local `config.yml` is its own, small change.
- [`docker compose up -d` without profile delivers no public reachability] → The start command is in README/AGENTS.md; `docker compose ps` immediately shows whether the tunnel runs.
- [Loopback binding breaks direct LAN access] → Intended; SSH port forward over Tailscale as documented way out.
- [Token is readable by anyone with Docker/root access on the VM] → Unavoidable with a runtime secret; the VM is a single-purpose host without further workloads.
- [Pinned tunnel version becomes outdated] → Document the version in the task; the update is a one-line bump plus `docker compose --profile tunnel up -d`.

## Migration Plan

1. Write `WEDGE_TUNNEL_TOKEN` into the gitignored `.env` on the VM.
2. `sh scripts/docker-build.sh && docker compose --profile tunnel up -d`.
3. Check: `docker compose ps` (three containers), the Cloudflare dashboard shows a healthy connector, the public hostname serves the app.
4. Disable the old host-wide `cloudflared` service (`systemctl disable --now cloudflared`), so that two connectors do not serve the same tunnel.
5. Rollback: `docker compose --profile tunnel down`, re-enable the old service; `web` and `server` continue running unchanged.

## Open Questions

- Concrete public hostname and path rules in the dashboard – do not change the specs.
- Pinned `cloudflared` tag at implementation: `2026.11.2` (current stable tag on 2026-11-29). Update is a one-line bump plus `docker compose --profile tunnel up -d`.
