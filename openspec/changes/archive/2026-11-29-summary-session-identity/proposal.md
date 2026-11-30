# Proposal

## Why

The session summary says only „Session-Zusammenfassung“ in the header. Whoever opens it from the history no longer sees afterwards which session they are looking at: club, date and duration are missing. This is a trust problem especially when two sessions with the same club on consecutive days are compared. The critique of 2026-11-28 (`docs/critiques/2026-11-28-stats.md`) raised the point; `summary-payoff` and `tolerance-explanation` explicitly excluded it. The roadmap (`docs/critique-roadmap.md`, section 7) lists it as an open product decision. The user has now decided it and fixed the form.

## What Changes

- **The session names itself:** Directly below the page title and above the hit rate stands a meta line `Schläger · Datum · Dauer`, e.g. `7er Eisen · Sa, 28. Nov · 12 min`. The shared header stays unchanged and on one line; it is also used by the settings.
- **de-DE without a new dependency:** Date via `Intl.DateTimeFormat('de-DE')` (weekday, day, month) in the local time zone; duration from the stored timestamps `startedAt`/`endedAt`, rounded to minutes.
- **Legacy data invents nothing:** If the club name is missing, `Unbekannter Schläger` stands there (as in the history). If `endedAt` is missing or unusable, the duration is dropped – never `0 min`. Invalid timestamps produce neither date nor duration.
- **Legible in the narrow layout:** Long club names and 200 % text wrap instead of being truncated; at 320 px and 200 % text no horizontal overflow arises. An ellipsis would hide exactly the distinguishing information and is deliberately not used.
- **Accessible context instead of decoration:** The heading is connected to the meta line via `aria-describedby`; as a group, the meta line carries a fully spelled-out description (`7er Eisen, Samstag, 28. November, 12 Minuten`), without announcing the visible text twice.
- **No schema, sync or server change:** Club, date and duration are derived from the already loaded session.

## Capabilities

### New Capabilities

- none

### Modified Capabilities

- `session-stats`: The summary receives a meta line with club, German date and rounded duration; legacy data without club/end time stays honest; the line wraps in the narrow layout and describes the view for screen readers.
- `e2e-tests`: new Playwright spec `app/e2e/summary-identity.spec.js` for the meta line, the match with the tapped history row, legacy data/edge cases, 320 px and 200 % text as well as the accessible description.

`session-history`, `shot-store`, `local-shot-log`, `session-tolerance`, `session-export`, `server-export` and `screen-routing` remain untouched: no data model, server, sync, export or routing change. The shared header (`app/src/ui/viewHeader.js`) stays unchanged.

## Impact

- **App:** `app/src/ui/statsView.js` (meta line, date/duration formatting, ARIA), `app/src/style.css` (meta line, wrapping, 320 px/200 % text).
- **Tests:** `app/src/ui/statsView.test.js`, new `app/e2e/summary-identity.spec.js`; the existing `summary-payoff.spec.js`, `navigation-hub.spec.js`, `history-resume.spec.js` stay green.
- **Out of scope:** Any change to the shared header, trend chart, confirmation for „Beenden“, setup/settings, data model, sync/export as well as the remaining section-7 decisions.
