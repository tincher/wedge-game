# Host Setup: Pull-Based Deployment

Operator runbook for running Wedge Game on a deployment host **from published
Docker Hub images** – no git checkout, no Node, no Python toolchain. The stack
is defined by the standalone file `docker-compose.pull.yml` (repo root); this
document mirrors it, so every command here works against the committed file.
Background on why it is a separate file and how the images are published:
`README.md` → "Pulling published images"; agent-facing rules: `AGENTS.md` →
"Docker deployment".

Images: `bigmcjoe/wedge-game-web` (Caddy serving the PWA build + `/api` proxy)
and `bigmcjoe/wedge-game-server` (FastAPI + SQLite), tags `latest` and the
7-character commit SHA. CI (`.github/workflows/docker-publish.yml`) publishes
both on every push to `master` and on `workflow_dispatch`.

## 0. Prerequisites

- **Docker Engine with Compose v2** (`docker compose version` prints v2.x).
  That is all. The published images carry the app, the Caddy config, the Python
  server and its dependencies; the host needs no git, Node or Python.
- The two repositories are public, so no registry login is *required*
  (see § 3 for the anonymous pull limits).
- Optional tunnel mode: a Cloudflare account with a Zero Trust tunnel (you need
  the tunnel token and dashboard access to set the ingress rule, § 2).
- Check that Docker can talk to the daemon: `docker info` succeeds.

## 1. Get the compose file

`docker-compose.pull.yml` is **standalone** – it fully replaces
`docker-compose.yml` on the host, it is not an override. It is only ever used
with an explicit `-f`, so put it in a dedicated project directory, e.g.:

```bash
sudo mkdir -p /opt/wedge-game && cd /opt/wedge-game
# either copy it from any checkout:
cp /path/to/wedge_game/docker-compose.pull.yml .
# or download it from the git host (Gitea raw URL, master branch):
curl -fsSL http://192.168.178.40:3000/tincher/wedge_game/raw/branch/master/docker-compose.pull.yml -o docker-compose.pull.yml
```

> **Never rename the file to `docker-compose.override.yml`.** Compose
> auto-loads that name next to a `docker-compose.yml`, which would silently
> switch any build stack (and `app/e2e/deployment.spec.js`) to the published
> images. The pull file must stay reachable only via `-f`.

The top-level `name: wedge-game` pins the Compose **project name** regardless
of the directory, so container names (`wedge-game-web-1`, …) and the volume
(`wedge-game_wedge-data`) are stable wherever the file lives. All commands
below assume you run them **from the directory containing the file**, because
Compose reads the `.env` there for interpolation and `env_file`.

## 2. Create `.env`

The compose file mounts `.env` next to it into the **server** container
(`env_file`, optional) and Compose interpolates `${WEDGE_TUNNEL_TOKEN}`,
`${WEDGE_HTTP_PORT}` and `${WEDGE_PORT}` from the same file. One file serves
both; it is the only place secrets live on the host – nothing secret is ever
in the compose file or the images.

```bash
cd /opt/wedge-game
umask 077                      # .env is created 600
printf 'WEDGE_SYNC_SECRET=%s\n' "$(openssl rand -hex 32)" > .env
```

- **`WEDGE_SYNC_SECRET`** – the shared sync secret (`single` auth mode, the
  default). Generate one per environment (dev ≠ prod) and enter the same value
  in the app's sync settings.

- **Privacy notice controller identity (required).** The published images
  contain no personal data; the server reads these values at runtime and serves
  them unauthenticated at `/api/legal-config` (the app fetches them at boot and
  caches them for offline use). Append your own controller identity to `.env`
  and recreate the server – no rebuild or fork:

  ```bash
  cat >> .env <<'EOF'
  WEDGE_LEGAL_NAME=Max Mustermann
  WEDGE_LEGAL_STREET=Musterstraße 12
  WEDGE_LEGAL_POSTAL_CODE=12345
  WEDGE_LEGAL_CITY=Musterstadt
  WEDGE_LEGAL_COUNTRY=DE
  WEDGE_LEGAL_EMAIL=privacy@example.com
  WEDGE_LEGAL_UPDATED=2026-12
  EOF
  ```

  (`WEDGE_LEGAL_COUNTRY` is the ISO 3166-1 alpha-2 code, localized in the
  notice; `WEDGE_LEGAL_UPDATED` is the notice month as `YYYY-MM`.)

  If any value is missing or malformed, `scripts/check-legal-config.sh` stops
  the server container at startup with a message naming the variable. Only
  `WEDGE_ALLOW_LEGAL_PLACEHOLDERS=1` deliberately serves the placeholder
  template (with a warning). The processor/hosting sections 7–8 of the notice
  describe the upstream `tincher.de` example deployment and are compiled into
  the app catalogs; operators with different infrastructure must fork the repo,
  adapt those sections and build their own images.

- **Optional port overrides** (defaults shown, from the compose file):

  ```bash
  WEDGE_HTTP_PORT=8080   # host port of web, bound to 127.0.0.1 only – by design
  WEDGE_PORT=8000        # in-container uvicorn port (rarely changed; Caddy and
                         # the healthcheck speak 8000)
  ```

- **`multi` mode (per-user accounts, magic links, passkeys).** Only if this
  server runs `multi` – set the block below; the server **refuses to start** in
  `multi` mode while a required value is missing. Values follow
  `.env.schema`:

  ```bash
  cat >> .env <<'EOF'
  WEDGE_AUTH_MODE=multi
  # WebAuthn relying-party id: domain only, no scheme, no port
  WEDGE_AUTH_RP_ID=wedge.example.com
  # WebAuthn origin the browser sends: scheme + host (+ port), the public URL
  WEDGE_AUTH_ORIGIN=https://wedge.example.com
  # Base URL the emailed magic link points back to (the app URL);
  # the server appends #verify=<code>
  WEDGE_AUTH_MAGIC_LINK_URL=https://wedge.example.com
  # SMTP relay for magic-link delivery (STARTTLS on 587, implicit TLS on 465).
  # Host and From are required in multi mode; username+password are optional
  # but must be set together (no-auth relay = leave both empty).
  WEDGE_SMTP_HOST=smtp.example.com
  WEDGE_SMTP_PORT=587
  WEDGE_SMTP_USERNAME=
  WEDGE_SMTP_PASSWORD=
  WEDGE_SMTP_FROM=wedge@example.com
  EOF
  ```

  Tunables with sane defaults (set only to deviate): `WEDGE_AUTH_VERIFY_RATE_LIMIT=10`
  (attempts per IP per 15 min), `WEDGE_AUTH_TOKEN_TTL=30` (days),
  `WEDGE_AUTH_ALLOW_REGISTRATION=true` (set `false` to lock self-registration),
  and `WEDGE_AUTH_LEGACY_USER_EMAIL` – on a `single` → `multi` switch this one
  account claims the pre-existing rows of the implicit user; without it those
  rows stay visible to no account.

- **`WEDGE_TUNNEL_TOKEN` + Cloudflare (only for the public tunnel).** Create a
  tunnel in the Zero Trust dashboard (*Networks → Tunnels*), copy the token and
  append `WEDGE_TUNNEL_TOKEN=<token>` to `.env`. Then configure the ingress in
  the dashboard – this part is **not** in the compose file:

  - Public hostname → service type **HTTP** → URL **`web:80`** (the same target
    the service label `wedge.tunnel.ingress` documents; cloudflared reads the
    rules remotely, the container only carries the token).

  If the host previously ran a host-wide `cloudflared` service, disable it –
  two connectors on one tunnel confuse the dashboard:

  ```bash
  systemctl disable --now cloudflared   # or stop the ad-hoc process
  ```

Fix permissions and verify nothing else can read the file:

```bash
chmod 600 .env && ls -l .env
```

## 3. Pull the images

```bash
docker compose -f docker-compose.pull.yml pull
```

Docker Hub limits **anonymous** pulls to **100 per 6 hours per IP** (shared
egress IPs can hit this with several hosts). Authenticated pulls get **200 per
6 hours**. One host pulling a few layers per update stays far below; if a pull
fails with `toomanyrequests`, log in once – the limit then applies to the
account instead of the IP:

```bash
docker login   # Docker Hub user + access token, one-time on this host
docker compose -f docker-compose.pull.yml pull
```

## 4. Start

```bash
# web + server only (loopback):
docker compose -f docker-compose.pull.yml up -d

# production incl. public tunnel (needs WEDGE_TUNNEL_TOKEN in .env):
docker compose -f docker-compose.pull.yml --profile tunnel up -d
```

- The **web port is loopback-only by design** (`127.0.0.1:8080:80` in the
  compose file): local checks and E2E reach it, the guest network does not.
  Public reachability comes solely through the `cloudflared` container; TLS
  terminates at Cloudflare, Caddy deliberately listens on plain `:80` inside
  the network. From another device use an SSH port forward, not a LAN binding.
- The `cloudflared` service lives in the profile `tunnel`; without `--profile`
  it is not created at all. **If the token is missing, the container exits
  immediately instead of running a broken tunnel** – that is the design. Its
  logs name the missing token; this shows an empty interpolation as `0`:
  `docker inspect wedge-game-cloudflared-1 --format '{{range .Config.Env}}{{println .}}{{end}}' | grep -c '^TUNNEL_TOKEN=.\+'`.
- `web` starts only after the server's healthcheck turns green
  (`depends_on: service_healthy`, 12 retries × 5 s).

## 5. Verify

```bash
docker compose -f docker-compose.pull.yml ps
# expect: wedge-game-web-1, wedge-game-server-1 healthy,
#         (+ wedge-game-cloudflared-1 with the profile, listed WITHOUT ports)

curl -s http://localhost:8080/api/health          # {"status":"ok"} via Caddy
curl -sS https://<public-host>/api/health         # with the tunnel, from anywhere
```

**Traceability check – the proof you run what you think you run.** The build
stamp at the bottom of the app's settings screen reads
`Build: <7-char sha> <UTC>`; it is stamped into the web image by
`scripts/docker-build.sh` at CI build time (the images contain no `.git`).
That SHA must equal the tag of the running images:

```bash
docker inspect wedge-game-web-1 wedge-game-server-1 --format '{{.Config.Image}}'
# e.g. bigmcjoe/wedge-game-web:1a2b3c4  →  footer must say "Build: 1a2b3c4 …"
```

Without opening the app, check the served bundle the same way the README's
troubleshooting section does:

```bash
curl -s http://localhost:8080/ \
  | grep -oE '/assets/index-[A-Za-z0-9_-]+\.js' | head -n 1 \
  | xargs -I{} curl -s "http://localhost:8080{}" \
  | grep -oE '[0-9a-f]{7} [0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9:.]+Z' | sort -u
```

If the footer and the tag disagree with what you intended, a stale precache
shell is on the device (or an old index is cached at the edge) – see the
README's "The browser still shows the old build" section (purge the Cloudflare
cache for `/`, close and reopen the installed PWA once).

## 6. Updates

```bash
docker compose -f docker-compose.pull.yml pull            # fetch new latest
docker compose -f docker-compose.pull.yml --profile tunnel up -d
```

Compose recreates **only the containers whose image changed** (`latest` moves
with every merge to `master`); a restart of the other containers is not
scheduled, and the `wedge-data` volume is untouched – the database survives
every update. `docker compose restart` alone never delivers new code, and
there is **no `pull_policy: always` on purpose**: an explicit `pull` is the
only moment the registry is needed, so host reboots and plain `up -d` keep
working from the locally cached images even while Docker Hub is down.

## 7. Pin and Rollback

Both images carry every published commit as a **7-character SHA tag**, and CI
pushes both SHA tags **before** any `latest` tag – a half-failed publish never
leaves `web` and `server` as a mixed pair or `latest` ahead of its commit tag.
To pin or roll back, edit **both** `image:` lines to the same commit tag – a
visible, reviewable diff instead of a hidden variable:

```yaml
services:
  web:
    image: bigmcjoe/wedge-game-web:1a2b3c4
  server:
    image: bigmcjoe/wedge-game-server:1a2b3c4
```

```bash
docker compose -f docker-compose.pull.yml pull
docker compose -f docker-compose.pull.yml --profile tunnel up -d
# verify with § 5: the footer stamp now names the pinned commit
```

(`1a2b3c4` stands for `git rev-parse --short=7 <commit>` in the repo.)

## 8. Data Safety

- `docker compose -f docker-compose.pull.yml down` **keeps** the volume –
  SQLite survives stop, update and rollback.
- `docker compose -f docker-compose.pull.yml down -v` **deletes the database**.
  Never script `-v` on a deployment host.

Backup the whole volume (stop the writer first for a consistent SQLite copy):

```bash
docker compose -f docker-compose.pull.yml stop server
docker run --rm -v wedge-game_wedge-data:/data -v $PWD:/backup alpine tar czf /backup/wedge-data.tgz -C /data .
docker compose -f docker-compose.pull.yml up -d server
```

Restore into a fresh (or recreated) stack:

```bash
docker run --rm -v wedge-game_wedge-data:/data -v $PWD:/backup alpine tar xzf /backup/wedge-data.tgz -C /data
```

Then start normally (§ 4) and confirm the data with
`curl -s http://localhost:8080/api/health` plus the app's sessions list.

## 9. Migrating an Existing Building Host

A host that used to build (`docker-compose.yml` + `scripts/docker-build.sh`)
can switch to the published images **without losing anything**: the pull file
deliberately repeats the project name (`wedge-game`), the volume
(`wedge-data`), the pinned container values and the loopback port, so the
containers come back with the same names and keep using the same database
volume.

```bash
cd /path/to/repo-checkout            # where docker-compose.yml + .env live
docker compose down                  # stops the build stack; volume stays
cp docker-compose.pull.yml /opt/wedge-game/ && cd /opt/wedge-game
# bring the existing .env along (secret + token are unchanged):
cp /path/to/repo-checkout/.env .
docker compose -f docker-compose.pull.yml pull
docker compose -f docker-compose.pull.yml --profile tunnel up -d
docker compose -f docker-compose.pull.yml ps    # wedge-game-web-1 / -server-1 again
```

The old local images (`wedge-game-web:local`, `wedge-game-server:local`) are
no longer referenced and can be pruned at leisure. **Opting back out** is just
as reversible: `sh scripts/docker-build.sh && docker compose up -d` from the
checkout starts the build stack again against the same volume.

## Troubleshooting (development hosts / test machines)

These traps bit us during testing on a second machine and cost false red
suites – each is an environment problem, not an app bug.

1. **Suites fail across `account`, `i18n`, `sync` after copying a tree →
   stale `dist`.** Playwright tests against `vite preview`, i.e. the built
   output in `app/dist`. A copied or committed tree can carry an outdated
   `dist`, and the suite then grades old code against new specs. **Always
   build before Playwright** – since the `test:e2e` script change, plain
   `cd app && npm run test:e2e` runs `npm run build` first; if you invoke
   `npx playwright test …` directly (e.g. a single spec), run
   `npm run build` yourself first.

2. **The run silently tests *another checkout's* preview server →
   `reuseExistingServer`.** `app/playwright.config.js` starts
   `vite preview --port ${E2E_PORT:-4173}` but reuses any server already
   listening there outside CI. A preview from a different checkout (or an
   earlier session) on 4173 is then used without a word. Run with a **private
   port**: `E2E_PORT=4477 npm run test:e2e`; check what holds the default with
   `ss -tlnp | grep -E '4173|4477'` and kill stale `vite preview` processes
   you started yourself.

3. **`spawn varlock ENOENT` although `varlock` works in the shell.** A child
   process is looked up on the *exported* `PATH`, and some environments carry
   a literal tilde there (check: `systemctl --user show-environment | grep
   PATH` might print `PATH=~/.config/varlock/bin:…`). Shell built-ins and
   command hashes happily resolve `~`-style entries interactively, but
   `execvp` never expands a tilde – so Node's `spawn('varlock', …)` fails
   while your prompt finds the binary. Fix: replace the entry with the
   absolute path (`$HOME/.config/varlock/bin` →
   `/home/<user>/.config/varlock/bin`) in whatever exports it (rc file,
   systemd user environment), then re-login /
   `systemctl --user set-environment PATH=…`.

4. **`varlock` and `uv` must be real binaries on the test process PATH.**
   `app/e2e/env-config.spec.js` spawns both directly (no shell), so aliases,
   shell functions or wrapper scripts that only work in bash do not count.
   Install both (`varlock`: `curl -sSfL https://varlock.dev/install.sh | sh`;
   `uv`: per its installer) and verify with `env -i PATH="$PATH" sh -c
   'command -v varlock uv'` from the same environment the test runner
   inherits.
