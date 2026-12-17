# Design

## Context

The app is a vanilla-JS offline-first PWA with a hash router (`app/src/ui/router.js`), bundled JSON i18n catalogs (`app/src/i18n/locales/{de,en}.json`, parity enforced by `app/src/i18n/index.test.js`) and per-view renderers under `app/src/ui/`. The settings index (`configIndexView.js`) already renders a footer (`#settings-footer`) with the build stamp. The server is FastAPI + SQLite behind Caddy and a Cloudflare Tunnel; multi-user auth stores email addresses, hashed magic-link codes and session tokens, and passkey public keys; there is no deletion endpoint. Docker logs for the server container are unbounded today. The repository is public and its images are published to Docker Hub for pull-based self-hosting, so no controller identity may be committed or baked into an image. Facts were collected in a client and a server audit; the notice MUST only state what the code actually does.

## Goals / Non-Goals

**Goals:**

- A complete, readable, bilingual in-app privacy notice available offline, linked from the settings index footer.
- Truthful statements about local storage, voice processing, sync/account data, processors, third-country transfers and retention — including the fact that server-side erasure works via email request.
- Controller identity configured at runtime on the server, never committed and never baked into published images, so pull-only self-hosters set `WEDGE_LEGAL_*` in their host `.env` and recreate the server without rebuilding.
- Bounded server logs via compose log rotation in both the build and pull-based deployment files.
- Full unit/E2E coverage and i18n parity.

**Non-Goals:**

- Legal advice or a final legally reviewed document (the text is a draft for the operator's review).
- Building an account-deletion endpoint or automatic cleanup of expired tokens/magic-link rows (separate change; the notice describes the email request path instead).
- An Impressum, consent banner, cookie UI or analytics opt-in (none needed: no cookies, no tracking, no analytics).
- Changing the five settings group rows or adding footer links on setup/history (decision: settings index footer only).
- Runtime configuration of the deployment-specific processor/hosting prose (sections 7–8); operators with different infrastructure fork and adapt the catalogs and build their own image.

## Decisions

### 1. Top-level hash route `#/datenschutz`

A top-level route (`{ view: 'privacy' }`) rather than a settings subpage: the notice is a legal document, not a setting, and the settings subpages are group screens with autosave/draft semantics. The German slug matches the existing slug convention even in English UI (all routes use German slugs). The route is a normal hash fragment, so the precached app shell serves it offline without a server rewrite. Back uses the router stack (returns to the settings index when opened from there; falls back to setup on a deep link).

### 2. Structured content from the i18n catalogs

The notice text lives entirely in `de.json`/`en.json` under a new `privacy` tree: `privacy.title`, `privacy.updated` (with `{{date}}`), `privacy.placeholders` (localized fallback markers), and `privacy.sections` as an array of `{ title, blocks }` objects whose blocks are `{ p }` paragraphs or `{ ul }` lists. Identity slots are i18next placeholders (`{{name}}`, `{{street}}`, `{{postalCode}} {{city}}`, `{{country}}`, `{{email}}`, `{{origin}}`). `t('privacy.sections', { returnObjects: true, ...values })` returns the interpolated array; `privacyView.js` renders it with `escapeHtml` for every string. Arrays keep the parity test meaningful (both languages must have the same number of sections and paragraphs) and avoid dozens of hand-managed keys. The German text is the authoritative version; the English text is a faithful translation; both keep the same placeholders and fallback markers so the template is visible in either language until configured.

### 3. Factual scope of the notice

Sections: controller (runtime identity, no DPO), overview (offline-first, optional sync), local storage on the device (IndexedDB/Web Storage/Cache Storage, § 25(2) TDDDG, deletion by sign-out/clearing site data/uninstall, iOS eviction), no cookies/tracking/analytics and no third-party content origins, voice input (on-device Vosk WASM, audio not stored/transmitted, microphone only during a session), optional sync and account (sync off by default; shared secret in `single`, email magic link + passkey in `multi`; data categories; session token 30 days; TLS to Cloudflare edge), recipients/processors (own server in Germany; Cloudflare Inc./Germany GmbH as tunnel/TLS/edge provider; Google Ireland/LLC for Gmail SMTP magic-link delivery; EU-US DPF/SCC third-country basis), retention (server account/sync data until erasure request by email; token TTL; expired/revoked rows remain invalid until deletion; logs: uvicorn access log, Docker json-file rotation 10 MB × 3 files; no backups in repo), data-subject rights (Art. 15–21, 77; CSV export as portability aid; local deletion self-service; server deletion by email), no automated decision-making/profiling (Art. 22), voluntariness and changes/date.

### 4. Footer link only on the settings index

`renderIndexView` gets an `onOpenPrivacy` prop and renders `<button type="button" class="privacy-link" id="open-privacy">` inside `#settings-footer` next to the build stamp. The five settings rows stay unchanged (existing specs pin exactly five). `appConfigScreen.js` passes `onOpenPrivacy: () => router.navigate({ view: 'privacy' })`. Leaving settings to the legal screen drops an unsaved settings draft like any other settings exit (existing `cleanupLeftView` behaviour).

### 5. Compose log rotation

Add to `services.server` in both `docker-compose.yml` (build stack) and `docker-compose.pull.yml` (published-image stack):

```yaml
logging:
  driver: json-file
  options:
    max-size: "10m"
    max-file: "3"
```

This is the Docker default driver with explicit bounds; the notice states the criteria without claiming a fixed day count. `test_compose_container_values.py` scans only the `environment` block and stays unaffected. The pull variant has no `build:` block, so it must repeat the same block or the pull-based deployment would contradict the notice.

### 6. Public, neutral images: controller identity is runtime server config

The repository is public and reusable by other hosters, including via the published Docker Hub images. Controller name, street, postal code, city, country (ISO 3166-1 alpha-2, localized via `Intl.DisplayNames`), contact email and the notice month (`YYYY-MM`, localized via `Intl.DateTimeFormat`) are **not committed and never build args**:

- **Server:** `server/legal_config.py` reads and trims the `WEDGE_LEGAL_*` variables from the resolved runtime configuration (plain container adapter passes them through; varlock injects them from the schema). `create_app` stores the resolved identity and exposes it unauthenticated at `GET /api/legal-config` with `Cache-Control: no-store`. The server's existing `env_file: .env` (plain mode) / mounted `.env.local` (varlock override) means both `docker-compose.yml` and `docker-compose.pull.yml` receive the values from the host `.env` — no web build args exist, so setting variables and recreating the server changes the identity without rebuilding anything.
- **App:** `app/src/legalConfig.js` fetches `/api/legal-config` at app boot with `cache: 'no-store'`, normalizes/trims the fields and caches them in `localStorage` under `wedge.legalConfig`. Cached values are read synchronously for the first render so an installed PWA works offline; a successful boot fetch refreshes the cache and re-renders the notice if it is open. Without endpoint or cache the notice renders localized placeholders from `privacy.placeholders` (`[PLATZHALTER: …]` / `[PLACEHOLDER: …]`); development tests/preview use that fallback. The instance URL is derived from `location.origin` (the app is served by its instance) instead of hardcoding `tincher.de`.
- **Guard at startup, not build:** `scripts/check-legal-config.sh` is called by `server/entrypoint.sh` before uvicorn starts (also in varlock mode, because varlock runs the same script after resolving the env). Missing or malformed values abort container startup and name the missing/invalid variables; only `WEDGE_ALLOW_LEGAL_PLACEHOLDERS=1` deliberately serves the placeholder template with a warning. `app/Dockerfile`, `app/vite.config.js`, `docker-compose.yml` and `.github/workflows/docker-publish.yml` carry no legal build args or legal Actions variables — published images stay generic.
- **Declared in `.env.schema`:** all `WEDGE_LEGAL_*` names get type/description with empty defaults (no secrets), and `server/src/server/env.py` is regenerated.
- **Template sections:** sections 7–8 describe the `tincher.de` example deployment (Cloudflare, Gmail, own server in Germany, retention/log details); README, AGENTS and `docs/host-setup.md` document that self-hosters with different infrastructure must review and adapt them in both catalogs via a fork/build. No conditional legal-prose generation is attempted.

### 7. Testing

- Unit: `privacyView.test.js` (renders sections, escaping, back wiring, configured identity in de/en, placeholder fallback), `legalConfig.test.js` (normalize/fetch no-store/cache fallback/country/date/origin), `legalGuard.test.js` (guard accepts complete values, rejects missing/invalid, respects the opt-in), router tests for `#/datenschutz` parse/format/deep link, i18n parity test covers the new tree automatically.
- Server: `test_legal_config.py` (trim/load, unauthenticated endpoint + `no-store`, startup guard wired in entrypoint/Dockerfile, web image/build config carries no legal identity), `test_container_entrypoint.py` (plain env passes legal values through), workflow layout test (publish workflow has no legal build variables).
- E2E: `app/e2e/privacy.spec.js` (German default via `helpers/lang.js`): open settings → click `#open-privacy` → URL `#/datenschutz`, heading „Datenschutzerklärung“, key content visible with the localized placeholders of a local build (no endpoint); runtime `/api/legal-config` response renders configured identity and caches it for offline reload; back returns to the settings index; switch to English via `pinBrowserLanguage` and verify English notice; deep link `#/datenschutz` works and back falls back to setup; offline availability from the precached shell.
