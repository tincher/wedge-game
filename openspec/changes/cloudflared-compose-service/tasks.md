## 1. Configuration

- [x] 1.1 Declare `WEDGE_TUNNEL_TOKEN` in `.env.schema`: `@sensitive`, empty default, description (token of the remotely managed Cloudflare tunnel; if it is missing, the tunnel container does not start). Verify: `varlock load` parses the schema without errors, and the file contains no value
- [x] 1.2 `docker-compose.yml`: service `cloudflared` with profile `tunnel`, pinned `cloudflare/cloudflared` tag (chosen: `2026.11.2`, current stable tag on 2026-11-29), `TUNNEL_TOKEN` from the environment, `command: tunnel --no-autoupdate run`, `depends_on: web`, `restart: unless-stopped` and without `ports`. Verify: `docker compose --profile tunnel config` renders the service; `docker compose config` without profile does not list it as an active start
- [x] 1.3 Change the `web` port binding in `docker-compose.yml` to `127.0.0.1:${WEDGE_HTTP_PORT:-8080}:80`. Verify: `docker compose config` shows only the loopback binding; `curl http://localhost:8080/api/health` still answers, access via the host's LAN address does not

## 2. E2E smoke

- [x] 2.1 Extend `app/e2e/deployment.spec.js` with the smoke scenarios: read `docker compose --profile tunnel config --format json` and check loopback binding, profile, pinned tag, missing `ports` as well as the ingress to `http://web:80`; run the runtime scenario (container `running`, no published ports) only with the token set, otherwise `test.skip`. Verify: `E2E_BASE_URL=http://localhost:8080 npx playwright test e2e/deployment.spec.js` green against the started stack
- [x] 2.2 Ensure that the spec is still skipped entirely without `E2E_BASE_URL`. Verify: `cd app && npm run test:e2e` green (0 failures), deployment spec skipped

## 3. Documentation

- [x] 3.1 Update README (Deployment section) and AGENTS.md: three-part stack, `docker compose --profile tunnel up -d` as production command, `WEDGE_TUNNEL_TOKEN` in the gitignored `.env`, loopback binding of the web port and the note that a host-wide `cloudflared` service must be disabled. Verify: commands are copy-pasteable and name the profile variant
- [x] 3.2 Document the target state of the dashboard ingress rule in README (public hostname → `http://web:80`) as well as the check via `docker compose ps` and the connector status in the Zero Trust dashboard. Verify: a reader can set up the tunnel without follow-up questions

## 4. Acceptance

- [ ] 4.1 End-to-end on the target VM: set `WEDGE_TUNNEL_TOKEN` in `.env`, `sh scripts/docker-build.sh && docker compose --profile tunnel up -d`, then load the public hostname. Verify: app shell and `/api/health` reachable via the public host, the Cloudflare dashboard shows exactly one healthy connector, and from a second device in the guest network the host's web port is not reachable
- [ ] 4.2 Check rollback: `docker compose --profile tunnel down` stops the tunnel, `web` and `server` continue running unchanged. Verify: local `curl http://localhost:8080/api/health` stays green while the public hostname no longer answers

## 5. Open (target VM)

- Acceptance 4.1/4.2 needs the production VM with a real Cloudflare token and a
  public hostname; it cannot be executed in the repo. The deployment smoke
  (`app/e2e/deployment.spec.js`) covers the repo-side assurances.
