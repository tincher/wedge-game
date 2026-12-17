# Proposal

## Why

Wedge Game processes personal data on the device (training records, settings, microphone audio) and optionally on the operator's own sync server (email address, passkey metadata, session tokens, synced training data, technical logs), and the PWA is publicly reachable under `https://tincher.de`. Neither the app nor the server contains a privacy notice, although Art. 13 GDPR (and § 25 TDDDG for terminal-equipment storage) require transparent, easily accessible information for a private operator in Germany. In addition, the server container's Docker logs currently accumulate without rotation, which conflicts with data minimisation.

## What Changes

- **In-app privacy notice as a template**: a new localized screen at `#/datenschutz` (hash route, precached, works offline) reachable from a link in the settings index footer. The notice covers controller details, local storage on the device, no cookies/tracking/analytics, on-device voice processing, optional sync and multi-user accounts (email magic link via Gmail SMTP, passkeys, server-side session tokens), recipients/processors (Cloudflare, Google), third-country transfer, retention (including erasure by email request because the server has no deletion endpoint yet), data-subject rights, right to complain, no automated decision-making and change notice.
- **Build-time controller identity for a public repo**: the repository is public and other people may host their own instance. Controller name, street, postal code, city, country, contact email and revision month therefore come from build-time `WEDGE_LEGAL_*` variables (gitignored `.env`/build args, injected via Vite), never from committed catalogs. Development/test builds show localized placeholders; container builds abort via `scripts/check-legal-config.sh` unless the identity is complete (or `WEDGE_ALLOW_LEGAL_PLACEHOLDERS=1` is set deliberately). The instance URL is derived from `location.origin`; sections 7–8 (processors/hosting) stay a documented template that self-hosters must review and adapt.
- **Log rotation**: the compose `server` service gets a `json-file` logging block (`max-size: 10m`, `max-file: 3`), so technical server logs are bounded and the notice can truthfully describe a criteria-based retention.
- **Bilingual copy**: German (authoritative) and English texts live in the existing `de.json`/`en.json` catalogs and pass the catalog parity test.
- **Rules**: modified capabilities for the new route (`screen-routing`), the footer link (`settings-screen`), the log rotation (`container-deployment`) and the Playwright coverage (`e2e-tests`).

## Capabilities

### New Capabilities

- `privacy-notice`: The in-app privacy notice screen, its content obligations (facts, placeholders, language parity, offline availability) and its entry point in the settings footer.

### Modified Capabilities

- `settings-screen`: The settings index footer contains a discreet privacy link next to the build stamp (`#open-privacy`), without changing the five group rows.
- `screen-routing`: The route `#/datenschutz` is addressable, deep-linkable and restores the privacy notice offline; back returns to the previous screen (settings index when opened there, setup on a deep link).
- `container-deployment`: The `server` container SHALL rotate its stdout/stderr logs (`json-file`, bounded size and file count) so technical logs do not grow without bound.
- `e2e-tests`: A new Playwright spec `app/e2e/privacy.spec.js` covers the footer link, the notice content, language switching, navigation and back.

## Impact

- **`app/`**: new `src/ui/privacyView.js`, `src/legalConfig.js`, route in `src/ui/router.js`, view wiring in `src/ui/app.js`, footer link in `src/ui/configIndexView.js` and props in `src/ui/appConfigScreen.js`; new `privacy` tree in `src/i18n/locales/de.json` and `en.json`; `vite.config.js` injects `WEDGE_LEGAL_*` via `__WEDGE_LEGAL__`; unit tests for the view/router/legal config/guard and the Playwright spec `e2e/privacy.spec.js`.
- **`docker-compose.yml` / `docker-compose.pull.yml` / `app/Dockerfile` / `scripts/`**: logging options on the `server` service in both the build and published-image stacks; build args for `WEDGE_LEGAL_*` on the web image and new guard `scripts/check-legal-config.sh` called before `npm run build`.
- **`.github/workflows/docker-publish.yml`**: forwards `WEDGE_LEGAL_*` from repository Actions variables into the stamped Build step (no identity values committed; guard aborts when unset).
- **`.env.schema` / `server/src/server/env.py`**: declares the build-only `WEDGE_LEGAL_*` variables (empty defaults, no secrets) and regenerates the committed env module.
- **`README.md` / `AGENTS.md`**: document the build-time privacy identity, the placeholder opt-in and that self-hosters must adapt sections 7–8 (processors/hosting).
- **Out of scope**: no server deletion endpoint (erasure requests are handled by the operator via the contact address named in the notice), no legal advice, no Impressum, no cookie banner (none needed — no cookies/tracking). The controller placeholders MUST be filled in before publication.
