# Proposal

## Why

Wedge Game processes personal data on the device (training records, settings, microphone audio) and optionally on the operator's own sync server (email address, passkey metadata, session tokens, synced training data, technical logs), and the PWA is publicly reachable under `https://tincher.de`. Neither the app nor the server contains a privacy notice, although Art. 13 GDPR (and § 25 TDDDG for terminal-equipment storage) require transparent, easily accessible information for a private operator in Germany. In addition, the server container's Docker logs currently accumulate without rotation, which conflicts with data minimisation. Because the repository is public and the published images are pulled by self-hosters, the notice is a template and the controller identity must not live in git or inside an image: baking it in at build time would give every puller the maintainer's identity and force a fork/rebuild just to set their own.

## What Changes

- **In-app privacy notice as a template**: a new localized screen at `#/datenschutz` (hash route, precached, works offline) reachable from a link in the settings index footer. The notice covers controller details, local storage on the device, no cookies/tracking/analytics, on-device voice processing, optional sync and multi-user accounts (email magic link via Gmail SMTP, passkeys, server-side session tokens), recipients/processors (Cloudflare, Google), third-country transfer, retention (including erasure by email request because the server has no deletion endpoint yet), data-subject rights, right to complain, no automated decision-making and change notice.
- **Runtime controller identity for neutral published images**: the repository is public and other people may host their own instance, including by pulling the published images. Controller name, street, postal code, city, country, contact email and revision month therefore come from runtime server variables `WEDGE_LEGAL_*` (host `.env`/`.env.local`, never committed and never baked into an image). The server exposes them unauthenticated at `GET /api/legal-config`; the app fetches that endpoint at boot and caches the values locally (`localStorage`) so the notice stays readable offline. Pull-only self-hosters set the values in `.env` and recreate the server — no rebuild is needed for the identity. Development/test runs without the endpoint show localized placeholders. The server container startup guard (`scripts/check-legal-config.sh` called by `server/entrypoint.sh`) refuses to start with missing/malformed values unless placeholders are requested deliberately with `WEDGE_ALLOW_LEGAL_PLACEHOLDERS=1`. The instance URL is derived from `location.origin`; sections 7–8 (processors/hosting) stay a documented template that self-hosters with different infrastructure must adapt via a fork/build.
- **Log rotation**: the compose `server` service gets a `json-file` logging block (`max-size: 10m`, `max-file: 3`) in both the build stack (`docker-compose.yml`) and the published-image stack (`docker-compose.pull.yml`), so technical server logs are bounded and the notice can truthfully describe a criteria-based retention.
- **Bilingual copy**: German (authoritative) and English texts live in the existing `de.json`/`en.json` catalogs and pass the catalog parity test.
- **Rules**: modified capabilities for the new route (`screen-routing`), the footer link (`settings-screen`), the log rotation (`container-deployment`) and the Playwright coverage (`e2e-tests`).

## Capabilities

### New Capabilities

- `privacy-notice`: The in-app privacy notice screen, its content obligations (facts, runtime identity, language parity, offline availability) and its entry point in the settings footer.

### Modified Capabilities

- `settings-screen`: The settings index footer contains a discreet privacy link next to the build stamp (`#open-privacy`), without changing the five group rows.
- `screen-routing`: The route `#/datenschutz` is addressable, deep-linkable and restores the privacy notice offline; back returns to the previous screen (settings index when opened there, setup on a deep link).
- `container-deployment`: The `server` container SHALL rotate its stdout/stderr logs (`json-file`, bounded size and file count) in both compose files so technical logs do not grow without bound.
- `e2e-tests`: A new Playwright spec `app/e2e/privacy.spec.js` covers the footer link, the notice content, runtime identity, language switching, navigation and back.

## Impact

- **`app/`**: `src/legalConfig.js` fetches `/api/legal-config` at boot with a `no-store` request and caches the normalized identity in `localStorage` for offline rendering, with localized placeholder fallback; `src/ui/privacyView.js` renders from that runtime config; `src/ui/app.js` loads the config into state and re-renders an open notice on refresh; route in `src/ui/router.js`, footer link in `src/ui/configIndexView.js` and props in `src/ui/appConfigScreen.js`; new `privacy` tree in `src/i18n/locales/de.json` and `en.json`; unit tests for the view/router/legal config/guard and the Playwright spec `e2e/privacy.spec.js`. `vite.config.js` and `app/Dockerfile` stay identity-neutral (no legal build args/define).
- **`server/`**: new `src/server/legal_config.py` reads the trimmed runtime `WEDGE_LEGAL_*` values and `api/__init__.py` exposes the unauthenticated `GET /api/legal-config` route (`Cache-Control: no-store`); `container_entrypoint.py` passes the plain-env values through to the generated env module; `entrypoint.sh` calls `scripts/check-legal-config.sh` before uvicorn and the server `Dockerfile` ships the script.
- **`docker-compose.yml` / `docker-compose.pull.yml`**: logging options on the `server` service in both stacks; the server's existing `env_file: .env` (and the varlock `.env.local` mount) supplies the runtime identity — no legal web build args, so pull-only hosts only set variables.
- **`.github/workflows/docker-publish.yml`**: publishes identity-neutral images; no legal build variables (only `DOCKERHUB_NAMESPACE` and `DOCKERHUB_TOKEN`).
- **`.env.schema` / `server/src/server/env.py`**: declares the runtime `WEDGE_LEGAL_*` variables (empty defaults, no secrets) and regenerates the committed env module.
- **`README.md` / `AGENTS.md` / `docs/host-setup.md`**: document the runtime identity, the startup guard/opt-in, that pull-only self-hosters set `WEDGE_LEGAL_*` in `.env`, and that self-hosters with different infrastructure must fork and adapt sections 7–8 (processors/hosting).
- **Out of scope**: no server deletion endpoint (erasure requests are handled by the operator via the contact address named in the notice), no legal advice, no Impressum, no cookie banner (none needed — no cookies/tracking), no runtime configuration of the processor/hosting prose. The `WEDGE_LEGAL_*` values MUST be set on the host before serving the notice.
