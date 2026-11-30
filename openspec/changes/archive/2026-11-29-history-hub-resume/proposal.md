# Proposal

## Why

The design critique of the sessions hub (`docs/critiques/2026-11-28-sessions.md`) rates it 25/40. The direction is right (quiet surfaces, one primary action, honest statistics logic), but the hub fails at exactly the point where it should help the user: it does not distinguish between a running and a completed session and does not answer "is it getting better?".

- **P0 – the open session is invisible and cannot be resumed.** A row with `endedAt == null` looks like a completed one, its click runs through `openSessionReview` (`app/src/ui/app.js:1433`) and sets `SESSION_ENDED` instead of opening `#/session/<id>`. In the state `sessions-with-open` the hub shows „Sessions 1 · Schläge 3 · 100 %“, while two rows and five shots are visible; in the open-only state the key figure row is missing entirely. The interrupted range session is the most valuable data set on the phone, and the only offered path leads into a second session via „Neue Session“.
- **P1 – the key figures have no reference.** 390 px shows „Sessions 3 · Schläge 15 · 87 %“ across four rows with 17 shots; 87 % has neither a denominator nor a threshold. The third value sits 16,8 px lower than the first two because „Innerhalb Schwelle“ wraps in the 111,3-px card and the card loses its baseline.
- **P1 – the list is a receipt, not a progress view.** Nine identical rows show date, club, mode, range and shot count, but never the result. There is no day/club grouping and no sorting; to compare three 9i sessions, the user has to open each one and keep the previous numbers in their head.
- **P1 – 200 % text destroys the header and the key figures.** At root 32 px the `h1` starts at x = 47,7, the back chevron ends at x = 70 (22,3 px overlap), and the third key figure card runs 8,7 px beyond the 16-px gutter spacing. The 52-px reservation exists only below 390 px.
- **P2 – the empty state teaches nothing.** „Noch keine Sessions vorhanden.“ is the same sentence with and without clubs; the first start explains neither the session nor the next step.

The change fixes exactly these points. It is one coherent contract for the hub – merging running and completed sessions, showing progress per row and framing the key figures honestly – not a general restyling.

## What Changes

- **Running sessions become their own state.** An open row carries `Läuft · N Schlag/Schläge`, a banner `Session läuft seit HH:MM · Fortsetzen` appears even without a completed session, and row and banner open `#/session/<id>`. `openSessionReview` and `SESSION_ENDED` remain reserved exclusively for completed sessions.
- **The key figures get scope, base and threshold.** The cards are called `Abgeschlossen`, `Schläge`, `Trefferquote`; the hit rate names `X von Y Schlägen` and `± <Wert> <Einheit>` (or `Schwellen je Session` when the sessions use different thresholds). With a running session, a scope line shows `N abgeschlossen · M offen`. The values stand on one baseline.
- **Every row carries its result.** Completed sessions show `X von Y in Schwelle`, legacy rows `N Schläge · ohne Schwelle`, empty ones `keine Schläge`. By default the list groups by day (`Heute`, `Gestern`, `Diese Woche`, `Älter`) and can be regrouped via a segment control `Neueste` / `Schläger`.
- **200 % text stays legible.** The shared subpage header reserves the chevron column at every text size; the key figures stack in one column at 200 %, stay within the gutter spacing and produce no horizontal overflow.
- **The empty state teaches the next step.** With clubs it explains the session and the first start; without clubs `Ersten Schläger anlegen` leads directly to the club page, and `Neue Session` is not offered as the primary action.
- **Tests cover the contract.** New Playwright spec `app/e2e/history-resume.spec.js`; the existing `app/e2e/navigation-hub.spec.js` is migrated to the new labels/texts without weakening assertions.

## Capabilities

### New Capabilities

- none

### Modified Capabilities

- `session-history`: mark and resume the running session, key figure scope/denominator/threshold, result per row, grouping/sorting, empty state with the next step, KPI layout at 200 % text.
- `screen-routing`: the shared subpage header reserves the 44-px chevron column at every text size; at 390 px and 200 % text the title no longer overlaps the back button and stays fully legible.
- `e2e-tests`: live resuming, KPI scope/base/threshold, row result, grouping/sorting, empty state and 200 % layout in the built bundle.

`session-stats` stays unchanged: the summary continues to calculate per session, the hub merely consumes the same threshold logic. Auto-close, sync, export and the session data model remain untouched.

## Impact

- **App:** `app/src/ui/app.js` (route the live row to `#/session/<id>`, banner target, `clubs`/`onCreateClub` to the hub), `app/src/ui/sessionsView.js` (live state, result row, groups, segment control, empty state, KPI sublines), `app/src/logic/historyStats.js` (per-session result and KPI scope/threshold from the same threshold logic), `app/src/ui/viewHeader.js`/`app/src/style.css` (chevron column at every text size, KPI grid, baseline, live marker).
- **Tests:** `app/src/ui/sessionsView.test.js`, `app/src/logic/historyStats.test.js`, `app/src/ui/app.test.js`; new `app/e2e/history-resume.spec.js`; adaptation of `app/e2e/navigation-hub.spec.js`; possibly seed helpers in `app/e2e/helpers/sessionData.js`.
- **Design:** adapt the history and header sections of `DESIGN.md` to the new contract (no new token, no new surface).
- **Data:** no migration, no new field; `endedAt` remains the only truth for "running".

## Out of Scope

- No trend chart and no new key figure "avg deviation" across sessions – the critique names that as an option, the change answers progress via the result per row and the groups.
- No further filters (period, mode, club search) and no persisted sort choice; only `Neueste` / `Schläger` per visit.
- No change to the 24-hour auto-close, to `session-stats`, sync, export or the data model.
- No general minors: font stack of the controls, `:active` press state, date format `Heute, 20:20`, internal list scroll height, clamp for arbitrarily long club names and the desktop Arial CTA stay open. The singular (`1 Schlag`) is carried only where the new row texts need it anyway.
