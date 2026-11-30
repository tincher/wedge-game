# Design

## Context

`app/src/ui/app.js` keeps the visible screen in `state.view` and derives it from the hash in the router. The five surfaces are setup (`/`), running session (`#/session/<id>`), summary (`#/statistik/<id>`), sessions list (`#/sessions`) and settings (`#/einstellungen` plus subpages). The settings already have the target picture: `settingsHeader` in `configView.js` renders a 44×44 chevron absolutely on the left, a centred `h1` in the flow and an optional header action absolutely on the right; every child is 44 px high, the header row 57 px. The other screens use older variants of it.

The navigation is not wrong today, but incomplete: the summary has neither chevron nor header action; the sessions list uses a wide „← Zurück“ button; settings are not reachable from the list. History behaviour lies entirely in `router.js` (`stack`, `skipPops`, `back(fallbackRoute)`), the views know only callbacks.

## Goals / Non-Goals

**Goals:**
- A back grammar on all subpages: 44 px chevron, centred title, 57 px, origin instead of a fixed target page.
- The sessions list becomes the history hub with honest key figures.
- The summary loses the duplicate way and gains a real way back.
- „Beenden“ is separated from the primary thumb path in the running session.
- No new routes, screens, dependencies or offline changes.

**Non-Goals:**
- Tab bar, start overview or a new navigation model.
- Per-club trends, charts, filters or search in the history.
- Reintroducing in-session undo: the unreachable action is removed; corrections remain in the summary.
- Reopening automatically closed sessions or rewriting their history.
- Opening/ending open sessions from the list while they are younger than 24 hours (separate change).
- Changes to the content, the group structure, the autosave or the messages of the settings.

## Target navigation

Every way the app offers after this change – and the ways it deliberately does not offer:

| From | To | Way |
| --- | --- | --- |
| Start (setup) | Running session | „Session starten“ |
| Start | Sessions / history | header action „Sessions“ |
| Start | Settings | header action „Einstellungen“ |
| Sessions | Start | 44 px chevron on the left |
| Sessions | Session summary | tap on a session row |
| Sessions | Settings | secondary footer action |
| Session summary | Sessions or start | 44 px chevron on the left (origin from the router stack; after session end and on a deep link start) |
| Session summary | Settings | secondary footer action |
| Session summary | Start | primary action „Neue Session“ |
| Running session | Session summary | „Beenden“ in the header |
| Settings (index) | Origin | 44 px chevron on the left (start, sessions or summary) |
| Settings (subpage) | Settings index | 44 px chevron on the left |

**Deliberate non-ways:**
- The running session has **no in-app back and no navigation targets** (no settings, no sessions list). Whoever leaves it does so via browser back (the session stays open and is resumed on reload) or via „Beenden“ in the header. A chevron would suggest a half-finished state.
- The running session has **no undo**. A wrongly confirmed distance is corrected or deleted in the summary.
- The setup has no chevron: it is the root.
- The summary has no forward way into the list; the list is its origin, the chevron leads there.
- No tab bar, no menu, no active navigation item.

## Scope-Guard

The settings are the reference picture and remain untouched in content: same groups, same order, same autosave, same feedback, same footer. Only two things change: `settingsHeader` delegates to the shared renderer (identical markup, identical classes) and the back-target marker of the index additionally knows the sessions list as origin.

## Planning decisions (binding)

These decisions were made in the planning session and are no longer open:

- **Model B – history with key figures.** The existing screens and routes remain; the sessions list becomes the history hub with three key figures. Model A (consistency only) and model C (new start overview) were rejected; a tab bar contradicts `DESIGN.md`.
- **„Beenden“ into the session header.** Not in the lower action block, no additional confirmation.
- **Settings remain unchanged in content.** They supply only the header pattern; only the back target is adjusted (sessions as origin).
- **No new routes, screens or dependencies.** The summary remains `#/statistik/<id>`, the list `#/sessions`.
- **Honest key figures.** No Ø deviation across sessions, no hit rate across sessions without a valid threshold.
- **Copy stays „Sessions“.** The list is still called „Deine Sessions“, the header button still „Sessions“; „Verlauf“ remains the description of the model, not a new term in the UI.
- **Remove dead undo UI, do not rewire it.** The „Rückgängig“ action is never rendered in the running flow; it is removed together with handler and machine event. Corrections remain in the summary.
- **Close orphaned sessions after 24 hours.** At app start and before loading the sessions overview, open sessions whose last activity is more than 24 hours ago are closed with `endedAt` = last activity – not with the time of the app start.

## Decisions

### 1. One shared header renderer, no second header style

`app/src/ui/viewHeader.js` exports `renderViewHeader({ title, backId, actionHtml })` and produces exactly today's settings markup: `<header class="view-header settings-header">`, chevron `btn btn-secondary settings-back` with `aria-label="Zurück"` and `title="Zurück"`, `h1 tabindex="-1"`, on the right `actionHtml` or an empty spacer. `configView.js` delegates `settingsHeader` there, so that the existing geometry tests of the settings secure the refactor; sessions and summary call the same renderer.

*Alternative:* three copies of the markup – rejected, because exactly that produced the three patterns.

The chevron gets its own ID per screen (`#config-back`, `#back-to-setup`, `#stats-back`), so that E2E helpers do not accidentally click on the wrong screen. The visible text stays `←`, the accessible name „Zurück“. The `h1` carries `tabindex="-1"` as in the settings, so that `focusViewHeading` focuses the new heading after every navigation – also on sessions and in the summary.

### 2. Back means: origin from the router stack

`router.back({ view: 'setup' })` applies the route of an existing internal predecessor (`stack[index - 1]`), otherwise the fallback via replace. This way the summary needs no own origin state: opened from the sessions list, the chevron leads back into the list, after session end to the setup, on a deep link via replace to the setup. The sessions list leads to the setup with the same call. The settings index keeps `configBackTarget`, because it comes from three origins; it learns `sessions` as a third value.

*Alternative:* a `statsBackTarget` as in the settings – rejected, because the stack already has the information and an additional field only creates a second truth.

For this, the summary loses „Alle Sessions“ from the footer. The way back is the chevron; a forward way into the list from the summary is not needed, because the list is the origin.

### 3. Key figures only where they are comparable

The history shows three cards:

| Card | Value | Rule |
| --- | --- | --- |
| Sessions | Count | only sessions with `endedAt` |
| Schläge | Sum | shots of these completed sessions |
| Innerhalb Schwelle | Percentage | weighted share of the shots that lie within the threshold of **their** session |

Every shot is checked against `session.toleranceMode`/`session.tolerance`/`session.toleranceUnit` of its session (`isWithinTolerance`/`computeStats` from `logic/stats.js`), never against the current setting. The hit rate is weighted as `round(within / scorable shots × 100)` over all scorable shots, not as the mean of the session percentages.

Sessions without a valid threshold (legacy data) count in „Sessions“ and „Schläge“, but not in the rate. Only when such shots exist, the quiet notice „Altdaten ohne Schwelle zählen nur bei den Schlägen.“ appears below the cards. Without scorable shots the third card shows `–` instead of `0 %`.

An Ø deviation across sessions is deliberately not shown: it mixes clubs, targets and units and would be a number without meaning. The cards show no primary action and stand in the same `stats-cards` geometry as the summary (3 columns, 12 px).

Without a completed session the key-figure row is dropped entirely; the list and its empty state remain unchanged. The cards are computed from IndexedDB on every entry into the sessions route. Whoever corrects or deletes a shot in the summary and goes back thus automatically sees updated key figures – without additional invalidation.

### 4. Settings in the footer, not in the header

The sessions list gets „Einstellungen“ as a secondary action in its existing footer (`stats-actions`, `margin-top: auto`), directly below „Neue Session“. The summary keeps „Einstellungen“ in the footer and only loses „Alle Sessions“. Reason: a text button „Einstellungen“ in the header would cover the centred title „Deine Sessions“ or „Session-Zusammenfassung“ at 390 px; the header remains reserved for the back grammar. The footer is already the place for secondary actions today.

### 5. „Beenden“ into the header, hit count stays

The session header becomes one row with three elements: left `Schläger · Modus` (flexible, shortened with an ellipsis when space is short), centre/right the hit count (`N Schläge`, unchanged as the second `.session-meta`, so that reading order and existing tests are preserved) and far right `Beenden` (`#end-session`, secondary, min. 44 px). The header keeps 57 px height. The hit count stays visible, because in the hands-free flow it is the only running feedback.

At the bottom only the actions of the shot loop remain (`Weiter`, `Bestätigen`/`Korrigieren`); the `secondary-actions` block no longer contains „Beenden“.

**No in-session undo.** The „↩ Rückgängig“ action existed only in the `announcing` branch, which no flow renders (session start and every confirmed shot switch to `awaiting-result` before rendering). It is therefore removed together with `#undo-shot`, `onUndoShot`, `handleUndoShot` and the `undoShot` event of the machine; `lastShot` in the machine context had no other reader either. Corrections remain in the summary (editing/deleting individual shots).

*Alternative:* leave „Beenden“ at the bottom and secure it only with a confirmation – rejected, because a second tap in the middle of the flow disturbs more than a reachable header button and the confirmation only slows the session end.

### 6. No route or data change

The routes remain unchanged. `loadSessions` still loads sessions and all shots; additionally `computeHistoryStats(sessions, shots, displayUnit)` computes the card values. The function is pure and unit-tested in `logic/historyStats.js`. After returning from the summary the router applies the sessions route again, so that the key figures are fresh without additional invalidation.

### 7. The setup is the root, not a fourth subpage header

The setup keeps its title and its two header actions („Sessions“, „Einstellungen“); it gets no chevron. Because two text actions on the right do not allow a viewport-centred title, the title stays in the flow between the actions and is strictly single-line: `.view-header h1` gets `min-width: 0; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;`, the header row `min-height: 57px`. At 390 px „Neue Session“ stands complete; at 320 px the ellipsis shortens the visible text, while both actions remain fully visible and the accessible name „Neue Session“ is unchanged. A wrap into two lines – today the header grows to 75 px because of it – is thus excluded.

*Alternatives:* moving an action into the footer (costs visibility for the first-start hint „Lege in den Einstellungen …“) or introducing an icon button (there is no icon language in the system) – both rejected. The ellipsis affects only devices below 360 px; the design target remains 390 px.

### 8. Close orphaned sessions, but honestly

A session is created with `endedAt: null` at start; only „Beenden“ sets `endedAt`. Browser back, a closed tab, an app kill or a crash deliberately leave it open, so that a reload can resume it. On the sessions list these rows therefore appear as seemingly normal entries.

The change closes them after 24 hours without activity:

- **Moment:** `endedAt` is set to the last activity – the latest `createdAt` of the shots, otherwise `startedAt` – not to the time of the app start. A session aborted three days ago thus lands on its actual day, not today.
- **Trigger:** at app start before applying the first route and before every load of the sessions overview (idempotent). This way a long-running tab also sees no stale open session in the hub.
- **Boundary:** exactly 24 hours; younger open sessions remain unchanged and resumable via deep link/reload.
- **Invalid data:** sessions without a usable timestamp remain untouched; shots without a valid `createdAt` are ignored.
- **Consequences:** the session is treated like a regularly ended one (`syncStatus: 'pending'`, statistics, export, key figures). A deep link to `#/session/<id>` then redirects to the summary. There is no separate „abgebrochen“ status and no undo function.
- **Sync:** a session may already have been synchronised as open (e.g. when the app was opened with pending data after an abort). So that its subsequently supplied `endedAt` reaches the server, the server upserts sessions in future instead of discarding them with `INSERT OR IGNORE`: `ended_at = COALESCE(excluded.ended_at, sessions.ended_at)`. Other session fields remain unchanged, a later batch without `endedAt` does not delete a stored end.
- **No notifications:** the user sees the result at the next look at the history; the app interrupts nothing.

*Alternative:* hiding open sessions from the list – rejected, because the session including shots still exists and the history would then lie. *Alternative:* `endedAt = now` – rejected, because it shifts the history to the app start.
