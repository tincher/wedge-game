## Context

The setup is today a form (`app/src/ui/setupView.js`): title + two header actions, club select, min/max, two fieldsets (carry/total, tolerance), one large button. The state comes from `app.js` (`state.clubs`, `state.settings`), the start runs via `handleStartSession` (TTS → `createSession` → route `#/session/<id>`). `sessions` and `shots` already live locally in IndexedDB; `getAllSessions()` delivers everything needed for a "last session". `units.js` provides `convert`/`displayValue`; `displayValue` rounds to integers and is therefore too coarse for the tolerance display.

The change touches only the setup view and its copy. `session-tolerance` (semantics), sync, export and the session view remain untouched.

## Goals / Non-Goals

**Goals:**
- The range is the eye-catcher of the page (display number with unit), the starting session is checkable at a glance.
- One tap starts the last played session; every deviation is a named, reversible step.
- The tolerance is visible but not in the way; its displayed value is the stored value.
- Errors and the start state are visible, focusable and named for screen readers.

**Non-Goals:**
- No new data field, no migration, no change to `session-tolerance`, `shot-sync`, export or the statistics calculation.
- No change to the session view, the settings subpages (except the tolerance copy) or the history.
- No icon system, no illustration, no new font.

## Decisions

### 1. Card instead of form; navigation in the footer

The card is a `<section class="pre-shot">` with four zones: origin („Wie letzte Session“), club + range as a display block, fact line (mode · tolerance · unit), primary action; below it a footer with „Sessions“ and „Einstellungen“.

- **Why:** DESIGN.md demands a primary action at the lower end ("The Thumb Reaches It") and numbers as the only display elements ("The Number Speaks"). Both are missing at the root today. The header loses its two actions so that the title no longer shrinks to „Neue …“ at 320 px.
- **Alternative rejected:** keep the header actions and only shorten the title – solves neither thumb reachability nor the 34-px hit areas.
- **IDs stay:** `#open-sessions`, `#open-config`, `#start-session` (label stays „Session starten“ as long as no start is running), so that existing specs and muscle memory do not break.

### 2. Start values from the last completed session

On the setup render, `app.js` additionally loads the last session with `endedAt` (sorted by `startedAt`, newest first) and passes it as `lastSession`. Preselection in this order:

1. `lastSession`, if its club still exists → club, `rangeMin/rangeMax`, `mode`, `toleranceMode`, `tolerance` (in session unit) and the visible marker „Wie letzte Session“.
2. otherwise the club used in the last session with its stored range and `carry`.
3. otherwise the first configured club, `carry`, tolerance from the settings.

The card state lives in `app.js` (`state.setup`: `clubId`, `rangeMin`, `rangeMax`, `mode`, `toleranceMode`, `tolerance`, `rangeAdjusted`, `toleranceOpened`), not in the DOM – a re-render (e.g. online status) must not lose the selection.

- **Why:** The regular trains the same club; the selection "whatever key sorts first" is the only place where the app shows arbitrariness today.
- **Alternative rejected:** "Repeat last session" as an additional button – two start actions side by side violate the one-voice rule and are slower than a preselected card.

### 3. Disclosure for range and tolerance

Range fields and tolerance fields sit in expandable regions, controlled by buttons with `aria-expanded`/`aria-controls` (`#range-disclosure`, `#tolerance-disclosure`), not by `<details>` (styling and focus control, consistent behavior in Safari). The fact line always shows the active values. „angepasst · zurücksetzen“ appears as soon as range or tolerance differ from the preselection; „zurücksetzen“ restores the club range or the settings tolerance.

- **Why:** The tolerance is the only expert value on the page; it decides the hit rate and belongs neither in the first glance nor out of the way.
- **Alternative rejected:** move the tolerance entirely into the settings – removes an existing product capability (session-specific tolerance) from the start path and requires a settings visit in the middle of the flow.

### 4. Tolerance display: exact instead of smoothed

New pure function `formatToleranceValue(value, unit)` (in `logic/units.js` or `setupView.js`): `Intl.NumberFormat('de-DE', { maximumFractionDigits: 1 })` on the exactly converted value, unit appended. The stored session value remains the exact conversion (`convert`, unchanged). Only the display gets at most one decimal place. A mode change (absolute ↔ percentage) calls `convert` with the target context or empties the value when no meaningful conversion is possible; the digit never stays unchanged.

- **Why:** Today the card shows „5 yd“, the session stores 5,468 yd – a silent 9 % offset against the principle "honest data". `displayValue` (integer) is meant for distances at the target, not for tolerances.
- **Alternative rejected:** round the display to whole numbers and round the stored value along with it – silently changes the tolerance and breaks `session-tolerance`.

### 5. Segment selection instead of loose radio dots

Carry/total becomes a two-line segment group: native `<input type="radio">` remain the semantics (radio group, keyboard, screen reader), but are visually replaced by a 44-px row per option (`label` as hit area, input visually hidden, focus ring via `:focus-visible` on the row). The selected state is one tone step (`Rope Line` surface, white text), **no green**.

- **Why:** The 19,6-px rows and the white dot of the unselected radio read wrong ("white = selected"), and a green radio dot next to the green start button violates the one-voice rule.
- **Alternative rejected:** `<select>` for carry/total – hides the only mode decision behind a picker and does not make it legible at a glance.

### 6. Inline validation and start state

Validation happens on tapping the primary action and on `input` after the first error. Errors are `<p class="error" role="alert">` with `id`, the field gets `aria-invalid="true"` and `aria-describedby` on error + unit hint; the focus goes to the first invalid field. The primary action is blocked as long as the card state is invalid and carries `aria-describedby` on the error/hint line. Blocked means `aria-disabled="true"` (not `disabled`): the tap remains possible and reveals the reason instead of running into nothing; screen readers hear the state. On start, `app.js` sets `state.starting = true`, the action is then really `disabled`, carries `aria-busy="true"` and the label „Startet …“; `handleStartSession` returns immediately when `state.starting`. After success or error the state is reset.

- **Why:** `window.alert` is not styleable in the installed PWA with an origin prefix, blocks timers and gives screen readers no field relation.
- **Alternative rejected:** leave validation in `handleStartSession` and only replace the alert with a banner – the error would remain without a field relation.

### 7. First start without a club

Without clubs, the card renders no disabled start button but the same primary action surface with „Ersten Schläger anlegen“ (`#start-session`, same ID as in the normal case – only label and target differ), which runs `router.navigate({ view: 'config', configScreen: 'clubs' })`; below it a sentence („Ohne Schläger kann keine Session starten.“) and the footer actions. Select, range fields, segments and tolerance line are dropped in this state.

- **Why:** Today's 50 % green block is the visual focus of a page on which nothing is possible, and the way out is a 34-px button in the corner. This change turns the empty state into an action.
- **Alternative rejected:** onboarding modal – interrupts the offline flow and is too heavy for a personal tool.

### 8. Reflow and system fixes

- Display number: `font-size: clamp(1.75rem, 9.5vw, 3rem)`, `white-space: nowrap`, `tabular-nums`, unit one step smaller in `Flag Shadow`.
- Header: only the title, `min-height: 57px`; at 200 % text the header may grow to its content height (no clipping), the title stays complete.
- Fieldsets: `display: flex` removed; contents in `.field-row` divs, legends with `padding-inline: 8px` so that the border does not cut through the legend. The dead selector `.mode-set legend` is replaced by `.mode-select legend` (or dropped with the rebuild).
- Footer actions: 44 px high, 12 px spacing to the primary action, `padding-bottom: calc(16px + env(safe-area-inset-bottom))`.
- Add `viewport-fit=cover` in the viewport meta.

## Risks / Trade-offs

- **The preselected "last session" accidentally starts the wrong configuration** → origin, club, range and tolerance stand as text on the card; a tap starts only what is visible. The marker „Wie letzte Session“ is the only preselection that could switch silently, which is why it is named.
- **Two start actions (card without/with club) could confuse specs** → the same ID `#start-session` is used for both states, only label and target differ; this is recorded in the spec as the first-start path.
- **Tolerance behind disclosure could remain undiscovered** → the fact line always names „Toleranz ±…“, the button is called „ändern“.
- **Display with one decimal place (5,5 yd) feels unusual** → the settings hint names the stored unit and the equivalent; the session stores exactly this value.
- **Existing E2E specs break on header actions/disclosure** → IDs stay; the spec adjustments are part of the tasks, not an afterthought.
- **Clamp font size can appear smaller than the surroundings at 200 % text** → the card stays legible and without overflow; the number is the eye-catcher, not the largest font in the app.

## Migration Plan

No data migration. Shippable as a normal app update; rollback is a revert of the view/CSS changes, saved sessions remain unchanged. `dist`/PWA precache is re-stamped by the build (`scripts/docker-build.sh`), no server change.

## Open Questions

No open questions: the direction (pre-shot card, one-tap start, tolerance behind disclosure) is decided; remaining detail questions (exact copy) change neither specs nor effort.
