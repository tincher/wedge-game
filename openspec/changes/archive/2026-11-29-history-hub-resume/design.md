# Design

## Context

The sessions hub is today a list plus three key figures. `computeHistoryStats` (`app/src/logic/historyStats.js`) already calculates correctly: only completed sessions, every shot against the immutable threshold of its own session, hit rate weighted across scorable shots, no cross-club mean. The list gets its rows from `loadSessions()` (`app/src/ui/app.js`) with `shotCount`, sorted by `startedAt`; the click runs through `openSessionReview()` and always sets `SESSION_ENDED`. The critique of 2026-11-28 (25/40) shows three contract gaps: the live state is missing, the key figures have no reference, and the row carries no result. On top of that come two layout defects at 200 % text and an empty state that teaches nothing.

## Goals / Non-Goals

**Goals:**
- The hub turns an open session into a visible, resumable state and never opens a summary for a running session.
- The key figures say what they count (completed), what the rate refers to (scorable shots) and with which threshold it was calculated.
- Every completed row answers "how did this session go?" without opening; the list can be read by day or by club.
- The hub stays fully legible at 390 px and 200 % text and within the gutter spacing.
- The empty state explains session and next step, including the case without clubs.

**Non-Goals:**
- No new session entity, no `status` field, no migration. `endedAt == null` remains the truth for "running".
- No change to the hit rate mathematics, to `session-stats`, sync, export or auto-close.
- No chart, no further filters, no persisted sorting.
- No general header redesign; only the reservation of the existing chevron column at every text size.

## Decisions

1. **The live state is derived from `endedAt`, not stored.** `loadSessions()` already delivers all sessions; the row checks `endedAt == null` and renders `Läuft · N Schlag/Schläge`. An additional status field would have to be kept in sync on every start/end/auto-close and could drift. The 24-hour auto-close continues to run before every load of the hub, so that a stale session does not even appear as live.

2. **The hub routes itself: open → `#/session/<id>`, completed → `#/statistik/<id>`.** `openSessionReview()` remains for the review but is only called for `endedAt` rows. The open row and the banner call a new resume path that uses `router.navigate({ view: 'session', sessionId })`. Reason: `ensureLiveSession()` already exists and restores shots, numpad and voice input; the defect was only the wrong branch in the hub. *Alternative:* `openSessionReview()` with a `resume` flag – rejected because the state name `SESSION_ENDED` would then still lie.

3. **The banner is a second affordance, not a second truth.** The live row remains individually resumable; the banner `Session läuft seit HH:MM · Fortsetzen` catches the case in which the user opens the hub without scanning the list. With several open sessions the banner names the newest, every row remains individually resumable. The duplication is deliberate: the interrupted user should not have to search. *Alternative:* only banner or only row – rejected, because the banner would otherwise leave the open-only state without a key figure row without context and the row carries the resume state per session.

4. **The key figures stay "completed", and the open session is stated next to them.** Including a running session in the KPI would change the sums with every shot and would claim a hit rate without a final state. Therefore: cards count only `endedAt` sessions; with a mixed stock, `N abgeschlossen · M offen` stands above the cards. Open-only shows no KPI, but banner and live row. This is the only variant in which list and key figures are visibly reconciled.

5. **The denominator is the number of scorable shots, not of all shots.** `X von Y Schlägen` uses `Y = scorableShotCount`; legacy shots without a threshold remain in `Schläge` but not in the denominator. The existing note „Altdaten ohne Schwelle zählen nur bei den Schlägen.“ remains. This keeps the rate the same weighted calculation as today, only with a visible base.

6. **A threshold is only named when it applies to all scorable sessions.** The hit rate checks every shot against the threshold of its session. A single `± 5,5 yd` across mixed thresholds would be a lie. Therefore the card shows `± <Wert> <Einheit>` only for identical mode, value and unit; otherwise `Schwellen je Session`. *Alternative:* always show the most common threshold – rejected (it suggests a common assessment that does not exist).

7. **The row result is the session hit rate, not an avg deviation.** `X von Y in Schwelle` uses the same per-shot check as the KPI and makes the comparison between two sessions possible without opening. An avg deviation per row would mix units and targets and would be hard to read without the session context. For legacy rows `N Schläge · ohne Schwelle` remains, for empty ones `keine Schläge`. The singular (`1 Schlag`) is formed correctly in the process.

8. **Grouping and sorting are pure view derivations.** `Neueste` groups by local calendar day (`Heute`, `Gestern`, `Diese Woche`, `Älter`), `Schläger` by club name; the groups follow the respective newest session descending, within the group it stays newest first. The choice lives only in the render and is not persisted. Reason: the data is already fully loaded, and a stored sorting would be a new state without product benefit. *Alternative:* server-side sorting – rejected, the hub is offline-first.

9. **The shared header reserves the chevron column at every text size.** The 52-px reservation only below 390 px was the defect; at 200 % text the width stays 390 px, but the title grows. `renderViewHeader`/`.settings-header h1` therefore always reserve at least the 44-px control width plus a small spacing. The 52 px from the critique proposal are not adopted blindly: „Deine Sessions“ measures about 295 px at 40 px, at 390 px with 2 × 48 px about 294 px remain – the reservation must stay just below the control width plus 8 px or the title must demonstrably fit. The test measures the text box, not only the container.

10. **The KPI row stacks via a rem-based minimum track, not via a px breakpoint.** `grid-template-columns: repeat(auto-fit, minmax(min(100%, 5.5rem), 1fr))` yields three cards at 16 px (3 × 88 px + 24 px = 288 px, fits exactly into the 288-px inner space even at 320 px) and one column at 32 px (3 × 176 px + 24 px = 552 px > 358 px). A px breakpoint would not see the text scaling. The labels get a fixed two-line slot so that a wrapping label does not pull the values down; the values use `tabular-nums`.

11. **The empty state branches by `clubs.length`, not by a new screen.** With clubs: teaching text plus `Neue Session` as the primary action. Without clubs: `Lege zuerst einen Schläger an. Ohne Schläger kann keine Session starten.` and `Ersten Schläger anlegen` as the primary action, which opens the existing club page; `Neue Session` is not offered. This way the first run learns the prerequisite before running into a setup with an unexpected primary action.

## Risks / Trade-offs

- **Two resume affordances:** banner and live row can appear redundant. The benefit (interruption without a scan) weighs heavier; the banner is a line, not a surface.
- **Label renaming:** `Sessions` → `Abgeschlossen` breaks existing E2E assertions. The specs are migrated, not weakened; the old label was exactly the dishonest spot.
- **`Schwellen je Session` is less concrete than a number.** It is the honest statement for mixed thresholds; the detail values stand in the respective summary.
- **Stacked KPI at 200 %** pushes the list further down. Legibility and zero overflow take precedence; the footer stays reachable because the page scrolls normally.
- **Several open sessions** are an edge case (the app can create them via „Neue Session“). The banner names the newest; the rows remain the complete truth.
- **No trend chart:** the question "is it getting better?" is answered via result per row and grouping, not via a new visualization. A chart remains a possible follow-up change.
