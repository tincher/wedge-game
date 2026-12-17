## 1. Privacy notice content and view

- [x] 1.1 Add the bilingual `privacy` tree to `app/src/i18n/locales/de.json` and `en.json` (title, date, sections array covering controller placeholders, overview, local storage, no cookies/tracking, voice, sync/account, recipients/processors incl. Cloudflare and Gmail, retention incl. email erasure and log rotation, rights, complaint, no automated decisions, changes); verify `cd app && npm test` (i18n parity passes) and the `[PLATZHALTER:`/`[PLACEHOLDER:` markers are present in both catalogs
- [x] 1.2 Implement `app/src/ui/privacyView.js` rendering the header (`#privacy-back`), sections, paragraphs and lists from the catalog with `escapeHtml`, plus a unit test `privacyView.test.js`; verify `cd app && npm test` green

## 2. Routing and footer link

- [x] 2.1 Add the `privacy` view route `#/datenschutz` to `app/src/ui/router.js` (`parseHash`/`formatRoute`) with router tests, and wire it in `app/src/ui/app.js` (`loadView`, `mountView`, `state.view` docs); verify deep link and back fallback with unit tests
- [x] 2.2 Add the privacy link `#open-privacy` to the settings index footer in `app/src/ui/configIndexView.js` (prop `onOpenPrivacy` passed from `app/src/ui/appConfigScreen.js`) with styling in `app/src/style.css`, keeping the five group rows unchanged; verify `cd app && npm test` green

## 3. Server log rotation

- [x] 3.1 Add a `json-file` logging block (`max-size: "10m"`, `max-file: "3"`) to `services.server` in `docker-compose.yml` and the published-image `docker-compose.pull.yml` without touching the pinned environment; verify server pytest green and `docker compose config --format json` shows the logging options (done: server suite 276 passed; both compose models show `json-file` 10m/3; `varlock load` passes)

## 4. E2E and verification

- [ ] 4.1 Add `app/e2e/privacy.spec.js` covering the footer link, German and English notice content incl. placeholders, back to the settings index, deep link and back fallback; verify `cd app && npm test` and `cd app && npm run test:e2e` green including the new spec (spec added and unit tests are green; Playwright could not launch Chromium in this sandbox because system libraries `libnspr4.so`/`libnss3.so` are missing — run `cd app && npm run test:e2e` on the host)
- [x] 4.2 Run the build (`cd app && npm run build`) and confirm the privacy notice text is part of the precached bundle; summarise the placeholders the operator must fill before publication

## 5. Runtime controller identity for neutral published images

- [x] 5.1 Add `server/src/server/legal_config.py` and the unauthenticated `GET /api/legal-config` route (`Cache-Control: no-store`, field trimming), pass `WEDGE_LEGAL_*` through the plain container env adapter, and cover load/endpoint/plain-env in `server/tests/test_legal_config.py` and `test_container_entrypoint.py`
- [x] 5.2 Replace the build-time app config in `app/src/legalConfig.js` with the same-origin `/api/legal-config` boot fetch (`cache: 'no-store'`), `localStorage` cache for offline rendering and localized placeholder fallback; wire `app/src/ui/app.js` and `privacyView.js`; cover normalize/fetch/cache/fallback in `legalConfig.test.js` and keep `privacyView.test.js` green; verify `cd app && npm test` and `npm run build`
- [x] 5.3 Remove legal build args/define from `app/Dockerfile`, `app/vite.config.js` and the `docker-compose.yml` web service and legal variables from `.github/workflows/docker-publish.yml`; call `scripts/check-legal-config.sh` from `server/entrypoint.sh` (copied in `server/Dockerfile`) with updated startup wording; verify `legalGuard.test.js`, `test_workflow_layout.py`, `test_legal_config.py`, `varlock load` and `openspec validate privacy-notice`
- [x] 5.4 Update `.env.schema` comments/regenerate `server/src/server/env.py` and document the runtime identity, pull-only `.env` setup, startup guard/opt-in and fork requirement for sections 7–8 in `README.md`, `AGENTS.md` and `docs/host-setup.md`; verify the docs name the variables and that build/pull compose configs carry the log rotation without legal web build args
- [ ] 5.5 Add the runtime-identity/cached-offline scenarios to `app/e2e/privacy.spec.js` and verify `cd app && npm run test:e2e` green on the host (Playwright cannot launch Chromium in this sandbox because `libnspr4.so`/`libnss3.so` are missing)
