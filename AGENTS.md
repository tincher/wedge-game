# Agent Guidance: Wedge Game

## Project overview

Wedge Game is an offline-first Progressive Web App (PWA) for golf distance training on the iPhone. The app works fully locally; optionally it synchronizes to its own server (default URL `https://tincher.de`, sync off by default). The FastAPI server under `server/` accepts the sync data, the ML training pipeline is still a placeholder. ML-guided target announcements are planned for later phases.

## Repo layout

```
.
├── app/                    # Vite PWA (vanilla JS, no framework)
│   ├── index.html          # app shell (language set at runtime, viewport, noscript)
│   ├── vite.config.js      # vite-plugin-pwa (generateSW), HTTPS via certs/
│   ├── certs/              # local TLS certificates (gitignored)
│   ├── public/             # icons, manifest assets
│   └── src/                # app source code
├── server/                 # FastAPI + training pipeline (Python via uv)
│   ├── src/server/api/     # FastAPI app factory and endpoints
│   ├── src/server/training/# placeholder for ML training
│   ├── data/               # SQLite database (gitignored)
│   ├── models/             # ML models (gitignored)
│   └── pyproject.toml      # uv project, Python ≥ 3.11
├── openspec/               # OpenSpec planning artifacts
├── README.md               # project overview and dev commands
└── .gitignore              # node_modules, dist, .venv, data, models, …
```

## Conventions

- **App:** No JS framework in `app/`. Vanilla JS with Vite. The single exception is `i18next` (i18n only, see below); views stay framework-free.
- **i18n:** Every visible text (screens, buttons, hints, status messages, aria labels, boot shell) comes from the catalogs `app/src/i18n/locales/{de,en}.json`; the i18next instance with `language`/`t()` lives in `app/src/i18n/index.js`, formats in `app/src/i18n/format.js`. The views are split under `app/src/ui/` (`configIndexView`, `configUnitView`, `configVoiceView`, `configDataView`, `configSyncView`, `configBagView`, `sessionView`, `sessionsView`, `setupView`, `statsView`, `app*.js`) – new strings go into whichever module renders them, never into a resurrected monolithic view. **Error and diagnostic messages are always English**, even in the German UI: they live exclusively in `app/src/i18n/locales/errors.json` (an `errors` tree merged into both language resources at init) – never also in `de.json`/`en.json`; buttons/labels of the error surfaces stay localized. A structure test (`app/src/i18n/index.test.js`) enforces identical English text in `de` and `en` and rejects German markers in the error catalog. Put new localized strings into **both** catalogs (plural `_one`/`_other`); the parity test (`app/src/i18n/index.test.js`, runs in `npm test`) enforces equal key sets, missing keys fall back to English at runtime; this also holds for success, status and hint texts. New language: JSON catalog plus an entry in `SUPPORTED_LANGUAGES`. User data is never translated; CSV export and server errors stay English (`server-message-localization`), voice grammar belongs to `voice-multilingual-models`. The E2E suite pins German via `app/e2e/helpers/lang.js` (auto fixture) and checks English error texts in this German UI; `app/e2e/i18n.spec.js` covers the switch and formats. Boot copy in `app/public/boot.js` is an embedded copy (classic script without imports) checked against the catalogs by a drift test; the watchdog error surface is English there too.
- **Server:** Python exclusively via `uv`. No manual `pip install` or system-wide Python packages.
- **Configuration:** All project variables live in the committed `.env.schema` (type, default, description, `@sensitive`); declare new variables there before code reads them. Server/test/script processes run via `varlock run --` so that the configuration arrives validated and typed. In the host workflow, sensitive values are encrypted in `.env.local`; in the Docker override the mounted `.env.local` is plaintext because containers have no encryption backend. Details see "Configuration (varlock)".
- **Database:** Path overridable via `WEDGE_DB_PATH`; the default is `server/data/wedge.db` (declared in `.env.schema`).
- **Commits:** Small and focused. One commit per substantive step.
- **Publishing:** Agents **cannot push and must never push or attempt to push**: the sandbox denies `git push` (`git-remote-http` cannot be executed) **on purpose**, and agents must not try it either – no `git push`, no workaround via alternative remotes, protocols, tools or `bundle`/`format-patch` handovers, no other way to move commits off this machine. Commit on the session's branch, then **ask for the push**: the push is done exclusively by the user from their own terminal (`git -C /home/joel/projects/wedge_game push origin <branch>` – the main checkout shares refs with every worktree), or after the user explicitly grants push capability via nono (`--allow` restart or a promoted profile) and the agent then runs the push.
- **Privacy notice:** The repo is public and self-hosted by others, so the in-app privacy notice (`#/datenschutz`, `app/src/ui/privacyView.js`) is a template: controller name, street, postal code, city, country, contact email and revision month come from runtime `WEDGE_LEGAL_*` server variables (host `.env`/`.env.local`, never committed and never baked into the image; the server serves them unauthenticated at `GET /api/legal-config`, the app fetches at boot and caches them in `localStorage` for offline; `scripts/check-legal-config.sh` guards `server/entrypoint.sh` at container startup; dev/tests show localized placeholders). Pull-only self-hosters set the values in `.env` and recreate the server — no rebuild. Never replace the placeholders in the catalogs with real personal data. Self-hosters with different infrastructure must fork and adapt the deployment-specific sections 7–8 (processors/hosting) in `app/src/i18n/locales/{de,en}.json`; the notice is not legal advice. The log-rotation block for the server container lives in both `docker-compose.yml` and `docker-compose.pull.yml` so the notice stays truthful in both deployment modes. For manual UI/phone tests via the dev tunnel in a worktree without `WEDGE_LEGAL_*`, creating a gitignored `.env` containing `WEDGE_ALLOW_LEGAL_PLACEHOLDERS=1` is explicitly permitted (deliberate placeholder template instead of real values); real deployments still require actual `WEDGE_LEGAL_*` values.
- **Handover for testing:** Testing happens on a **different machine**, not in the session worktree. Every handover of finished work therefore names the **branch** and asks for the push (see "Publishing"); on the test machine fetch the branch from origin (`git clone -b <branch> http://192.168.178.40:3000/tincher/wedge_game`, or `git fetch && git checkout <branch>` in an existing clone), then `cd app && npm install && npm run dev` (or `npm run preview:https` for iPhone tests with `app/certs/` copied in). Never copy worktree directories – especially not `node_modules/` – to the test machine: copied symlinks break the npm bin shims (`ERR_MODULE_NOT_FOUND` from `node_modules/.bin`); always install fresh from the lockfile. Keep the worktree until the user confirms the merge; only then remove it (never `--force`). **Testing via the Cloudflare dev tunnel:** for testing and test handovers the dev tunnel from the session checkout is always used (`sh scripts/dev-tunnel.sh up`), unless the user explicitly instructs otherwise. The tunnel is **only** opened when the user explicitly asks for testing or a test handover – never proactively on every handover. When opened, name the printed `https://<name>.trycloudflare.com` URL in the handover – the phone opens that public URL from anywhere, no clone needed. Keep the tunnel running until the user confirms the result, then `sh scripts/dev-tunnel.sh stop`. The user enters the URL manually in the app's sync settings; each further agent fix requires re-running `up` (it rebuilds the images). Magic-link emails arrive in the tester's real inbox via the SMTP relay from the gitignored root `.env` (one-time setup; `up` warns when `multi` lacks `WEDGE_SMTP_HOST`/`WEDGE_SMTP_FROM`). Only one stack runs per machine: the fixed compose project name `wedge-game` shares container names, the `wedge-data` volume and the loopback port across worktrees. Passkey caveat: credentials bind to the ephemeral tunnel hostname and die on every tunnel restart (or on `tincher.de`) – the magic link recovers.
- **Sub-sessions/delegations:** Sub-sessions and delegated agents run exclusively with `opencode-go/deepseek-v4.1-flash`; any other model only after explicit approval by the user.
- **PWA:** App shell and the Vosk engine code (WASM) are precached via `vite-plugin-pwa`; offline capability is a core requirement. The Vosk speech models (`app/public/models/*.zip`) are **not** installed with the app: they are user-initiated downloads from the model list in the settings, live in the `vosk-models` runtime cache and are therefore available offline only after that download.
- **E2E requirement for UI/app changes:** Every OpenSpec change that changes app UI or browser-visible behavior MUST declare an `e2e-tests` capability: delta spec under `openspec/changes/<change>/specs/e2e-tests/spec.md` (WHEN/THEN scenarios in the style of `openspec/specs/e2e-tests/spec.md`, concrete spec file e.g. `app/e2e/sync.spec.js`, reference to `app/e2e/helpers/voiceMocks.js`), an entry in `proposal.md` under New Capabilities and a task in `tasks.md` that writes the Playwright spec and verifies `cd app && npm run test:e2e` green. Pure server/config changes cover E2E as CI/smoke steps in the same delta spec. Rules see also `openspec/config.yaml` (rules).

## Important commands

```bash
# App
cd app && npm install
cd app && npm run dev
cd app && npm run build
cd app && npm run preview
cd app && npm run preview:https       # HTTPS preview for iPhone offline tests

# App tests
cd app && npm test                 # unit tests (vitest + jsdom + fake-indexeddb)
cd app && npm run test:e2e         # end-to-end tests (Playwright; builds first)
cd app && npm run test:e2e:voice-model  # opt-in: real Vosk model + spoken fixture (builds first)

# Server (from the repo root)
uv sync --project server
varlock run -- uv run --project server uvicorn server.api:create_app --factory --host 127.0.0.1 --port 8000
varlock run -- uv run --project server pytest
varlock run -- uv run --project server python -c "from server.api import create_app; print(create_app().title)"

# Configuration
varlock load                       # show the resolved, validated configuration
varlock run -- <command>           # start a process with injected, validated configuration
varlock encrypt --file .env.local  # host workflow: encrypt sensitive values locally

# Docker deployment (from the repo root)
sh scripts/docker-build.sh         # stamps the web build; plain `docker compose build` aborts
docker compose up -d               # local/dev stack (web + server, without tunnel)
docker compose --profile tunnel up -d   # production incl. cloudflared (WEDGE_TUNNEL_TOKEN in .env)
sh scripts/dev-tunnel.sh up          # dev quick tunnel for phone tests (profile dev-tunnel), prints the URL
sh scripts/dev-tunnel.sh url         # re-print the logged tunnel URL
sh scripts/dev-tunnel.sh stop        # stop only cloudflared-dev; web/server keep running
docker compose down
sh scripts/docker-build.sh -f docker-compose.yml -f docker-compose.varlock.yml
docker compose -f docker-compose.yml -f docker-compose.varlock.yml up -d
# varlock mode + tunnel: token from .env.local, profile on; give compose the file
docker compose --env-file .env.local -f docker-compose.yml -f docker-compose.varlock.yml --profile tunnel up -d

# Published images (Docker Hub) – pull-based deployment without a build toolchain on the host
sh scripts/docker-build.sh && sh scripts/docker-push.sh   # publish: needs DOCKERHUB_NAMESPACE + docker login
docker compose -f docker-compose.pull.yml pull            # update a host from the registry
docker compose -f docker-compose.pull.yml --profile tunnel up -d   # start (without profile: web + server)
docker compose -f docker-compose.pull.yml ps
```

varlock reads the schema from the current working directory (it does not run into parent directories); server/test commands therefore run from the repo root. This is also how the relative `WEDGE_DB_PATH` default (`server/data/wedge.db`) is resolved relative to the repo root.

## Configuration (varlock)

varlock is a standalone binary (no npm/Python dependency) and a prerequisite for server and test commands:

```bash
curl -sSfL https://varlock.dev/install.sh | sh
# alternative: brew install dmno-dev/tap/varlock
```

- **Schema:** `.env.schema` in the repo root is the only configuration surface (names, types, defaults, descriptions, `@sensitive`). Do not enter secret values; agents only read the schema.
- **Typed module:** `server/src/server/env.py` is generated from the schema (on `varlock load`/`varlock run`). The server reads `ENV.<KEY>` from `server.env`; an import without varlock has no side effects, the first `ENV` access names the missing `varlock run` prefix.
- **Values:** Defaults from the schema suffice for development. Local overrides belong in the gitignored `.env.local`; in the host workflow they are encrypted with `varlock encrypt --file .env.local` (device encryption, no plaintext secret file). Dev and prod use different secrets; prod sets them as a plain environment variable (e.g. in the compose override). The file that is mounted into the varlock container is **not host-encrypted**: there it is plaintext (see "Docker").
- **Leak protection:** The versioned pre-commit hook `scripts/git-hooks/pre-commit` runs `varlock scan --staged` and blocks commits with resolved secret values. Installation into the shared Git directory:

  ```bash
  sh scripts/install-hooks.sh
  ```

  Git hooks live in the shared Git directory (`git-common-dir`) and therefore apply to master **and all worktrees/sessions** – a change takes effect everywhere.
- **Hook blocks fail closed:** The hook tries varlock from PATH and – if that does not start – automatically the allowed sandbox copy `~/.cache/varlock/bin/varlock` with `XDG_CONFIG_HOME=~/.cache/varlock/xdg`; a used fallback is reported in one line. If no candidate starts or the scan fails without a secret finding, the commit aborts with remediation (install one-liner, PATH/XDG hint, `nono run --allow …`); only real scan findings are reported as a finding.
- **Escape hatch:** `WEDGE_SKIP_LEAK_SCAN=1 git commit …` skips the scan with a loud warning – only for deliberate one-offs and never for real secret values.

- **Redaction:** Processes under `varlock run` output `@sensitive` values only redacted; this also applies to server/container logs.
- **Docker:** The self-hoster default is plain environment variables in the compose file (no varlock needed). Optionally `docker-compose.varlock.yml` (from `docker-deployment`) switches the entrypoint to `varlock run --`, mounts `.env.schema` and a plaintext `.env.local` and uses the versioned `ghcr.io/dmno-dev/varlock` binary from the server image – validation at startup plus log redaction. Encryption at rest does not exist in the container; the added value is validation + redaction. Details see README.
- **Agent skill:** `.opencode/skills/varlock/SKILL.md` (via `npx skills add dmno-dev/varlock -a opencode`) includes a schema checklist, CLI usage and `--agent` flags.

## Docker deployment

By default `docker-compose.yml` starts two containers: `web` (Caddy, serves the PWA build and proxies `/api/*` to `server:8000`) and `server` (FastAPI, SQLite under `/data/wedge.db` in the named volume `wedge-data`). As a third service, `cloudflared` sits in the compose profile `tunnel`; it has no published port and reaches `web` via the compose network. The build context of both app images is the repo root; `.dockerignore` keeps `node_modules`, `dist`, `.venv`, `data`, `models`, `certs` and all `.env*` values out of the context.

- **Plain mode (default):** `sh scripts/docker-build.sh && docker compose up -d`; configuration via `environment:` and optionally a gitignored `.env` (via `env_file`, e.g. for `WEDGE_SYNC_SECRET`). The entrypoint adapter `server/src/server/container_entrypoint.py` validates the plain values and provides the generated env module – the app code remains unchanged.
- **Container values are pinned:** `WEDGE_HOST=0.0.0.0`, `WEDGE_DB_PATH=/data/wedge.db` and `WEDGE_ENV=production` are literal values in `docker-compose.yml` and are deliberately **not** interpolated. The host workflow's defaults from `.env.schema` (`127.0.0.1`, `server/data/wedge.db`, `development`) describe a dev machine and are never valid inside the container. `varlock run -- docker compose …` exports exactly those resolved values into the compose interpolation; that once put `WEDGE_HOST=127.0.0.1` into the container (uvicorn bound loopback, Caddy answered 502, the in-container healthcheck stayed green) and moved SQLite into the container layer (`/app/server/data`) instead of the `wedge-data` volume. Only `WEDGE_PORT` stays overridable (the compose network and Caddy still speak 8000). Changing a pinned value means a compose override file, not an environment variable. Defence in depth: the entrypoint adapter refuses a loopback `WEDGE_HOST` and a relative `WEDGE_DB_PATH` with a named error, and `server/tests/test_compose_container_values.py` fails when a pinned value becomes interpolable again.
- **Production start with tunnel:** Write `WEDGE_TUNNEL_TOKEN` into the gitignored `.env`, then `sh scripts/docker-build.sh && docker compose --profile tunnel up -d`; `docker compose ps` shows three containers. Without the profile the tunnel stays off, `docker compose up -d` starts only `web` and `server`.
- **Dev tunnel for phone tests:** The default for every test handover unless the user explicitly instructs otherwise; only opened when the user explicitly asks for testing (see "Handover for testing"). `cloudflared-dev` (profile `dev-tunnel`) is a token-less Cloudflare Quick Tunnel on the same pinned image: no account, no `WEDGE_TUNNEL_TOKEN`, no ports, target `http://web:80`; it logs the random `https://<name>.trycloudflare.com` URL (read via `docker compose logs cloudflared-dev` or `scripts/dev-tunnel.sh url`). Default and production starts are unaffected. In `multi` mode the server derives WebAuthn RP id, origin and magic-link base per request from a strict single-label `*.trycloudflare.com` Host header (`effective_auth_settings` in `server/src/server/auth/config.py`, used by `_multi_settings`): placeholders in `WEDGE_AUTH_RP_ID`/`WEDGE_AUTH_ORIGIN`/`WEDGE_AUTH_MAGIC_LINK_URL` suffice on a tunnel instance, all other hosts keep the configured values, startup validation is unchanged and the `.env` SMTP relay must be real (magic links go to the real inbox). Passkeys bind to the ephemeral hostname and die on tunnel restart – magic link recovers. Details in README "Dev tunnel".
- **Build stamp:** The image cannot read the commit itself (`.git` is excluded from the build context via `.dockerignore`), which is why `scripts/docker-build.sh` stamps the web build with „`<short HEAD> <UTC>`“ from the checkout (also detached HEAD) and passes it through as build arg `WEDGE_BUILD_STAMP` (`vite.config.js`: env value before git-HEAD fallback). This is the only way the settings footer names the running commit. A direct `docker compose build` now deliberately aborts: the guard in `app/Dockerfile` (`scripts/check-build-stamp.sh`) rejects an image without a stamp, because the footer would otherwise show „Build: unknown“ and an outdated precache shell could no longer be told apart from the current build. Deliberately unstamped (development only): `WEDGE_ALLOW_UNSTAMPED=1 docker compose build` or `WEDGE_ALLOW_UNSTAMPED=1 sh scripts/docker-build.sh`; without git the script warns and aborts, unless `WEDGE_ALLOW_UNSTAMPED=1` turns the build into a deliberate decision. `docker compose restart` without a rebuild still delivers the old image.
- **Published images (pull-based deployment):** Every merge to `master` publishes both images to public Docker Hub (`bigmcjoe/wedge-game-web`, `bigmcjoe/wedge-game-server`) as `:latest` plus the 7-character short commit, SHA tags first. `docker-compose.pull.yml` is the deployment file for hosts without a checkout – `docs/host-setup.md` is the complete host runbook for it (env setup, pull, start, verify, rollback, migration): `docker compose -f docker-compose.pull.yml pull`, then `… --profile tunnel up -d`. It is a standalone file, deliberately not `docker-compose.override.yml` (Compose would auto-load it and silently switch the build stack and `app/e2e/deployment.spec.js` to the published images), and it repeats the pinned values, the loopback port, the `wedge-data` volume and the tunnel service, so a host switching from build to pull keeps containers and database. Pinning/rollback is an edit of the two `image:` lines to a commit tag; anonymous pulls are limited to 100 per 6 h per IP (`docker login` on the host raises that to 200, see README).
- **Publishing (CI):** `.github/workflows/docker-publish.yml` runs on `push` to `master` and on `workflow_dispatch` (republish the current `master`), builds `linux/amd64` only and is push-only – there is no deploy step, a running host changes only when someone pulls. The YAML only orchestrates `scripts/docker-build.sh` (stamped) and `scripts/docker-push.sh` (retag and push the SHA and `latest` tags); no inline docker build, `WEDGE_ALLOW_UNSTAMPED` never set. Credentials split: `DOCKERHUB_TOKEN` is a **secret** (Docker Hub PAT "Repo Read & Write", never the account password), `DOCKERHUB_NAMESPACE` is a **required variable** with no fallback – unset yields an empty login user name and an aborting push script, never a default account; the namespace is deliberately absent from `.env.schema` (build/CI-only, declaring it would regenerate `server/src/server/env.py`).
- **Workflow placement:** the workflow lives only in `.github/workflows/`. GitHub reads it natively; Gitea Actions discovers the same file through its `WORKFLOW_DIRS` default (`.gitea/workflows,.github/workflows`, first existing directory) as long as no `.gitea/workflows/` exists. Never create that directory without mirroring the file byte-identically – Gitea would silently shadow the `.github` copy; `server/tests/test_workflow_layout.py` fails on a stray or drifted copy. The double-push caution applies only if the repository is ever mirrored to a second host that also runs Actions: both would publish the same tags (harmless on identical digests, a race on `latest`).
- **varlock override:** `docker-compose.varlock.yml` only swaps the entrypoint (`varlock run -- /usr/local/bin/wedge-server`) and the mounts (`.env.schema`, `.env.local` read-only). It validates at startup and redacts `@sensitive` values in the logs. `.env.local` must exist and contains **plaintext** values: containers have no encryption backend, host-encrypted `varlock(...)` values fail at startup with `Decryption failed` (crash loop). Its mount sets `create_host_path: false`, so a missing `.env.local` aborts compose with a clear error instead of creating a directory there (varlock used to fail with `EISDIR` in a restart loop); create the file, then recreate the container with `up -d --force-recreate server`. Encryption at rest is not possible here – the added value is validation + log redaction. The tunnel token is the exception: Compose interpolates it from the process environment or `.env`, not from `.env.local`; with the token in `.env.local` start compose as `docker compose --env-file .env.local -f docker-compose.yml -f docker-compose.varlock.yml --profile tunnel up -d`, otherwise `cloudflared` receives an empty `TUNNEL_TOKEN` and exits at once. **Do not use `varlock run -- docker compose …` for this stack:** it is not equivalent – the wrapper exports the resolved schema into the compose interpolation, which is how the host defaults once leaked into the server container (see "Container values are pinned"). Container values are pinned in `docker-compose.yml`, so the wrapper is harmless today, but it is not a documented start path.
- **Persistence:** `docker compose down` keeps the volume; `--force-recreate` replaces containers without data loss. `docker compose down -v` deletes the database.
- **Loopback port:** `WEDGE_HTTP_PORT` (default `8080`) is bound only to `127.0.0.1` – local checks and E2E reach it, the guest network does not. Public reachability comes solely via the tunnel container; Caddy listens only on `:80` without auto-HTTPS/redirect, TLS terminates at Cloudflare. For direct access from another device, an SSH port forward over Tailscale serves.
- **Tunnel configuration:** The tunnel is token-based and remotely managed; ingress rules (target state: public hostname → `http://web:80`) and DNS stay in the Cloudflare dashboard and are not part of the repo. The label `wedge.tunnel.ingress` on the service documents the target state and is checked by the deployment smoke test. A host-wide `cloudflared` service (systemd/ad hoc) must be disabled (`systemctl disable --now cloudflared`), so that two connectors do not serve the same tunnel. If `WEDGE_TUNNEL_TOKEN` is missing, the tunnel container aborts immediately instead of silently continuing without a tunnel.
- **E2E against the stack:** `docker compose up -d`, then `cd app && E2E_BASE_URL=http://localhost:8080 npx playwright test e2e/deployment.spec.js`. The spec additionally checks the resolved compose models (`docker compose --profile tunnel config --format json` and `docker compose -f docker-compose.pull.yml config --format json`): loopback binding, profile, pinned tag, no ports, the ingress label, plus the pull file's published image names and its absent `build:` sections; the runtime scenario for the tunnel container runs only with `WEDGE_TUNNEL_TOKEN` set. Without `E2E_BASE_URL` the spec is skipped; `npm run test:e2e` remains the local preview run.

## Certificate setup (HTTPS preview)

For iPhone offline tests the preview runs over HTTPS (`npm run preview:https`). Vite loads `app/certs/key.pem` and `app/certs/cert.pem` (see `app/vite.config.js`, enabled via `HTTPS=true`). The folder `app/certs/` is gitignored.

Structure: A separate local CA (`ca-cert.pem`/`ca-key.pem`, CN=Wedge Game Local CA, valid for 10 years) signs the server certificate (`cert.pem`/`key.pem`, CN=wedge.local, valid for 365 days). The SANs are in `san.cnf`.

### Create certificates

```bash
cd app/certs

# 1. Local CA (once)
openssl genrsa -out ca-key.pem 2048
openssl req -x509 -new -nodes -key ca-key.pem -sha256 -days 3650 \
  -out ca-cert.pem -subj "/CN=Wedge Game Local CA"

# 2. Server key and CSR
openssl genrsa -out key.pem 2048
openssl req -new -key key.pem -out csr.pem -subj "/CN=wedge.local"

# 3. Adjust san.cnf (hostname/LAN IP of the dev machine!)
#    subjectAltName=DNS:localhost,DNS:wedge.local,DNS:fedora,IP:127.0.0.1,IP:192.168.178.198
#    extendedKeyUsage=serverAuth

# 4. Sign the server certificate with the CA
openssl x509 -req -in csr.pem -CA ca-cert.pem -CAkey ca-key.pem -CAcreateserial \
  -out cert.pem -days 365 -sha256 -extfile san.cnf

# 5. Export the CA certificate as .cer for iOS
openssl x509 -in ca-cert.pem -outform DER -out ca-cert.cer
```

### Trust the CA on the iPhone

1. Transfer `ca-cert.cer` to the iPhone (e.g. via AirDrop) and install the profile.
2. **Einstellungen → Allgemein → Info → Zertifikatsvertrauenseinstellungen** → activate full trust for „Wedge Game Local CA“.

Without step 2, Safari shows a warning despite the installed profile, which disrupts service-worker operation.

### Notes

- When the LAN IP or hostname changes: adjust `san.cnf` and repeat steps 4–5 (the CA stays).
- The server certificate expires after 365 days → repeat step 4.

## OpenSpec workflow

Planning artifacts live under `openspec/changes/<change-name>/`. Changes are tracked via OpenSpec changes. After a change is completed, it is archived (`/opsx-archive`).
