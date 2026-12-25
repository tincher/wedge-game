# Wedge Game

Offline-first golf distance training for the iPhone, with voice input, optional synchronization to your own server and later ML-guided target announcements.

The project is built as a monorepo:

- `app/` – Progressive Web App (PWA) with Vite (vanilla JS)
- `server/` – FastAPI backend and training pipeline (Python via uv)

## Prerequisites

- Node.js ≥ 20
- [uv](https://docs.astral.sh/uv/) (Python package manager)
- [varlock](https://varlock.dev) as a standalone binary (no npm/Python dependency) – for the server, tests and the optional Docker varlock mode:

  ```bash
  curl -sSfL https://varlock.dev/install.sh | sh
  # alternative: brew install dmno-dev/tap/varlock
  ```

- Docker with Compose v2 (only for deployment, see below)

## Configuration (varlock)

All project variables live in the committed [`.env.schema`](.env.schema) – with type, default and description, but without secret values. This file is the configuration surface for humans, tools and AI agents; new variables are declared there before code reads them.

- **Always start the server and tests via `varlock run --`.** The prefix resolves the configuration, validates it and injects all variables as plain environment variables. Without the prefix, startup fails with a clear varlock message instead of silent defaults. Server/test commands run from the repo root; varlock finds the schema there, and relative paths such as the `WEDGE_DB_PATH` default (`server/data/wedge.db`) are resolved relative to the repo root.
- **Local overrides** belong in the gitignored `.env.local`. In the dev workflow on the host, never store sensitive values there in plaintext; encrypt them:

  ```bash
  varlock encrypt --file .env.local
  ```

  Afterwards the file contains only `varlock("local:…")` references; plaintext secret files do not exist.

  This does **not** apply to Docker: containers have no encryption backend, so the `.env.local` mounted into the container contains plaintext values (gitignored, read-only). Details under "Deployment (Docker Compose)".

- **Generated env module:** `server/src/server/env.py` is generated from the schema on every `varlock load`/`varlock run` and is committed. Always commit schema changes together with the regenerated module.
- **Leak protection as a pre-commit hook** blocks commits that contain a resolved `@sensitive` value in plaintext. The hook is versioned (`scripts/git-hooks/pre-commit`) and is installed into the shared Git directory; it therefore applies to master and all worktrees:

  ```bash
  sh scripts/install-hooks.sh
  ```

  If varlock is missing or the environment (e.g. the nono sandbox) refuses to execute it, the hook automatically tries an allowed copy under `~/.cache/varlock/bin` including `XDG_CONFIG_HOME` and otherwise blocks with remediation. Deliberate one-off: `WEDGE_SKIP_LEAK_SCAN=1 git commit …` skips the scan with a loud warning.

- **Agent skill:** The varlock skill for OpenCode lives at [`.opencode/skills/varlock/SKILL.md`](.opencode/skills/varlock/SKILL.md) and includes a schema checklist, CLI usage and `--agent` flags.

### Privacy notice (runtime controller identity)

The app contains a bilingual privacy notice (`#/datenschutz`, settings footer link) whose text is a **template**. The repository is public and self-hosters run their own instances, so the controller identity is never committed and never baked into the web image: the server reads `WEDGE_LEGAL_*` at runtime and serves it unauthenticated at `GET /api/legal-config`; the app fetches that endpoint at boot and caches the values in `localStorage` so the notice stays readable offline. Pull-only hosts set the values in the host `.env` and recreate the server — no rebuild or fork needed for the identity.

```bash
# gitignored .env next to docker-compose.yml (or process environment in dev)
WEDGE_LEGAL_NAME="Max Mustermann"
WEDGE_LEGAL_STREET="Musterstraße 12"
WEDGE_LEGAL_POSTAL_CODE="12345"
WEDGE_LEGAL_CITY="Musterstadt"
# ISO 3166-1 alpha-2, localized in the notice
WEDGE_LEGAL_COUNTRY="DE"
WEDGE_LEGAL_EMAIL="privacy@example.com"
# Notice month as YYYY-MM
WEDGE_LEGAL_UPDATED="2026-12"
```

- **Runtime delivery:** the server container receives the variables through its existing `env_file: .env` (plain mode) or the mounted `.env.local` (varlock override). Setting or changing them and recreating the server updates the notice; changing only the notice date or address needs no image rebuild. The app caches the fetched values locally and falls back to visible placeholders when the endpoint was never reachable.
- **Startup guard:** `server/entrypoint.sh` runs `scripts/check-legal-config.sh` in both plain and varlock modes before uvicorn starts. Missing or malformed values abort the container startup and name the missing/invalid variables; deliberate exception: `WEDGE_ALLOW_LEGAL_PLACEHOLDERS=1` in `.env` (warning; the notice keeps `[PLATZHALTER: …]` / `[PLACEHOLDER: …]` markers; deliberately not declared in `.env.schema`, so keep it in `.env` rather than `.env.local`). `npm run dev` / `npm run build` without a reachable endpoint show the localized placeholders.
- **Published images (CI):** the web and server images stay identity-neutral; `.github/workflows/docker-publish.yml` needs no legal build variables (only `DOCKERHUB_NAMESPACE` and `DOCKERHUB_TOKEN`). Hosts using `docker-compose.pull.yml` just set `WEDGE_LEGAL_*` in their `.env`. The server container log rotation (`json-file`, 10 MB × 3) exists in both `docker-compose.yml` and `docker-compose.pull.yml`.
- **Instance URL:** the notice names the running origin (`location.origin`) everywhere instead of `tincher.de`.
- **Template sections:** sections 7–8 (processors: currently Cloudflare and Google/Gmail, own server in Germany, retention/log details) describe the `tincher.de` example deployment. Self-hosters **must review and adapt those sections** in `app/src/i18n/locales/de.json` and `en.json` to their own infrastructure before publishing — that requires a fork and own image build, since the prose is compiled into the app catalogs. The privacy notice is not legal advice.

### Self-hosting: what to fill in

For your own instance create a gitignored `.env` next to the compose file and fill in:

- **Privacy notice identity (required):** `WEDGE_LEGAL_NAME`, `WEDGE_LEGAL_STREET`, `WEDGE_LEGAL_POSTAL_CODE`, `WEDGE_LEGAL_CITY`, `WEDGE_LEGAL_COUNTRY` (ISO 3166-1 alpha-2), `WEDGE_LEGAL_EMAIL`, `WEDGE_LEGAL_UPDATED` (`YYYY-MM`). The server refuses to start while they are missing or malformed; `WEDGE_ALLOW_LEGAL_PLACEHOLDERS=1` only allows a deliberate placeholder test. Recreate the server after changing them — no rebuild.
- **Sync (`single` mode, default):** `WEDGE_SYNC_SECRET` — a long random secret, entered in the app's sync settings.
- **Accounts (`multi` mode):** `WEDGE_AUTH_MODE=multi`, `WEDGE_AUTH_RP_ID` (host without scheme), `WEDGE_AUTH_ORIGIN` (https URL), `WEDGE_SMTP_HOST`, `WEDGE_SMTP_FROM`; set `WEDGE_SMTP_USERNAME` and `WEDGE_SMTP_PASSWORD` either both or neither. Optional: `WEDGE_SMTP_PORT` (default 587), `WEDGE_AUTH_MAGIC_LINK_URL`, `WEDGE_AUTH_ALLOW_REGISTRATION=false`, `WEDGE_AUTH_TOKEN_TTL`, `WEDGE_AUTH_VERIFY_RATE_LIMIT`. On a quick tunnel the server derives the auth host automatically.
- **Public tunnel (optional):** `WEDGE_TUNNEL_TOKEN` from Cloudflare Zero Trust; without the `tunnel` profile only `web` + `server` start. Ports are optional too (`WEDGE_HTTP_PORT` default 8080 on loopback, `WEDGE_PORT` default 8000).

For a pulled-image host set these in `.env`, then `docker compose -f docker-compose.pull.yml up -d`; `docs/host-setup.md` walks through it step by step. If your processors or hosting differ from the example (sections 7–8 of the notice), fork the repo, adapt both catalogs and build your own images. `.env.schema` documents all variables.

## Features

- **Training:** Session with club, distance range, Carry/Total mode and miss threshold; random target distance via voice announcement, capture by voice or numpad, a 5-second correction window and a session summary with hit rate and Ø deviation (overall and per club). „Beenden“ is available in every state in the session header, separate from the primary action; shots can be edited or deleted afterwards in the summary.
- **History:** The sessions list is the hub with a metrics row („Sessions“, „Schläge“, „Innerhalb Schwelle“ – completed sessions only, each shot against the threshold of its own session), settings as a secondary footer action and a back chevron to setup. Open sessions whose last activity is more than 24 hours in the past are closed locally on app start and when the history is opened; a session end that was already synced as open is delivered by the next sync via session upsert.
- **Voice input:** German and English Vosk models run on-device via WebAssembly. Models are downloaded only on explicit request in the settings (none, one or both), stay in the offline cache and work without a network afterwards. Recognition uses the model matching the UI language, otherwise the last downloaded one; number parsing and announcements follow the model/UI language. Audio never leaves the device.
- **Settings:** Index with five groups (clubs, unit and threshold, voice input, data, sync), each a subpage with a value summary; unit, threshold, display language and voice input save via autosave, sync only explicitly, clubs with a visible edit mode and delete including undo.
- **Bilingual UI (German/English):** Every visible text comes from bundled language catalogs, follows the browser language on first start and can be switched in the settings – offline and without a reload. Dates, numbers and collation follow the switch; user data stays untranslated. Error and diagnostic messages are always English, even in the German UI.
- **Sync (optional, off by default):** auto-sync on app open and at session end, manual sync, connection test, keep-and-mark and two storage modes with a retention period. Without sync the app remains fully local.
- **CSV export:** A single session in the summary or all locally stored sessions in settings – fully offline, one uniform 16-column schema. In addition, the app can export the server inventory.
- **Offline-first PWA:** App shell and voice engine are precached; all training features keep working in airplane mode after the first load. Speech models are deliberate user downloads and are available offline only after that download.

## Usage

### Navigation and URLs

Each screen has its own URL. Routing uses the fragment so that the app shell stays precached under `/` and deep links work offline without a server rewrite.

| Screen | URL |
| --- | --- |
| Setup | `/` |
| Sessions list | `#/sessions` |
| Running session | `#/session/<id>` |
| Summary | `#/statistik/<id>` |
| Settings | `#/einstellungen` |
| Settings subpages | `#/einstellungen/<slug>` (`schlaeger`, `einheit`, `sprache`, `daten`, `sync`) |
| Privacy notice | `#/datenschutz` |

Browser back/forward restore the previous screen including its URL; back on `/` leaves the app. Reload and deep link open the target screen directly – also offline: settings from the draft, session and statistics from IndexedDB; an ended or automatically closed session redirects to its summary, a running one is resumed. In-app back (`#config-back`, `#back-to-setup`, `#stats-back`) goes back one existing history entry and does not stack a new one; on a deep link it replaces the entry with the sensible target. The settings index returns to its origin (setup, sessions list or summary).

### Settings

The settings are reachable via the button in session setup, in the sessions list and in the statistics, and open as an index with five group rows and a value summary: **Schläger**, **Einheit und Schwelle**, **Spracheingabe**, **Daten** and **Sync**. Each row leads to its subpage; back goes to the index, from the index to the starting point. The index has no save button.

**Autosave.** Unit, miss threshold, display language and voice input save automatically after a short input pause; a „Gespeichert“ row confirms it. An invalid threshold stays in the field and blocks only its own saving. **Sync** still saves only via its save button; an unsaved sync draft is marked on the subpage and in the index row. Unsaved drafts survive re-renders, reloads and iOS tab restores; the sync secret is never persisted. The build stamp sits at the bottom of the index.

**Display language.** On "Unit and threshold", below the display unit, the **Display language** selector offers the native options "Deutsch" and "English". A change applies immediately to the current and all following screens without a reload; the choice is persisted and named in the index summary. On the first start without a stored choice the app follows the browser language (`de*` → German, otherwise English) and remembers the result.

**Schläger.** `+ Hinzufügen` opens the form „Schläger hinzufügen“ with the action „Hinzufügen“. Tapping a row opens the visible edit mode „Schläger bearbeiten – <Name>“ with „Abbrechen“ and „Änderungen speichern“; the distance is stored in the unit in which it was entered. Delete is a quiet row action with confirmation (Escape cancels) and an undo snackbar that restores the club including its history.

**Anzeige-Einheit.** Yards or meters. Stored values keep their input unit; conversion happens only for display (1 yard = 0.9144 m, rounded to whole numbers).

**Fehlschlag-Schwelle.** Default for new sessions, consisting of mode and value:

- `Absolut (Distanz)` expects an integer greater than 0 (default 5 m; the threshold has its own unit and is converted exactly into the session unit at session start).
- `Prozentual vom Ziel` allows decimal values greater than 0, e.g. `7.5` for 7.5 % of the target distance.

Invalid values show an error message and block saving. Session setup pre-fills mode and value and allows a deviation per session; the session stores its threshold permanently, later changes to the settings only affect new sessions.

**Voice input.** The **Voice input** switch enables recognition but loads no model. Below it, the **Speech models** list has one row per available model (German, English): status `Not loaded`, `Loading … n %` or `Loaded · <size>`, and exactly one action **Download** or **Delete**. A download starts only from this action, comes from the app's own host (`/models/`) and lands in the offline cache `vosk-models`; a freshly installed device initially has no model. Recognition uses the loaded model matching the UI language, otherwise the last downloaded one; number parsing follows the language of that model. Without a loaded model the microphone stays enabled, and the first recognition reports the missing model (English error text) with a localized link to this list – without a silent download.

**Build stamp.** At the bottom of the settings it says `Build: <short Git HEAD> <UTC build time>` (`#build-stamp`), the UTC time to the minute (`YYYY-MM-DDTHH:MMZ`), the same value appears at startup in the console (`[wedge] build …`). This lets you check whether the device is really running the most recently deployed state. Next to the privacy link the footer links to the source code on GitHub (`https://github.com/tincher/wedge-game`, opens in a new tab).

### Session flow

In setup, choose club, distance range (pre-filled from the club), Carry/Total mode and miss threshold, and **Session starten**. The first target distance is announced via TTS; afterwards, with voice input enabled, the app listens continuously while the numpad remains visible as a manual alternative.

After a recognized or entered value, a 5-second window runs: **Bestätigen** saves immediately, **Korrigieren** discards the draft and restarts input, silence saves automatically. Then the next target distance is announced. **Beenden** is available in every state in the session header, stops a running recording and opens the summary. There, shots can be edited or deleted afterwards, the session CSV exported, and via **Einstellungen** the settings opened; the back chevron leads into the sessions list, and after the session end into setup.

An open session whose last activity is more than 24 hours in the past is closed automatically on app start and when the history is opened. `endedAt` is then the last activity (latest shot, otherwise start time), not the time of app start; younger open sessions remain resumable.

### Sync

Sync is **off** by default; without activated sync the app makes no network requests for the sync and works fully locally. To enable it, **Sync aktivieren**, enter server URL and **Shared Secret** and save.

- **Server URL:** pre-filled with `https://tincher.de`; self-hosters enter their own URL. An empty URL means "not configured". There is no same-origin fallback to `/api`; only explicit `http(s)` URLs are used.
- **Secret:** the value of `WEDGE_SYNC_SECRET` on the server (declared in `.env.schema`). The health endpoint is open, sync and export are bearer-protected.
- **Test connection:** calls `GET /api/health` and shows the result only in the status line. The test itself stores no settings; a failed test leaves all local data unchanged. If it fails, URL and secret remain in the form (also after a reload); on a re-render, focus and cursor position are restored where possible. Reachability is checked, not the secret – a wrong secret only shows up as a 401 during sync or export. A successful test counts as server contact; in "Minimal lokal" mode the retention can run afterwards.
- **Automatic:** on app open and at session end, only if sync is enabled, the device is online and at least one record is pending. **Jetzt synchronisieren** contacts the server even without pending data (that is the successful contact the retention needs). During a run no second sync is possible.
- **Keep-and-mark:** The server replies with ACK lists; the app marks exactly the acknowledged IDs locally as `synced` and never deletes data during sync. The status line shows pending records, last sync (time and count) and the last result. Errors (offline, timeout, 401, server error, invalid response) leave all local data unchanged as `pending`.
- **Storage mode:** `Lokal zuerst` (default) keeps everything locally forever. `Minimal lokal` removes synced sessions that are older than the retention period (default 30 days, integer from 0) including their shots – exclusively after successful server contact and only with sync enabled. Unsynced data is never removed automatically; without server contact nothing happens.

On the server side, `POST /api/sync` accepts clubs, sessions (including tolerance fields) and shots transactionally. The client-generated IDs make retries idempotent; without a configured secret every sync is rejected (fail closed).

### CSV export

- **Single session:** Button **CSV exportieren** in the session summary; the file contains exactly the shots of this session (a session without shots yields a header-only file). Filename: `wedge-session-<date>.csv`, dated by the session start.
- **All locally stored sessions:** Button **Alle exportieren** in the settings; a combined file, newest session first. Without sessions only a notice appears and no file is created. Filename: `wedge-all-sessions-<date>.csv`.
- **Offline:** Both exports read exclusively from IndexedDB and download via Blob/anchor – no server involved.

Both exports use the same schema: one row per shot, session metadata repeated per row, 16 columns in this order:

```
session_started, session_ended, club, mode, range_min, range_max,
tolerance_mode, session_tolerance, tolerance_unit, shot_nr, target,
actual, deviation, unit, within_threshold, synced
```

`target`, `actual`, `deviation` and `unit` are exactly the stored raw values in the shot's unit – without conversion and without rounding; `deviation` is `|actual − target|`. `tolerance_mode`, `session_tolerance` and `tolerance_unit` describe the session's own threshold, `within_threshold` (`yes`/`no`) is computed exactly from it and is independent of the current settings. Format: comma-separated, dot as decimal separator, ISO-8601 timestamps, UTF-8 with header and RFC-4180 quoting.

The server offers the same export at `GET /api/export` (entire inventory, sessions newest first) and `GET /api/export?session=<id>` (only this session; unknown ID → 404). Both require `Authorization: Bearer <WEDGE_SYNC_SECRET>`; a missing or wrong secret as well as a server without a configured secret result in 401 (fail closed). The files are named `wedge-server-all-sessions-<date>.csv` and `wedge-server-session-<date>.csv`. With configured sync (enabled, valid URL, secret) the app additionally shows **Vom Server exportieren**; the single export remains API-only.

## Development

### App

```bash
cd app
npm install
npm run dev
```

The dev server runs at http://localhost:5173/.

Production build and preview:

```bash
cd app
npm run build
npm run preview
```

Tests:

```bash
cd app
npm test            # unit tests for logic, repos and state machine
npm run test:e2e    # Playwright E2E tests for critical UI flows (builds first)
npm run test:e2e:voice-model  # opt-in: real Vosk model with a spoken "dreiundsiebzig" fixture
```

`test:e2e` runs `npm run build` before Playwright, so a fresh clone or a stale
`app/dist` can never make the suite grade old code against current specs (the
trap that produced a false-red run on the test machine). Playwright starts
`vite preview` on `E2E_PORT` (default 4173) and reuses a server already
listening there outside CI – on a machine with several checkouts, run with a
private port (`E2E_PORT=4477 npm run test:e2e`) so you never silently test
another checkout's build; details in `docs/host-setup.md` (Troubleshooting).

`test:e2e:voice-model` builds the app, then runs `app/e2e/voice-model.spec.js`
against `vite preview`. It mocks only the device side (microphone, recorder,
audio decoding, TTS) and therefore proves that the real recognizer starts and
turns actual speech into a shot value. The default suite stays fast and
hermetic and excludes this spec.

### Languages (i18n)

The UI is bilingual (German/English). Every visible text – screens, buttons, hints, status messages, aria labels and the boot shell – comes from catalogs shipped with the app bundle (no network fetch; missing keys fall back to English). The exception: error and diagnostic messages are English in every UI language.

- `app/src/i18n/index.js` – the i18next instance (`language`, `t()`), language resolution (stored choice → browser language → English) and `changeLanguage()` (also sets `<html lang>`).
- `app/src/i18n/locales/de.json`, `app/src/i18n/locales/en.json` – the catalogs, hierarchical per screen (`setup.*`, `session.*`, `config.unit.*`, …).
- `app/src/i18n/locales/errors.json` – the **single English source** for errors and diagnostics (`errors.*`). It is merged into both language resources at init, so the German and English UI show the same text; a structure test forbids German error text and a second `errors` tree in `de.json`/`en.json`.
- `app/src/i18n/format.js` – `formatDate`/`formatNumber` with the active language; there are no fixed `de-DE` literals anymore.
- `app/public/boot.js` – its own embedded copy of the boot copy (classic script without imports); a unit test keeps it in sync with the catalogs.

**Adding a string:** put the key into **both** catalogs (same structure, plurals as `_one`/`_other`) and use `t('area.key', { … })` in the code. **Error/diagnostic text?** Only in `errors.json` under `errors.*` (English), never in `de.json`/`en.json`; buttons and labels stay in the localized catalog (e.g. `common.reload`). The parity test compares the key sets recursively and fails on a gap:

```bash
cd app && npx vitest run src/i18n/index.test.js
# or all unit tests including parity:
cd app && npm test
```

**New language:** add a JSON catalog under `app/src/i18n/locales/`, register it as a resource in `app/src/i18n/index.js` and add it to `SUPPORTED_LANGUAGES` (language selector and `lang` attribute follow automatically). The E2E suite pins German via `app/e2e/helpers/lang.js`; `app/e2e/i18n.spec.js` covers the switch and the formats.

**Deliberately untranslated:** the CSV export stays English (one column schema), server error messages are always English (see [Server](#server)), and voice grammar/model follow `voice-multilingual-models`. User data (club names, session titles, values) is never translated.

### iPhone offline test

### iPhone offline test

iOS Safari loads service workers only in a **secure context** (HTTPS or `localhost`). For the app to work offline on the iPhone, it must be reachable via HTTPS.

The HTTPS preview loads certificate and key from `app/certs/` (`cert.pem`/`key.pem`, gitignored). If no certificates exist yet, first create the local CA and the server certificate – the commands are in [AGENTS.md](AGENTS.md#certificate-setup-https-preview).

```bash
cd app
npm run preview:https -- --host 0.0.0.0 --port 4173
```

For Safari to trust the certificate, install `app/certs/ca-cert.cer` once on the iPhone (e.g. via AirDrop) and under **Einstellungen → Allgemein → Info → Zertifikatsvertrauenseinstellungen** activate full trust for „Wedge Game Local CA“.

Then open an address from the SANs of the certificate in iPhone Safari, e.g. `https://wedge.local:4173/` or `https://192.168.178.198:4173/` (see `app/certs/san.cnf`).

Once the app has been loaded once, the service worker installs the app shell and the voice engine. Speech models are downloaded only through the model list; afterwards voice input also works in airplane mode and after an app restart.

### Server

```bash
# from the repo root
uv sync --project server
varlock run -- uv run --project server uvicorn server.api:create_app --factory --host 127.0.0.1 --port 8000
```

The API server runs at http://localhost:8000/. The health check is reachable at `/api/health`. Host, port and DB path can be overridden via the variables declared in `.env.schema` (`WEDGE_HOST`, `WEDGE_PORT`, `WEDGE_DB_PATH`) – as plain environment variables before the `varlock run` call.

**Language of server messages:** User-visible API error texts (the `detail` fields of 401 and 404) are always English and live exclusively in the catalog `server/src/server/messages.py`. There is no language negotiation: the server does not evaluate `Accept-Language`, and the app does not send the header for sync, connection test (`/api/health`) or server export. Status code, headers and response structure are identical for every request; CSV content and file names stay deliberately English (one column schema), and FastAPI default messages (422 field validation) are not part of the catalog. The German UI therefore shows German labels and English error texts.

Server tests:

```bash
varlock run -- uv run --project server pytest
```

### Deployment (Docker Compose)

The stack consists of three containers: **Caddy** serves the production build of the PWA and proxies `/api/*` same-origin to **FastAPI**; in the default start only these two run. The third container, **cloudflared**, connects the stack to the internet via Cloudflare Tunnel and starts exclusively through the Compose profile `tunnel`. The SQLite file lives in the named volume `wedge-data` (`WEDGE_DB_PATH=/data/wedge.db`). The prerequisite is Docker with Compose v2.

```bash
# from the repo root – local/dev operation without tunnel
sh scripts/docker-build.sh
docker compose up -d
curl http://localhost:8080/api/health   # {"status":"ok"}

# production with public tunnel (WEDGE_TUNNEL_TOKEN in .env)
sh scripts/docker-build.sh
docker compose --profile tunnel up -d
docker compose ps                       # web, server and cloudflared
```

- **Build stamp:** `sh scripts/docker-build.sh` stamps the web build with „`<short HEAD> <UTC>`“ (UTC to the minute, `YYYY-MM-DDTHH:MMZ`) from the current checkout (also works in a detached HEAD). This is the only way the settings footer names the commit that really runs in the image: the build context contains no `.git` (`.dockerignore`), so the container cannot read the HEAD itself. A direct `docker compose build` **now deliberately aborts** (guard in `app/Dockerfile` via `scripts/check-build-stamp.sh`): without a stamp the footer shows „Build: unknown“, and an outdated precache shell could no longer be told apart from the current build. For a deliberately unstamped development image: `WEDGE_ALLOW_UNSTAMPED=1 docker compose build` (or `WEDGE_ALLOW_UNSTAMPED=1 sh scripts/docker-build.sh` if no git is present). Without git the script warns and aborts, unless `WEDGE_ALLOW_UNSTAMPED=1` turns the unstamped build into a deliberate decision. An outdated precache shell on the iPhone is recognized by comparing the footer stamp with the deployed commit. After a `docker compose restart` (without a rebuild) the old image keeps running – rebuild and run `up -d`.
- **Loopback port only:** `WEDGE_HTTP_PORT` (default `8080`, declared in `.env.schema`) is bound exclusively to `127.0.0.1` – local checks and the E2E suite reach it, the guest network does not. The server container remains internal. Public reachability comes solely via the tunnel container; Caddy deliberately listens only on `:80` and does not enforce an HTTPS redirect – that way no redirect loop arises behind the terminator. For direct access from another device, an SSH port forward over Tailscale serves instead of a LAN binding.
- **Container values are pinned:** `WEDGE_HOST=0.0.0.0`, `WEDGE_DB_PATH=/data/wedge.db` and `WEDGE_ENV=production` are literal values in `docker-compose.yml` and are deliberately **not** interpolated; the host-workflow defaults from `.env.schema` (`127.0.0.1`, `server/data/wedge.db`, `development`) are never valid inside the container. `varlock run -- docker compose …` exports exactly those resolved values into the compose interpolation – that once put `WEDGE_HOST=127.0.0.1` into the running container: uvicorn listened on loopback only, Caddy answered `502` (`dial tcp 172.18.0.2:8000: connect: connection refused`) while the container's own healthcheck stayed green, and SQLite was written to `/app/server/data/wedge.db` in the container layer instead of the volume. Only `WEDGE_PORT` (default `8000`) stays overridable; the compose network and Caddy still speak `8000`. Anything else needs a compose override file. The entrypoint adapter refuses a loopback `WEDGE_HOST` and a relative `WEDGE_DB_PATH` with a named error, and `server/tests/test_compose_container_values.py` keeps the pinned values pinned.
- **Secrets:** Write `WEDGE_SYNC_SECRET` and `WEDGE_TUNNEL_TOKEN` into the gitignored `.env` (Compose passes them via `env_file` or as an environment variable into the respective container) or set them as a shell variable. Neither compose files nor images contain a secret value.
- **Volume:** `docker compose down` keeps the volume, `docker compose down -v` deletes it. Checking persistence:

  ```bash
  docker compose exec -T server python -c '
  import sqlite3
  con = sqlite3.connect("/data/wedge.db")
  con.execute("CREATE TABLE IF NOT EXISTS probe (v TEXT)")
  con.execute("INSERT INTO probe VALUES (\"persist\")")
  con.commit()'
  docker compose up -d --force-recreate server
  docker compose exec -T server python -c '
  import sqlite3
  print(sqlite3.connect("/data/wedge.db").execute("SELECT * FROM probe").fetchall())'
  ```

- **After code changes:** `sh scripts/docker-build.sh && docker compose up -d` (the stamp step, see build stamp above). `--force-recreate` replaces containers without losing the volume. A `docker compose restart` only restarts the existing containers and **rebuilds nothing** – changes to app or server then remain invisible, the old build keeps running. A direct `docker compose build` aborts without a build stamp (guard in `app/Dockerfile`); `WEDGE_ALLOW_UNSTAMPED=1 docker compose build` deliberately allows an unstamped development build.

**Optional varlock mode** (schema validation at startup + redaction of sensitive values in the logs):

```bash
touch .env.local   # once; enter unencrypted values/overrides (gitignored)
sh scripts/docker-build.sh -f docker-compose.yml -f docker-compose.varlock.yml
docker compose -f docker-compose.yml -f docker-compose.varlock.yml up -d

# with public tunnel: the token lives in .env.local, which compose does not read
# by itself – pass the file explicitly
docker compose --env-file .env.local -f docker-compose.yml -f docker-compose.varlock.yml \
  --profile tunnel up -d
```

Do **not** wrap in `varlock run --`: the wrapper is not equivalent to `--env-file`, it exports the resolved schema into the compose interpolation. That is how the host defaults (`WEDGE_HOST=127.0.0.1`, `WEDGE_DB_PATH=server/data/wedge.db`, `WEDGE_ENV=development`) once reached the server container – 502 through Caddy, database in the container layer. Container values are pinned in `docker-compose.yml` today, so the wrapper is harmless, but it stays an undocumented path.

The override only swaps the server entrypoint (`varlock run -- /usr/local/bin/wedge-server`) and mounts `.env.schema` + `.env.local` read-only. An invalid value prevents startup with a named error message; `@sensitive` values appear redacted in the logs (`▒`). The varlock binary is copied from the versioned image `ghcr.io/dmno-dev/varlock:1.25.0` into the server image (no curl/Node); the app images contain no varlock. In plain mode a small entrypoint adapter (`server/src/server/container_entrypoint.py`) works with the same values – the app code is identical in both modes.

- **Missing `.env.local`:** The mount uses `create_host_path: false`, so Compose aborts with a clear error naming the missing `./.env.local` instead of silently creating a directory there (which used to make varlock fail with `EISDIR` in a restart loop). Create the file, then recreate the container: `docker compose -f docker-compose.yml -f docker-compose.varlock.yml up -d --force-recreate server`.
- **Tunnel token in varlock mode:** Compose interpolates `${WEDGE_TUNNEL_TOKEN}` only from the process environment and from the `.env` file next to the compose file – **never** from `.env.local`. The mounted `.env.local` reaches the server container alone, and the distroless cloudflared image cannot run varlock. The working invocation puts the token into the interpolation by handing compose the file: `docker compose --env-file .env.local -f docker-compose.yml -f docker-compose.varlock.yml --profile tunnel up -d`. `varlock run -- docker compose …` is **not** an equivalent alternative: it injects the resolved schema (host defaults included) into the interpolation and is the source of the loopback/502 incident described under "Container values are pinned". A plain `docker compose …` without `--env-file` gives cloudflared an empty `TUNNEL_TOKEN`, and it exits immediately. Note that `--env-file .env.local` replaces the default `.env` for interpolation – pass both files (`--env-file .env --env-file .env.local`) when variables from `.env` are needed as well. Two silent traps: without `--profile tunnel` the service is not created at all, and with an empty `TUNNEL_TOKEN` cloudflared exits immediately (its logs name the missing token).
- **Values in the container are plaintext:** The varlock mode brings schema validation at startup and log redaction – **no encryption at rest**. Containers have no encryption backend; varlock falls back to an ephemeral file key there. Host-encrypted values (`varlock("local:…")`) therefore fail with `Decryption failed`, and the container starts in a crash loop. The Docker-mounted `.env.local` (or the plain `.env`) therefore contains the values unencrypted; it is gitignored, mounted read-only and never leaves the host.
- **Limit of the secret:** At runtime the sync secret lives in process memory (unavoidable for an inbound secret); varlock protects it in logs and in the agent surface. Dev and prod use different secret values.

**Cloudflare tunnel (public operation):** The tunnel is the third compose service `cloudflared` (profile `tunnel`, image `cloudflare/cloudflared:2026.11.2`, no published port). It is token-based and remotely managed: ingress rules live in the Cloudflare dashboard, only the token is in the repo.

1. **Create tunnel:** In the Zero Trust dashboard under *Networks → Tunnels*, create a tunnel and copy the token.
2. **Store token:** Write `WEDGE_TUNNEL_TOKEN=<token>` into the gitignored `.env` next to the compose file (never commit; `.env.schema` only declares the variable). In the optional varlock mode the token may live in `.env.local` instead – then compose must be started with `--env-file .env.local` (see above), because `.env.local` is not a compose interpolation source on its own and `varlock run -- docker compose …` leaks the host schema into the interpolation.
3. **Ingress rule:** Public hostname → service `HTTP` → `web:80`. The target state `http://web:80` is additionally documented as label `wedge.tunnel.ingress` on the service; the deployment smoke test checks it, cloudflared itself only reads the token.
4. **Start and check:**

   ```bash
   sh scripts/docker-build.sh
   docker compose --profile tunnel up -d
   docker compose ps          # web, server and cloudflared; cloudflared without ports
   ```

   In the dashboard exactly one connector of the tunnel must be healthy; the public hostname serves the app.
5. **Disable the old host-wide service:** If `cloudflared` still runs as a systemd or ad-hoc process, `systemctl disable --now cloudflared` (or stop the service) – otherwise two connectors serve the same tunnel.

- **Missing token:** The tunnel container does not start or aborts immediately; `docker compose --profile tunnel up -d` without `WEDGE_TUNNEL_TOKEN` shows the cloudflared error in the container logs instead of silently continuing without a tunnel. The signature is `"cloudflared tunnel run" requires the ID or name of the tunnel to run` with `restart` flip-flopping (`exited with code 255`): cloudflared then sees **no** token at all. Check what actually arrived in the container with `docker inspect wedge-game-cloudflared-1 --format '{{range .Config.Env}}{{println .}}{{end}}' | grep -c '^TUNNEL_TOKEN=.\+'` (`0` = empty). In the varlock mode this means compose was not started with `--env-file .env.local` (or it ran with `sudo` without `-E`, which drops the environment): `.env.local` alone never reaches the interpolation. `docker compose up -d` without a profile is unaffected and still starts only `web` and `server`.
- **Wrong origin in the dashboard:** `ERR Unable to reach the origin service … dial tcp [::1]:8080: connect: connection refused` with `originService=http://localhost:8080` means the remote-managed ingress still points at the **host's** loopback port instead of the container. The cloudflared container has no process on its own `localhost:8080` (the web port is bound to `127.0.0.1` on the host and listens on `:80` inside the compose network). Fix it in the dashboard: *Networks → Tunnels → <tunnel> → Public Hostname → edit* → service type `HTTP`, URL `web:80` – the same target as the label `wedge.tunnel.ingress`. Changing the ingress needs no container restart; cloudflared reloads the remotely managed configuration. Verify with `curl -sS https://<public-host>/api/health`.
- **Rollback:** `docker compose --profile tunnel down` stops the tunnel; `web` and `server` keep running, `curl http://localhost:8080/api/health` stays green, the public hostname no longer answers.
- **Limit:** DNS, public hostname, edge settings (WAF, Access) and the ingress rules stay in the dashboard; a later switch to a local `config.yml` would be its own change. The token is readable by anyone with Docker/root access on the VM – unavoidable for a runtime secret.

### Pulling published images

The complete operator runbook for a fresh host – prerequisites, `.env`, pull, start, verification, updates, pinning/rollback, data safety, migration and troubleshooting – lives in [`docs/host-setup.md`](docs/host-setup.md); everything below is command-identical to it.

The two images are also published to public Docker Hub as `bigmcjoe/wedge-game-web` and `bigmcjoe/wedge-game-server`, so a host can deploy without a full checkout, Node or the Python toolchain – the compose file is all the host needs, secrets stay in a gitignored `.env` next to it. The pull stack is a separate file, not an addition to the build stack: `docker-compose.pull.yml` replaces `docker-compose.yml` on the target host, and it keeps the project name, the `wedge-data` volume, the pinned container values, the loopback web port and the `cloudflared` profile – a host switching from building to pulling keeps its containers and its database.

```bash
# on the deployment host – update and start (the complete rollout)
docker compose -f docker-compose.pull.yml pull
docker compose -f docker-compose.pull.yml --profile tunnel up -d   # without the profile: web + server only
docker compose -f docker-compose.pull.yml ps                       # web, server and cloudflared
curl http://localhost:8080/api/health                              # {"status":"ok"}
```

- **Tags:** each publish run pushes two tags per image – the 7-character short commit SHA (e.g. `1a2b3c4`) and `latest` – with both SHA tags pushed **before** the first `latest` tag. A run that dies in between therefore never leaves `latest` on a digest whose commit tag is missing, and `web`/`server` never become a mixed pair. `latest` moves with every merge to `master`; tag, footer stamp in the settings and `git rev-parse --short=7 HEAD` name the same commit.
- **Pinning and rollback:** set the two `image:` lines to a commit tag and pull again – a visible, reviewable diff instead of a hidden variable:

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
  ```

  `docker compose -f docker-compose.pull.yml down` (without `-v`) keeps the volume, so the SQLite data survives an update and a rollback.
- **Publishing:** `.github/workflows/docker-publish.yml` runs on every push to `master` and on `workflow_dispatch` (manual run = republish the current `master`), builds `linux/amd64` only and is push-only: there is no deploy step, a running host changes only when someone pulls. The YAML only orchestrates the repo scripts – `sh scripts/docker-build.sh` (stamped build) and `sh scripts/docker-push.sh` (retag, push); locally the same two commands publish, after `docker login`.
- **Secrets and variables** (created once per owner, never in a repo file):
  - `DOCKERHUB_TOKEN` – **secret**. Docker Hub → *Account Settings → Personal access tokens* → new token with scope **"Repo Read & Write"**; never the account password.
    - Gitea: **Org Settings → Actions → Secrets**, or **User Settings → Actions → Secrets**. Secrets at org/user level are visible to **all repositories of that owner**.
    - GitHub: **Settings → Secrets and variables → Actions → Secrets** (repository or organization level).
  - `DOCKERHUB_NAMESPACE` – **variable**, value `bigmcjoe`, **required**. Gitea: **Org Settings → Actions → Variables** (or **User Settings → Actions → Variables**); GitHub: **Settings → Secrets and variables → Actions → Variables**. There is no literal fallback: without it the login step receives an empty user name and fails, and `scripts/docker-push.sh` aborts with a message naming `DOCKERHUB_NAMESPACE` – nothing is tagged or pushed. Set it at every level the publishing host reads (Gitea org/user, GitHub org/repo).
- **One workflow file:** the publish workflow exists only as `.github/workflows/docker-publish.yml`. GitHub Actions reads that path natively; Gitea Actions discovers the same file because its `WORKFLOW_DIRS` default is `.gitea/workflows,.github/workflows` and it reads the **first existing** directory – with no `.gitea/workflows/` in the repository, the `.github` copy runs on both hosts. Never add `.gitea/workflows/` without mirroring the file byte-identically: as soon as the directory exists, Gitea stops reading `.github/workflows/` and executes the copy (silent shadowing). `server/tests/test_workflow_layout.py` fails on a stray or drifted copy; a customised `WORKFLOW_DIRS` without `.github/workflows` in `[actions]` of `app.ini` must be corrected, otherwise the workflow never shows up in the repository's Actions UI.
- **Docker Hub pull limits:** anonymous pulls are limited to 100 per 6 hours per IP, authenticated pulls to 200. One deployment host pulling a few layers per update stays far below that; for a shared egress IP the remedy is a one-time login on the host:

  ```bash
  docker login   # the limits then apply to the account instead of the IP
  ```

### Dev tunnel (ephemeral HTTPS for phone tests)
The fourth compose service `cloudflared-dev` (profile `dev-tunnel`) is a token-less Cloudflare Quick Tunnel: no Cloudflare account, no `WEDGE_TUNNEL_TOKEN`, no DNS. It uses the same pinned `cloudflare/cloudflared` image as production, reaches `web` via the compose network (`--url http://web:80`, no published port) and logs a random `https://<name>.trycloudflare.com` URL. **Default and production starts stay unchanged:** `docker compose up -d` still runs only `web` and `server`, and `--profile tunnel` still contains only the token-based `cloudflared`.

```bash
sh scripts/dev-tunnel.sh up              # stamped build + --profile dev-tunnel up, prints the tunnel URL
sh scripts/dev-tunnel.sh up --no-build   # start with the existing images
sh scripts/dev-tunnel.sh url             # re-print the URL from the logs
sh scripts/dev-tunnel.sh stop            # stop only cloudflared-dev; web/server keep running
```

Plain equivalents: `sh scripts/docker-build.sh`, `docker compose --profile dev-tunnel up -d`, then read the URL with `docker compose logs cloudflared-dev | grep -oE 'https://[a-z0-9-]+\.trycloudflare\.com[^ ]*' | head -n1`, rollback with `docker compose stop cloudflared-dev`. A tunnel restart can mint a new URL – read the logs again after every `up`.

**Phone test:** open the URL in Safari and enter it **manually** as the server URL in the app's sync settings (the prefilled `https://tincher.de` is untouched; the app is not auto-configured). After each code change re-run `up` – the image must be rebuilt. **Only one stack per machine:** the fixed compose project name `wedge-game` shares container names, the `wedge-data` volume and the loopback port `127.0.0.1:8080` across all checkouts/worktrees – stop the other stack first (`docker compose down`, the volume is kept).

**Magic links arrive in the real inbox:** testing `multi` auth needs the one-time SMTP relay in the gitignored root `.env` (`WEDGE_AUTH_MODE=multi` plus `WEDGE_SMTP_HOST`/`WEDGE_SMTP_PORT`/`WEDGE_SMTP_USERNAME`/`WEDGE_SMTP_PASSWORD`/`WEDGE_SMTP_FROM`; no `.env.schema` or server change). The email then lands in the tester's real mailbox with a link like `https://<name>.trycloudflare.com#verify=…` – a dedicated test address keeps relay volume low, and occasional spam placement is part of what the test shows. `dev-tunnel.sh up` warns (naming variables, never values) when `multi` is set but `WEDGE_SMTP_HOST`/`WEDGE_SMTP_FROM` are missing, before starting the build.

**Auth derives from the tunnel Host (`multi` mode only):** requests whose `Host` header is a strict single-label `*.trycloudflare.com` hostname (lower-cased; no port, no nested labels, no suffix lookalikes such as `trycloudflare.com` itself or `a.b.trycloudflare.com`) use that hostname as WebAuthn relying-party id, origin `https://<host>` and magic-link base instead of the configured values (`effective_auth_settings` in `server/src/server/auth/config.py`, applied in `_multi_settings`). Every other host keeps the configured values, and multi-mode startup validation is unchanged – on a tunnel test instance the placeholders in `WEDGE_AUTH_RP_ID`/`WEDGE_AUTH_ORIGIN`/`WEDGE_AUTH_MAGIC_LINK_URL` suffice because tunnel requests override exactly those three fields; the `.env` SMTP relay must be real. **Passkey caveat:** passkeys registered on a tunnel hostname are bound to that relying-party id and die with it – after a tunnel restart or on `tincher.de` they no longer work; use the magic link to recover and register a fresh passkey per run. Caddy forwards the original `Host` to FastAPI unmodified; only if a live check disproves that would `header_up Host {http.request.host}` need to be added to the `/api/*` handler in `app/Caddyfile`.

The deployment smoke (`app/e2e/deployment.spec.js`, run against the started stack via `E2E_BASE_URL=http://localhost:8080`) checks the `dev-tunnel` compose model: pinned image, profile separation, no published ports, target `http://web:80`, no token; the host derivation itself is covered by `server/tests/test_dev_tunnel_auth.py`.

### Troubleshooting: The browser still shows the old build

`docker compose restart` rebuilds nothing; after code changes always use `sh scripts/docker-build.sh && docker compose up -d` (see above). Whether the browser or the installed PWA really runs the new state is shown by the build stamp at the bottom of the settings. Without looking into the app, this one-liner checks the served index asset:

```bash
curl -s https://your-server.example/ \
  | grep -oE '/assets/index-[A-Za-z0-9_-]+\.js' | head -n 1 \
  | xargs -I{} curl -s "https://your-server.example{}" \
  | grep -oE '[0-9a-f]{7} [0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9:.]+Z|preventScroll' | sort -u
```

Expected is the current `git rev-parse --short HEAD` with UTC build time; `preventScroll` confirms the settings draft fix in the bundle. If both are missing, the edge or browser still delivers an old `index.html`: on Cloudflare purge the cache for `/` or `index.html`, close the installed PWA completely once and reopen it (the service worker loads `sw.js` with `updateViaCache: 'none'`) and reload the page.

## Project structure

- `.env.schema` – declared project configuration (types, defaults, sensitivity; no secrets)
- `app/` – Vite PWA with service worker and manifest
- `app/src/i18n/` – i18next instance, language catalogs (`locales/de.json`, `locales/en.json`), the English error catalog (`locales/errors.json`) and format helpers
- `server/src/server/api/` – FastAPI app factory and endpoints
- `server/src/server/env.py` – generated, typed env module (from `.env.schema`)
- `server/src/server/training/` – placeholder for the ML training pipeline
- `server/data/` – SQLite database (gitignored, except `.gitkeep`)
- `server/models/` – ML models (gitignored, except `.gitkeep`)

## Conventions

- In `app/`, no JS framework is deliberately used.
- Python dependencies are managed exclusively via `uv`.
- Commits are small and focused.
