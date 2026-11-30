# Tasks

## Group 1 — Classify start errors and explain them in German (P1)

- [x] 1.1 `app/src/main.js`: pure classification function `classifyStartError(error)` with the three classes `storage` (missing/blocked IndexedDB, `InvalidStateError`/`UnknownError`/`NotAllowedError`, message names `indexedDB`/`IDB`), `quota` (`QuotaExceededError`) and `unknown`; return cause line and action line with the texts from `specs/app-startup/spec.md`.
- [x] 1.2 `app/src/main.js`: `renderStartError` renders `h1` „Die App konnte nicht gestartet werden.“, `.boot-error-message` (cause), `.boot-error-hint` (action), `<details class="boot-error-details">` with `<summary>Technische Details</summary>` and the raw `error.message` as a text node as well as `.boot-error-retry` „Erneut laden“; raw text must no longer stand in `.boot-error-message`.
- [x] 1.3 `app/src/style.css`: `.boot-error-hint`, `.boot-error-details` (12–14 px, muted color, `overflow-wrap: anywhere`), `.boot-error-retry` stays primary and ≥44 px.

## Group 2 — Watchdog as an actionable error surface (P1, P2 safe area)

- [x] 2.1 `app/index.html`: extend the static boot markup with `#boot-title` (empty/hidden until the error case) and `#boot-details`, so that `boot.js` can build a complete surface without markup parsing; loading state unchanged („Wird geladen …“, no layout jump).
- [x] 2.2 `app/public/boot.js`: `showFailure()` sets `#boot` to `boot-failed`, fills `#boot-title` with „Die App konnte nicht geladen werden.“, `#boot-text` with the base or escalation cause line, fills `Details` with „Verbindung: online|offline · Versuch: n“ and shows `#boot-retry`; `role="alert"`/`aria-live="assertive"` only in the error case.
- [x] 2.3 `app/public/boot.js`: increment the attempt counter `wedge.bootReloads` in `sessionStorage` on the retry click (ignore errors on write), clear it on `wedge:booted`; from counter ≥1 use the escalation line.
- [x] 2.4 `app/src/style.css`: `:root { --safe-bottom: env(safe-area-inset-bottom, 0px); }`; `.boot-failed` becomes `flex: 1`, column, `padding: 24px 16px calc(16px + var(--safe-bottom))`; `#boot-retry` with `margin-top: auto`; `.boot-error` gets the same lower edge; both buttons primary.

## Group 3 — End „Wird vorbereitet …“ and stabilize the live region (P1, P2 aria-live)

- [x] 3.1 `app/src/ui/app.js`: extend the status model with `failed` (`getStatusInfo`), texts „Offline-Modus konnte nicht eingerichtet werden.“ / notice „Die App funktioniert weiter, ist aber nicht offline verfügbar.“ / action „Erneut versuchen“; `--warning` tone via `.status-bar.failed`.
- [x] 3.2 `app/src/ui/app.js`: error path of the registration (`register().catch`, `ready.catch`) sets `failed`; 15-s deadline (`STATUS_PENDING_TIMEOUT_MS`) starts after the first render and checks `getRegistration()`: no `active`/`installing`/`waiting` registration → `failed`, otherwise schedule the deadline again; active worker/`controllerchange` → `ready` and clear the deadline.
- [x] 3.3 `app/src/ui/app.js`: `retryOfflineSetup()` sets `pending`, restarts the deadline and calls `navigator.serviceWorker.register('/sw.js', { scope: '/', updateViaCache: 'none' })` again; button `.status-bar-retry` in the status line, hit area ≥44 px.
- [x] 3.4 `app/src/ui/app.js`: `ensureStatusBar()`/`setStatusText()` create the status node exactly once and write text only on a state change; `render()` re-attaches the existing node instead of rebuilding it via `renderStatus()`; `updateStatusBar` uses the same helper.
- [x] 3.5 `app/src/style.css`: `.status-bar.failed` (amber accent), `.status-bar-hint` (12 px, `--text`), `.status-bar-retry` (44 px, secondary), wrapping at 320 px without horizontal scroll.

## Group 4 — Sync notice quiet, dismissible and announced (P2)

- [x] 4.1 `app/src/sync/syncService.js`: change the 401 message to „Sync abgelehnt: Server-URL und Secret prüfen. Daten bleiben lokal.“ (no `(401)` in the lead); do not include the status code in the display text.
- [x] 4.2 `app/src/ui/app.js`: banner decision by error type (`state.syncError` → `.error-banner.error-banner-sync`, `state.error` → danger surface); sync banner with `role="alert"`, `#error-banner-retry` „Erneut synchronisieren“ (only with configured sync) and `#error-banner-dismiss` „Schließen“ (`aria-label="Hinweis schließen"`).
- [x] 4.3 `app/src/ui/app.js`: `state.dismissedError` remembers the specifically closed message; a render with the same message keeps the existing banner node (no new `role="alert"`), a new message replaces it; „Erneut synchronisieren“ calls the existing sync trigger, success clears `syncError`/`dismissedError`.
- [x] 4.4 `app/src/style.css`: `.error-banner` to `margin: 8px 16px` (16-px grid) instead of edge-to-edge; `.error-banner-sync` with `background: var(--surface)`, `border: 1px solid var(--warning)`, `color: var(--text)`, accent for actions; danger surface unchanged for `state.error`; actions ≥44 px and on one line at 390/320 px.

## Group 5 — Unit tests

- [x] 5.1 `app/src/main.test.js`: classification (missing `indexedDB`, `QuotaExceededError`, unknown), primary text never raw, details contain the message as text, no markup, „Erneut laden“ present.
- [x] 5.2 `app/src/boot.test.js`: error surface with title/cause/details, retry visible, counter incremented and escalation from the second failure, counter cleared on `wedge:booted`, no error when the app has already booted.
- [x] 5.3 `app/src/ui/app.test.js`: status `failed` on rejected registration, 15-s deadline with fake timers (no error with `installing`), retry sets `pending`, status node stays identical on re-render and text is written only on change; sync banner tonality, role, dismiss per message, no double alert for the same error.
- [x] 5.4 `app/src/sync/syncService.test.js` (if present) or the existing sync test: new 401 message without `401` in the text.

## Group 6 — Playwright regression

- [x] 6.1 New `app/e2e/startup-recovery.spec.js`: start error classes (deleted `indexedDB`, `QuotaExceededError`), details disclosure, watchdog surface and escalation, action in the lower third at 320×568, `--safe-bottom: 34px` measurement on both surfaces, status error on rejected and hanging registration (`page.clock`), „Wird vorbereitet …“ with a running installation, retry reset.
- [x] 6.2 `app/e2e/startup-recovery.spec.js`: sync notice (16-px grid, not `--danger`, role `alert`, message without „401“, contrast ≥4.5:1, dismiss, reappearing, „Erneut synchronisieren“ with exactly one more `POST /api/sync`), data error stays red, live region stability (node identity, `MutationObserver`, exactly one `[role="alert"]`).
- [x] 6.3 Adapt `app/e2e/startup.spec.js`: the watchdog scenario checks heading + cause line + action instead of the single message; the status scenario blocks `sw.js` and expects the error state (no permanent „Wird vorbereitet …“); the other scenarios (boot shell, start error as text, no Vosk request) are retained.
- [x] 6.4 Adapt `app/e2e/sync.spec.js`: the 401 scenario expects „Sync abgelehnt“, „Secret“ and „Daten bleiben lokal“ and no „401“ in the banner; the assurances on pending/visible shots stay unchanged.
- [x] 6.5 Gate: `cd app && npm run build && npm run test:e2e` green (0 failures) including `startup-recovery.spec.js`, `startup.spec.js` and `sync.spec.js`.

## Group 7 — Documentation and verification

- [x] 7.1 `DESIGN.md`: refine the error banner line (danger red only for data risks; sync errors neutral with amber accent, 16-px grid) and add `--safe-bottom` as a requirement for action surfaces at the lower edge – no new color tokens.
- [x] 7.2 `cd app && npm test` green (Vitest including the new cases from group 5).
- [x] 7.3 `openspec validate startup-failure-recovery --strict` successful.
- [x] 7.4 Final gate: `cd app && npm run build && npm test && npm run test:e2e` — build exit 0, Vitest green, E2E 0 failures; checked specs: `app/e2e/startup-recovery.spec.js`, `app/e2e/startup.spec.js`, `app/e2e/sync.spec.js`, `app/e2e/navigation.spec.js`, `app/e2e/offline.spec.js`.
