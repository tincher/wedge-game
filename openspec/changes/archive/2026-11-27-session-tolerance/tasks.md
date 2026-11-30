# Tasks

## 1. Settings: Default Mode and Value

- [x] 1.1 `settingsRepo`: add new field `thresholdMode` ('absolute' | 'percent', default 'absolute'); `threshold`/`thresholdUnit` remain. Verify: vitest – defaults and update of `thresholdMode` work
- [x] 1.2 `configView`: mode selection (absolute/percentage) + value input; validate absolute as integer (error message on decimal), allow decimal values for percentage; unit display only in absolute mode. Verify: vitest – mode switch, validation and saving correct

## 2. Session Setup and Data Model

- [x] 2.1 `sessionsRepo`/`sessionMachine`: store session fields `toleranceMode`, `tolerance`, `toleranceUnit` at start; convert the absolute default exactly into the session unit (1 yd = 0.9144 m, no rounding); percentage takes over the value and stores the session unit as `toleranceUnit`. Verify: vitest with fake-indexeddb – fields stored correctly, conversion exact
- [x] 2.2 `setupView`: threshold override (mode + value, pre-filled from the settings) in the setup; changes affect only the session, not the settings. Verify: vitest – override is adopted, settings remain unchanged; without override the default applies

## 3. Statistics: Mode-Dependent, Exact Check

- [x] 3.1 `logic/stats.js`: `computeStats` receives the session's own threshold (mode, value, unit); within check mode-dependent and without rounding (convert absolute threshold exactly into the display unit; percentage against target × value / 100). The Ø deviation remains rounded. Verify: vitest – absolute/percent, edge cases (deviation exactly equal to threshold), unit switch; example target 80/actual 74: within at 10 %, outside at 5 yd
- [x] 3.2 `statsView`/`app.js`: statistics use the session's threshold instead of the global settings; display (hit %, Ø) unchanged. Verify: vitest – session with deviating threshold shows correct percentages; existing statsView tests green

## 4. Verification

- [x] 4.1 Entire app suite green (`npm test`); E2E flow: start a session with percentage threshold, record shots, check the summary. Verify: suite green; hit display matches the exact mode-dependent check
- [x] 4.2 E2E: `app/e2e/session-tolerance.spec.js` (Playwright) according to the e2e-tests spec DELTA – setup pre-fill, override only per session, exact percent/absolute evaluation in the summary, persistence across reload. Verify: `npm run test:e2e` green, incl. new spec
- [x] 4.3 Manual iPhone test: operate the setup override, end the session, check the summary offline. Verify: threshold remains stored with the session and is evaluated correctly — manual iPhone test waived by the user (2026-11-27), covered automatically via 4.2 + offline.spec.js
