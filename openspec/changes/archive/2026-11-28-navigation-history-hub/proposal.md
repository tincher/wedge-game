# Proposal

## Why

The navigation has grown across several changes and lost its grammar in the process:

- **The session summary has no way back in the header.** Coming from the sessions list, you only get back via „Alle Sessions“ at the very bottom – and that button creates a new history entry. Sessions → summary → „Alle Sessions“ → summary grows with every round; browser back lands in the summary again.
- **Three screens, three back patterns.** Settings use the 44 px chevron, sessions a wide „← Zurück“ button, the summary none at all. `DESIGN.md` knows only the chevron.
- **Settings are not reachable from the sessions list**, from the summary only as the fourth large button in the stack.
- **„Beenden“ sits in the thumb path.** In the running session it stands directly below „Weiter“, same width, 12 px apart. With gloves, a mis-tap is a session end mid-sentence.
- **The history shows only details.** The sessions list names individual units; how the last sessions went together is visible nowhere.
- **An undo button exists but is unreachable.** „↩ Rückgängig“ stands only in the transient `announcing` state, which no flow renders. The action is dead code, not a function.
- **Aborted sessions stay open forever.** Whoever leaves a session via browser back or app kill leaves behind a row without `endedAt`; it appears in the list but can never be completed and, with the new key figures, falsifies the impression (list 3 rows, cards 2 sessions).

The settings themselves remain untouched – they supply the header pattern the other screens align with.

## What Changes

- **One header pattern for all subpages** (from the settings): 44×44 chevron on the left with the accessible name „Zurück“, centred single-line title, 57 px height. Sessions and summary adopt it; the settings keep their look (shared renderer, identical markup and identical classes). The heading carries `tabindex="-1"`, so that navigation focuses it.
- **Sessions becomes the history hub:** above the list a key-figure row with „Sessions“, „Schläge“ and „Innerhalb Schwelle“. Calculated honestly: only completed sessions, every shot against the immutable threshold of its own session, no Ø deviation across mixed clubs; legacy data without a valid threshold counts in the shots, not in the hit rate, and a quiet notice explains this. Without a completed session no key-figure row appears.
- **The summary gets a real way back:** chevron in the header back to the origin (sessions list, otherwise setup), without a new history entry; „Alle Sessions“ is dropped; „Einstellungen“ remains as a secondary action in the footer; „Neue Session“ remains the only primary action.
- **Settings are reachable everywhere:** from the sessions list via a secondary footer action; the back chevron of the settings index knows the sessions list as origin.
- **„Beenden“ leaves the thumb path:** as a compact 44 px action in the header of the session, in every state; at the bottom only the shot loop remains. The hit count stays visible in the header.
- **Dead undo UI is removed:** `#undo-shot`, the `onUndoShot` handler, the machine's `undoShot` event and the unused `lastShot` context are dropped. Corrections remain in the summary.
- **Orphaned sessions are closed after 24 hours:** at app start and before loading the sessions overview, with `endedAt` = last activity (latest shot, otherwise start time). Younger open sessions remain resumable; invalid timestamps are not touched. A session end already synchronised as open reaches the server via a session upsert (`ended_at = COALESCE(...)`).
- **The setup header stays single-line:** title and the two actions „Sessions“/„Einstellungen“ fit completely at 390 px; below 360 px an ellipsis shortens the title instead of making it two lines, and the header row stays 57 px high.
- **No new routes, screens or dependencies.** The summary remains `#/statistik/<id>`, the list `#/sessions`.

## Capabilities

### New Capabilities

- none (the existing `e2e-tests` capability is extended and therefore listed under "Modified Capabilities")

### Modified Capabilities

- `session-history`: key-figure row above the list, history as a reachable hub, settings footer action, chevron back to the setup, open sessions only for 24 hours.
- `session-stats`: header chevron with origin, footer without „Alle Sessions“, settings as footer action, centred title.
- `practice-session`: „Beenden“ in the header, separated from the primary action, still in every state; the unreachable undo is dropped; orphaned sessions are closed after 24 hours.
- `screen-routing`: `#stats-back` and origin back without duplicate entries, fallback to setup on deep links, settings origin sessions, uniform header row with single-line title (setup included).
- `settings-screen`: the back target of the index knows the sessions list.
- `shot-sync`: a subsequently supplied `endedAt` of an already synchronised session reaches the server via a session upsert; a later `null` does not delete a stored end.
- `e2e-tests`: new spec `app/e2e/navigation-hub.spec.js`, adjusted `session-tolerance.spec.js`, all specs green.

## Impact

- **App:** `app/src/ui/viewHeader.js` (new, shared header renderer), `app/src/ui/sessionsView.js`, `app/src/ui/statsView.js`, `app/src/ui/sessionView.js`, `app/src/ui/configView.js` (header delegation), `app/src/ui/app.js` (history key figures, `configBackTarget`, stats back, auto-close at start, remove undo wiring), `app/src/logic/historyStats.js` (new), `app/src/logic/staleSessions.js` (new), `app/src/repos/sessionsRepo.js` (`closeStaleSessions`), `app/src/state/sessionMachine.js` (remove undo event and `lastShot`), `app/src/style.css` (header, key-figure row, session header).
- **Server:** `server/src/server/db.py` (session upsert for `ended_at`), `server/tests/test_db.py` (upsert and COALESCE test).
- **Tests:** vitest for `historyStats`, `staleSessions`, `sessionsRepo` and the four views; Playwright `app/e2e/navigation-hub.spec.js` plus adjustments in `app/e2e/session-tolerance.spec.js` and `app/e2e/navigation.spec.js`; server pytest for the session upsert.
- **Design:** `DESIGN.md` makes navigation more precise (chevron everywhere, „Beenden“ in the header) and layout (key-figure row in the history); no new token, no new surface.
- **Out of scope:** reintroducing in-session undo, reopening automatically closed sessions, removing open sessions younger than 24 hours from the list, per-club trends across sessions, tab bar or start overview, filters/search, route restructuring.
