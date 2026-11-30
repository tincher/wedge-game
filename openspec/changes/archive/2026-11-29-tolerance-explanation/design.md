# Design

## Context

`app/src/ui/statsView.js` renders the summary from `session`, `shots` and `settings.unit`. The second card shows `Innerhalb Schwelle` with `stats.total.withinThresholdPercent`; the history hub (`app/src/ui/sessionsView.js`) already calls the same key figure `Trefferquote` and adds base and `formatTolerance(...)` (`app/src/logic/historyStats.js`). The session carries its own, immutable threshold (`toleranceMode`, `tolerance`, `toleranceUnit`); `formatDistance` converts it for the display in `settings.unit`. There is no storage yet for "only the first time".

## Goals / Non-Goals

**Goals:**
- The card is called `Trefferquote` and names the threshold in the active display unit, without inventing a new number.
- A single German sentence explains the number on the first display and stays available for screen readers afterwards.
- The marker is purely local, does not sync and needs no schema or database change.
- Legacy data without a threshold stays honest (`–`, `ohne Schwelle`) instead of claiming a 0 % rate.

**Non-Goals:**
- No change to the history hub, to `computeStats`, `isWithinTolerance`, `session-tolerance`, sync or export.
- No general onboarding or help surface; only this one card.
- No change to the remaining section-7 decisions (trend, "end" confirmation, session identity, setup/settings).

## Decisions

1. **Remember via `localStorage`, not via IndexedDB or the server.** New key `wedge.hitrateExplanationShown` with the value `1`. `app/src/ui/firstRunHints.js` wraps reading and writing in `try/catch`, because `localStorage` can throw in private contexts or with full storage. Reason: the hint is a pure reading aid, not user data; it does not belong in `shot-store`, `session-stats` or the sync contract. `localStorage` survives reloads and tabs and is also reset when the app data is deleted. *Alternative:* a field on the session or the settings – rejected (schema/sync change for a one-time hint).

2. **The marker is set on the first render of the card.** `renderStatsView` reads the marker, shows the sentence visibly if it is not yet set, and writes it afterwards. Reason: "the first time" is unambiguous without additional interaction; a timer or a scroll trigger would be unpredictable and not testable. A second render of the same view (e.g. after a deletion) does not show the sentence again – that is the desired one-time nature. *Alternative:* set only after leaving the view – rejected (a reload would repeat the sentence and break the "only the first time" contract).

3. **The sentence stays in the DOM as `aria-describedby` of the card.** The card becomes `role="group"` with `aria-labelledby` on `Trefferquote`; the sentence has a fixed ID and, after the first time, stands in an `sr-only` element. Reason: visually hiding it with `display:none` or removing it would take the explanation from screen readers, although the number remains in need of explanation. `aria-describedby` makes the sentence the description of the card group, even when it is not visible. *Alternative:* only `title` – rejected (touch devices and screen readers do not reach it reliably).

4. **The threshold is read from the session and converted for the display.** Absolute thresholds run through `formatDistance(tolerance, toleranceUnit, unit)` (at most one decimal place, German comma) and yield `innerhalb 5,5 yd`; if stored and active unit are the same, `innerhalb 5 yd`. Percent yields `innerhalb 10 % der Ziel-Distanz` without a distance unit. Reason: the same conversion rule as tolerance line and shot list; the stored threshold remains untouched.

5. **Legacy data without threshold shows `–` and `ohne Schwelle`.** Without a valid threshold, `computeStats` technically delivers `0 %`, because every comparison against `NaN` is false. These 0 % would claim a rate that does not exist. The card therefore shows `–` as the value and `ohne Schwelle` as the reference – the same wording that `historyStats` already uses for legacy rows (`N Schläge · ohne Schwelle`). The tolerance line below stays `Toleranz: nicht gespeichert`. Without a threshold, no explanatory line appears and the marker is not set.

6. **Only the summary changes.** The hub is already consistent (label `Trefferquote`, base, threshold label); aligning the threshold wording (`± 5,5 yd` vs. `innerhalb 5,5 yd`) would be a hub change without benefit for this decision and stays out of scope. The summary follows the form chosen by the user, "innerhalb …".

7. **Layout stays in the existing card grid.** Threshold and explanatory line are small text lines below the value (0,75 rem, muted), without a new surface or new token. The grid stays three-column at 320/390 px and one-column at 200 % text; the lines wrap instead of widening the page. The explanatory line is a `<p>` inside the card; its height must not shift the neighboring cards, because the grid determines the row height jointly.

## Risks / Trade-offs

- **One-time nature depends on the device:** Another browser or a deleted `localStorage` shows the sentence again. That is intended (deleting app data resets hints) and costs no synchronization.
- **Second render hides the sentence:** Whoever re-renders the view (e.g. by deleting) no longer sees the sentence. The marker is deliberately bound to the first display, not to a minimum duration.
- **Card height:** The middle card becomes taller; the grid balances the row, at 200 % text each card stands alone anyway. No horizontal overflow, but more vertical space.
- **No replacement for the hub:** The card explains the number of the current session; the cross-session comparison remains the hub's job.
