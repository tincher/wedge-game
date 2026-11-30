# Tasks

## Group 1 — Live state and resuming (P0)

- [x] 1.1 `app/src/ui/app.js`: `renderSessionsView` gets separate callbacks `onOpenSession` (only `endedAt`) and `onResumeSession` (open); `onResumeSession` navigates with `router.navigate({ view: 'session', sessionId })` and never calls `openSessionReview`. Pass through the banner target and `onCreateClub` (`navigateConfig('clubs')`); give `clubs`/`hasClubs` to the view.
- [x] 1.2 `app/src/ui/sessionsView.js`: open row as `Läuft · N Schlag/Schläge` with `Sight-Green` text and accessible name `… läuft`; `Fortsetzen` affordance; `#history-live-banner` `Session läuft seit HH:MM · Fortsetzen` (newest open session, local time, `HH:MM` two digits) also without a completed session.
- [x] 1.3 `app/src/style.css`: live marker as text/color, banner as a quiet line with a ≥44-px hit area, no second green surface.
- [x] 1.4 `app/src/ui/sessionsView.test.js`: open row renders `Läuft · 2 Schläge` and `1 Schlag`; click calls `onResumeSession`, not `onOpenSession`; banner markup and time format; no banner without an open session.
- [x] 1.5 `app/src/ui/app.test.js`: an open session in the hub navigates to `#/session/<id>` and sets no `SESSION_ENDED`; a completed session still calls `openSessionReview`.

## Group 2 — Key figures: scope, base, threshold (P1)

- [x] 2.1 `app/src/logic/historyStats.js`: extend `computeHistoryStats` with `scorableShotCount`, `withinCount`, `openSessionCount`, `hasUniformTolerance` and `toleranceLabel` (or equivalent fields); per-shot check unchanged via the session threshold, no new avg deviation.
- [x] 2.2 `app/src/ui/sessionsView.js`: cards `Abgeschlossen`, `Schläge`, `Trefferquote`; hit rate with `X von Y Schlag/Schlägen` and `± <Wert> <Einheit>` or `Schwellen je Session`; `–` + `keine bewertbaren Schläge` without a base; scope line `N abgeschlossen · M offen` only with a mixed stock.
- [x] 2.3 `app/src/logic/historyStats.test.js`: base/rate, same and mixed thresholds, legacy, open sessions, no scorable shots, 0/1/2 shots singular.
- [x] 2.4 `app/src/ui/sessionsView.test.js`: labels, base, threshold, scope line, dash case, baseline markup (shared label slot), legacy note unchanged.

## Group 3 — Row result, grouping and sorting (P1)

- [x] 3.1 `app/src/logic/historyStats.js`: pure function for the session result (`X von Y in Schwelle`, `ohne Schwelle`, `keine Schläge`) on the basis of the same threshold logic; no duplication of the hit check.
- [x] 3.2 `app/src/ui/sessionsView.js`: result per completed row; segment control `Neueste` / `Schläger`; day groups `Heute`, `Gestern`, `Diese Woche`, `Älter`; club groups by newest session descending, within newest first; do not persist the choice.
- [x] 3.3 `app/src/style.css`: group headings, segment control (≥44 px, `aria-pressed`), result row; `tabular-nums` for numbers.
- [x] 3.4 `app/src/ui/sessionsView.test.js`: result variants, day group order, club groups, switching, `1 Schlag`/`N Schläge`, no persistence.

## Group 4 — 200 % text and empty state (P1/P2)

- [x] 4.1 `app/src/ui/viewHeader.js`/`app/src/style.css`: reserve the chevron column at every text size (at least 44 px control plus a small spacing), the title stays on one line, never overlaps the chevron and is truncated with an ellipsis when physical space is lacking; fully visible for „Deine Sessions“/390 px/32 px.
- [x] 4.2 `app/src/style.css`: KPI grid rem-based (`repeat(auto-fit, minmax(min(100%, 5.5rem), 1fr))` or equivalent, so that 320/390 px normally yield three columns and 200 % one column), fixed two-line label slot, values on a common baseline, 16-px gutter spacing; one column at 200 %, no horizontal overflow.
- [x] 4.3 `app/src/ui/sessionsView.js`: empty state with clubs (`Noch keine Sessions` + two explanatory sentences + `Neue Session` primary) and without clubs (`Lege zuerst einen Schläger an. Ohne Schläger kann keine Session starten.` + `Ersten Schläger anlegen`, no `Neue Session`).
- [x] 4.4 `app/src/ui/sessionsView.test.js`/`app/src/ui/app.test.js`: empty state variants, CTA target and `onCreateClub`; the header geometry remains reserved for the E2E measurement in `app/e2e/history-resume.spec.js`, because jsdom calculates no layout.
- [x] 4.5 `app/src/style.css`/`app/src/ui/sessionsView.js`: 320 px normal and 390 px/32 px with nine rows without horizontal overflow; no truncated KPI labels.

## Group 5 — E2E and existing specs

- [x] 5.1 `app/e2e/helpers/sessionData.js`: add deterministic fixture helpers for completed sessions/shots (known thresholds, times, clubs); leave `ageSession`, `stripSessionTolerance`, `readSession` unchanged.
- [x] 5.2 New `app/e2e/history-resume.spec.js`: live row/banner → `#/session/<id>` and `endedAt` stays null; KPI scope `N abgeschlossen · M offen`; base/threshold/mixed thresholds; row result; day/club grouping; empty state with/without clubs; 200 % header, stacked KPI and nine rows without overflow. Viewport 390×844, helpers from `voiceMocks.js`, `settings.js`, `sessionData.js`.
- [x] 5.3 `app/e2e/navigation-hub.spec.js`: migrate existing assertions to `Abgeschlossen`/`Trefferquote`/the new base and the new empty state; do not weaken the previous assurances (open session stays out of the KPI, 25-h auto-close, deep link, header geometry).
- [x] 5.4 `cd app && npm run build && npm test` green.
- [x] 5.5 `cd app && npm run test:e2e` green, including `history-resume.spec.js` and `navigation-hub.spec.js` (0 failures).

## Group 6 — Docs and verification

- [x] 6.1 `DESIGN.md`: adapt the history section (KPI labels, base/threshold, live row, groups/sorting, empty state) and the header section (chevron reservation at every text size) to the contract; no new token.
- [x] 6.2 `openspec validate history-hub-resume --strict` successful.
- [x] 6.3 Final gate: `cd app && npm run build && npm run test:e2e && npm test` — build exit 0, E2E 0 failures, Vitest green; checked specs: `app/e2e/history-resume.spec.js`, `app/e2e/navigation-hub.spec.js`, `app/e2e/navigation.spec.js`, `app/e2e/session-tolerance.spec.js`, `app/e2e/offline.spec.js`.
