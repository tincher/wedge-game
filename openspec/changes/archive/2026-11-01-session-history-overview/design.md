# Design

## Context

The app stores sessions and shots in IndexedDB (`sessions`, `shots`). The session summary (`statsView.js`) calculates statistics per club via `computeStats(shots, …)` and reads `shot.clubName` for that. However, `createShot` previously stored only `clubId` – therefore `undefined` appeared in the club table. In addition, there was no view that lists all stored sessions.

## Goals / Non-Goals

**Goals:**
- Every newly stored shot contains the club name; older shots are enriched for display with the club of the session so that `undefined` is never rendered.
- New sessions overview (list of all sessions, newest first) with access to the review of every session.
- Everything local/offline, consistent with the existing app state pattern in `app.js`.

**Non-Goals:**
- No server-side history or sync changes (comes with `server-sync`).
- No deletion of sessions from the overview.
- No ML/adaptive targets.

## Decisions

### 1. Store `clubName` directly on the shot

`createShot({ …, clubName })` stores the name denormalized on the shot. Reason: the statistics group shots per club and need the name per shot without having to look up the session per shot. Redundancy is intended here (club name rarely changes; renaming does not affect historical shots – analogous to the existing storage of `clubName` on the session).

**Alternative:** store only `clubId` and resolve the name via a join over `clubs`. Rejected: deleted/renamed clubs would falsify historical statistics.

### 2. Backward compatibility for old data

Shots without `clubName` (stored before this change) are enriched for display when loading with `clubId`/`clubName` from the associated session (`refreshSessionShots` and `openSessionReview` in `app.js`). Additionally a fallback in rendering (`?? 'Unbekannter Schläger'`). This means no `undefined` is visible any more even without a DB migration.

### 3. Sessions overview as its own view

New view `sessionsView.js`, controlled via `state.view === 'sessions'` in `app.js` – consistent with the existing views (`setup`, `config`, `stats`). The list is calculated locally from `getAllSessions()` plus `getAllShots()` (shot count per session) and sorted descending by `startedAt`.

### 4. Reuse the review of past sessions

`openSessionReview(session)` sets the machine to the state `session-ended` with the chosen session in the context, loads its shots and renders the existing `statsView` – incl. editing/deleting the shots. This way there is exactly one review implementation for running and past sessions.

### 5. Navigation

- Setup: button „Sessions" in the header (next to „Einstellungen").
- Summary: button „Alle Sessions" between „Neue Session" and „Einstellungen".
- Overview: „← Zurück" to the setup, „Neue Session" starts a new setup.

## Impact

- `app/src/repos/shotsRepo.js`: extend `createShot` by `clubName`.
- `app/src/ui/app.js`: pass `clubName` through, enrichment, `loadSessions`, `openSessionReview`, new view branch.
- `app/src/ui/sessionsView.js`: new view.
- `app/src/ui/setupView.js`, `app/src/ui/statsView.js`: buttons + fallback.
- `app/src/style.css`: styles for header actions and sessions list.
- Tests: `repos.test.js`, `statsView.test.js`, `sessionsView.test.js` (new), `app.test.js`.
