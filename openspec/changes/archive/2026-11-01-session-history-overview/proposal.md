# Proposal

## Why

Two practical problems after a session:

1. **Bug:** In the session summary (review) the club table shows `undefined` instead of the club name. Cause: `createShot` stores the club only as `clubId`, never as `clubName` – but the statistics read `shot.clubName`.
2. **Missing feature:** There is no way to access the summary of an earlier session afterwards. After „Neue Session" the review of the old session is no longer reachable.

## What Changes

- **Bugfix:** Every stored shot additionally contains the club name (`clubName`). When displaying, older shots without `clubName` are enriched with the club of the associated session so that `undefined` is never shown. The statistics view also has a fallback („Unbekannter Schläger").
- **Sessions overview:** New view with a list of all previous sessions (newest first), each with date, club, mode, range and shot count. Reachable via a „Sessions" button in the setup and „Alle Sessions" in the summary. A tap on an entry opens the review (statistics + shots) of exactly this session.

## Capabilities

### New Capabilities

- `session-history`: overview of all previous sessions with access to their review.

### Modified Capabilities

- `local-shot-log`: shot record additionally contains the club name (`clubName`).
- `session-stats`: club name in the statistics is shown correctly (fallback instead of `undefined`); the statistics view is also reachable for past sessions from the history.

## Impact

- `app/src/repos/shotsRepo.js`: `createShot` stores `clubName`.
- `app/src/ui/app.js`: pass `clubName` through when saving a shot; enrichment of old shots; new view „sessions", loading the session list with shot count, opening past sessions in the review.
- `app/src/ui/sessionsView.js` (new): list of sessions.
- `app/src/ui/setupView.js`, `app/src/ui/statsView.js`: navigation buttons.
- `app/src/ui/statsView.js`: fallback for a missing club name.
- `app/src/style.css`: styles for the sessions list.
- Unit tests for all affected places.
