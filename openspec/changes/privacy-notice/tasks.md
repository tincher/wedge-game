## 1. Privacy notice content and view

- [x] 1.1 Add the bilingual `privacy` tree to `app/src/i18n/locales/de.json` and `en.json` (title, date, sections array covering controller placeholders, overview, local storage, no cookies/tracking, voice, sync/account, recipients/processors incl. Cloudflare and Gmail, retention incl. email erasure and log rotation, rights, complaint, no automated decisions, changes); verify `cd app && npm test` (i18n parity passes) and the `[PLATZHALTER:`/`[PLACEHOLDER:` markers are present in both catalogs
- [x] 1.2 Implement `app/src/ui/privacyView.js` rendering the header (`#privacy-back`), sections, paragraphs and lists from the catalog with `escapeHtml`, plus a unit test `privacyView.test.js`; verify `cd app && npm test` green

## 2. Routing and footer link

- [x] 2.1 Add the `privacy` view route `#/datenschutz` to `app/src/ui/router.js` (`parseHash`/`formatRoute`) with router tests, and wire it in `app/src/ui/app.js` (`loadView`, `mountView`, `state.view` docs); verify deep link and back fallback with unit tests
- [x] 2.2 Add the privacy link `#open-privacy` to the settings index footer in `app/src/ui/configIndexView.js` (prop `onOpenPrivacy` passed from `app/src/ui/appConfigScreen.js`) with styling in `app/src/style.css`, keeping the five group rows unchanged; verify `cd app && npm test` green

## 3. Server log rotation

- [ ] 3.1 Add a `json-file` logging block (`max-size: "10m"`, `max-file: "3"`) to `services.server` in `docker-compose.yml` and the published-image `docker-compose.pull.yml` without touching the pinned environment; verify `varlock run -- uv run --project server pytest` green and `docker compose config --format json` shows the logging options (blocks added; `docker compose --profile tunnel config` and `docker compose -f docker-compose.pull.yml --profile tunnel config` both show `json-file` 10m/3, `varlock load` passes; server pytest not run in this sandbox because `uv` is unavailable)

## 4. E2E and verification

- [ ] 4.1 Add `app/e2e/privacy.spec.js` covering the footer link, German and English notice content incl. placeholders, back to the settings index, deep link and back fallback; verify `cd app && npm test` and `cd app && npm run test:e2e` green including the new spec (spec added and unit tests are green; Playwright could not launch Chromium in this sandbox because system libraries `libnspr4.so`/`libnss3.so` are missing — run `cd app && npm run test:e2e` on the host)
- [x] 4.2 Run the build (`cd app && npm run build`) and confirm the privacy notice text is part of the precached bundle; summarise the placeholders the operator must fill before publication

## 5. Build-time identity for a public, self-hostable repository

- [x] 5.1 Add `WEDGE_LEGAL_*` build variables to `.env.schema` (empty defaults, no secrets), regenerate `server/src/server/env.py`, and pass them through `docker-compose.yml` web build args and `app/Dockerfile` ARG/ENV; verify `varlock load` validates and the generated module compiles
- [x] 5.2 Add `scripts/check-legal-config.sh` (complete values valid; missing/invalid abort with the variable names; `WEDGE_ALLOW_LEGAL_PLACEHOLDERS=1` warns and allows) and call it in `app/Dockerfile` before `npm run build`; verify with unit tests in `app/src/legalGuard.test.js`
- [x] 5.3 Implement `app/src/legalConfig.js` and `app/vite.config.js` `__WEDGE_LEGAL__` injection; convert `privacy` catalogs to `{{…}}` slots with localized `privacy.placeholders`; derive the instance URL from `location.origin`; verify `privacyView.test.js` and `legalConfig.test.js` cover configured identity, localization, fallback placeholders and escaping, and `npm run build` with/without env bakes the right values
- [x] 5.4 Document the build-time privacy identity, guard/opt-in and the template requirement for sections 7–8 (processors/hosting) in `README.md` and `AGENTS.md`; verify the README contains the variable list and warnings
