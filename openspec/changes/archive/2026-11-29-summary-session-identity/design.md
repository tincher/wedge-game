# Design

## Context

`app/src/ui/statsView.js` renders the summary from `session`, `shots` and `settings.unit`. The session carries `clubId`, `clubName`, `startedAt` and `endedAt`; the history hub already shows club, date and result from these. The shared header (`app/src/ui/viewHeader.js`) is deliberately one-line: it carries only the title, a 44-px back arrow and an optional slot, and is also used by all settings pages. A second header line would change the height and centering there.

The roadmap (`docs/critique-roadmap.md`, section 7) listed the session identity as an open decision. The user has now chosen the form: a meta line in the content, directly below the title and above the hit rate – no change to the header.

## Goals / Non-Goals

**Goals:**
- The summary names the session with club, date and duration, without the user having to go back to the history.
- Date and duration are German, local and without a new runtime dependency.
- Legacy data and edge cases (missing club, missing or implausible end time) show only what is actually stored.
- The line stays fully legible at 320 px and 200 % text and produces no horizontal overflow.
- Screen readers get an understandable context of the view, without a double announcement.

**Non-Goals:**
- No change to the shared header or to `viewHeader.js`.
- No change to the data model, sync, export, routing, `computeStats` or the hit rate.
- No trend chart, no "end" confirmation, no setup/settings change.
- No renaming or reordering of the existing key figure, tolerance or unit line.

## Decisions

1. **The meta line stands in the content, not in the header.** It is the first element after `renderViewHeader` and thus directly below the title; after it follow the existing unit line, the tolerance line and the hit rate. Reason: the header is shared and deliberately one-line (57 px, centered title, 44-px chevron); a second header line would change the geometry of all settings pages. *Alternative:* two-line header – rejected because the user explicitly wants the header left unchanged.

2. **Date via `Intl.DateTimeFormat('de-DE')`, local, without a year.** The visible form is `Sa, 28. Nov`: weekday short, day, month short, in the local time zone. `formatToParts` removes the periods that de-DE attaches to abbreviated weekdays and months (`Sa.`, `Nov.`), so that the line corresponds to the chosen form `Sa, 28. Nov`. No year: the line identifies the session, it does not archive it; the year stands in the history row from which the session is usually opened, and a fourth segment would only burden the line at 320 px. *Alternative:* `toLocaleDateString` with `dateStyle: 'medium'` – rejected (periods, different format); new format library – rejected (no new dependency).

3. **Duration from `startedAt`/`endedAt`, rounded to whole minutes.** `Math.round((ended − started) / 60000)` yields `12 min`; below one minute `unter 1 min` stands there, so that a short session is not read as `0 min`. If `endedAt` is missing (e.g. an open session opened directly via `#/statistik/<id>`), is invalid or lies before `startedAt`, the duration segment is dropped entirely – never invent `0 min`. Reason: minutes are the useful resolution for a training unit; seconds would be noise, and a missing end time is not a duration of zero. *Alternative:* seconds or `m:ss` – rejected; estimate the duration from the shot count – rejected (invented).

4. **Legacy data and deleted clubs stay honest.** Every session stores `clubName` as a copy; deleting the club does not delete the name of the past session. If the name is nevertheless missing (legacy or manipulated data), `Unbekannter Schläger` stands there – the same wording as in the history hub. If `startedAt` is missing or broken, the date is dropped; the line then shows only the existing segments (at least the club). It never guesses `Ungültiges Datum` or `0 min`.

5. **Wrapping instead of an ellipsis.** The line is identity: with a long club name, an ellipsis would first hide the end of the name and then date/duration – exactly the information the line is meant to provide. Therefore the line wraps (`overflow-wrap: anywhere` for the club name), date and duration stay together as whole segments (`white-space: nowrap`), and the separator `·` is attached to the previous segment via a non-breaking space, so that no line begins with a dot. At 320 px and 200 % text the line grows vertically, never horizontally; the header and the cards stay unchanged. *Alternative:* ellipsis/clamp – rejected (hides the identity, no expand affordance available).

6. **The heading describes the view, the meta line is not announced twice.** After rendering, `statsView` sets `aria-describedby="summary-identity"` on the existing `h1` (without changing `viewHeader.js`). The meta line is a `role="group"` with a fully spelled-out `aria-label` (`7er Eisen, Samstag, 28. November, 12 Minuten`); the visible abbreviated text is hidden for screen readers. This way, focusing the heading hears "Session-Zusammenfassung, 7er Eisen, Samstag, 28. November, 12 Minuten", and during normal reading the group is announced once with the same description – not additionally the abbreviated text. There is no live region and no second status message. *Alternative:* leave the visible text unchanged for screen readers and add an `sr-only` date next to it – rejected (double date announcement).

7. **Everything is a derivation, nothing is stored.** Club, date and duration come from the already loaded session; there is no new field, no migration and no sync. This keeps the change purely local and offline-first.

## Risks / Trade-offs

- **No year:** A very old session without a year looks like the current one. That is the price of the compact form chosen by the user; the history row names the full date, and the duration/date derivation stays correct.
- **`aria-label` on a group:** The fully spelled-out description depends on support for `role="group"` plus `aria-label`; modern browsers and screen readers support this. If the description fails, the visible line remains legible and the heading keeps its name.
- **Rounding:** 1:29 min shows `1 min`, 1:31 min `2 min`; below 30 s `unter 1 min`. The boundary is deliberately the minute, not the second.
- **Long club names:** The line becomes taller. That is intended (identity stays complete) and costs vertical space, not horizontal overflow.
- **Open session via direct link:** `#/statistik/<id>` can show a session without `endedAt`; then the duration is missing. That is more honest than an estimated number.
