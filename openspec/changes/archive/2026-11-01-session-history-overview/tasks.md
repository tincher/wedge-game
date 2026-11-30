# Tasks

## 1. Bugfix: Club Name on the Shot

- [x] 1.1 Extend `createShot` in `app/src/repos/shotsRepo.js` by `clubName` and store it in the record. Verify: `repos.test.js` expects `shot.clubName`.
- [x] 1.2 `handleConfirmTimeout` in `app/src/ui/app.js` passes the session's `clubName` to `createShot`. Verify: `app.test.js` checks `mockShots[0].clubName === 'SW'`.
- [x] 1.3 `refreshSessionShots` in `app/src/ui/app.js` enriches shots without `clubName` with the club ID/name of the session. Verify: `app.test.js`.
- [x] 1.4 Fallback in `app/src/ui/statsView.js`: `c.clubName ?? 'Unbekannter Schläger'`. Verify: `statsView.test.js` never renders "undefined".

## 2. Sessions Overview

- [x] 2.1 New view `app/src/ui/sessionsView.js`: list of all sessions (newest first) with date, club, mode, range, shot count; empty state; buttons „Neue Session" and „← Zurück". Verify: `sessionsView.test.js`.
- [x] 2.2 `loadSessions()` in `app/src/ui/app.js`: loads `getAllSessions()` + `getAllShots()`, counts shots per session, sorts descending by `startedAt`. Verify: `app.test.js`.
- [x] 2.3 Build in the view branch `state.view === 'sessions'` in `render()`. Verify: `app.test.js`.
- [x] 2.4 Navigation: „Sessions" button in `setupView.js`, „Alle Sessions" button in `statsView.js`, initial loading at app start. Verify: `app.test.js`.
- [x] 2.5 CSS for `.sessions-list`, `.session-item`, `.header-actions` in `app/src/style.css`.

## 3. Review of Past Sessions

- [x] 3.1 `openSessionReview(session)` in `app/src/ui/app.js`: set the machine to `session-ended` with the session, load shots and pass them enriched with the club to `statsView`. Verify: `app.test.js` (incl. old data without `clubName`).
- [x] 3.2 Click handler in `sessionsView.js` calls `onOpenSession(session)`. Verify: `sessionsView.test.js`.

## 4. Verification

- [x] 4.1 `cd app && npm test` – all unit tests green (117 tests). Verify: test run.
- [x] 4.2 `cd app && npm run build` – JS build successful; the service-worker write error (EPERM outside the sandbox) is environment-related, not code-related.
- [x] 4.3 `openspec validate --changes` – change validates (5/5 passed).
- [x] 4.4 `openspec validate --specs` – main specs validated after the sync (6/6 passed).

## Workflow follow-up

- Sync the delta specs into the main specs (`/opsx-sync session-history-overview`) and archive the change afterwards.
