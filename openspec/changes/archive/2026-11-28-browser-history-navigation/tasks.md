# Tasks

## Group 1 — Specifications

- [x] 1.1 Delta `specs/screen-routing/spec.md`: URL schema, history (back/forward/first screen), deep link/reload (also offline), in-app back without duplicate entries, draft safety, no history entries from in-place renders.
- [x] 1.2 Delta `specs/e2e-tests/spec.md` in the WHEN/THEN style of `openspec/specs/e2e-tests/spec.md`, naming `app/e2e/navigation.spec.js` and the scenario „Alle E2E-Tests laufen grün“.
- [x] 1.3 Run `openspec validate browser-history-navigation --strict`.

## Group 2 — Router and app integration

- [x] 2.1 `app/src/ui/router.js`: `parseHash`, `formatRoute` (German slug schema, setup without fragment), `createRouter` with push/replace, `popstate`/`hashchange`, index marker in the history state, `back(fallback)` with immediate application and suppressed follow-up pop, canonisation of unknown routes.
- [x] 2.2 `app/src/ui/app.js`: apply the initial route from the URL (instead of always rendering setup); `applyRoute` as the only place that sets `state.view`/`state.configScreen`, including data loading, serialisation, focus and draft discarding when leaving the settings.
- [x] 2.3 Convert navigations: `openConfig`, `navigateConfig`, `backFromConfig`, setup/sessions/stats handlers, `handleStartSession`, `handleEndSession` (replace to statistics), `openSessionReview`; restore session/statistics deep links from IndexedDB, redirect a finished session to statistics, resume a running session, stop microphone/countdown when leaving.
- [x] 2.4 No additional dependency, no view/style/server change.

## Group 3 — Unit tests

- [x] 3.1 `app/src/ui/router.test.js`: parse/format of every route, roundtrip, unknown/empty route, initial deep link without a new entry, push on navigation, no entry for the same route, back applies immediately and suppresses the follow-up pop, pop/forward applies the URL route, back at index 0 replaces without an entry (history length unchanged).
- [x] 3.2 `app/src/ui/app.test.js`: fake history/fake location in the setup; tests for deep-link start in a settings subpage, one history entry per screen change, draft discarding when leaving the settings and preservation when switching index ↔ subpage.
- [x] 3.3 Gate: `cd app && npm test` green.

## Group 4 — E2E and verification

- [x] 4.1 `app/e2e/navigation.spec.js`: open settings → URL `#/einstellungen` → browser back → setup; open sessions → `#/sessions` → back → setup; forward restores the screen; settings subpage in the history (index → subpage → back → index → back → setup); deep-link reload (`#/einstellungen/sync` and `#/sessions`) including offline after an active service worker; in-app back updates the URL and creates no duplicate entries; draft survives index ↔ subpage; session/statistics deep link (reload resumes the running session, statistics loads from IndexedDB); existing flow (creating a club) unchanged.
- [x] 4.2 Gate: `cd app && npm run test:e2e` green (builds the bundle) including `navigation.spec.js`; existing specs green unchanged.
- [x] 4.3 Wrap-up: `cd app && npm test`, `cd app && npm run test:e2e`, `openspec validate browser-history-navigation --strict`; `git status` without scratch files.
- [x] 4.4 Commits: specs, routing, unit tests, E2E separately on `fix/browser-back-navigation`.
