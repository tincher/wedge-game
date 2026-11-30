# Session Stats Specification

## Purpose

Shows the hit quality of the day at the end of a practice unit: share of shots within the failure threshold and mean absolute deviation – each across all shots and broken down per club.

## Requirements

### Requirement: Statistics after session end

After ending a session, the app SHALL automatically show the summary of this session. The overview SHALL enable the user to correct or delete every single shot afterwards.

#### Scenario: Summary appears

- **WHEN** the user ends a running session
- **THEN** the statistics view of the session is shown without a further user step

#### Scenario: Correct a shot in the overview

- **WHEN** the user edits a shot in the session overview and changes the actual distance from 73 to 75
- **THEN** the shot is stored with the new value and the statistics updated

#### Scenario: Delete a shot in the overview

- **WHEN** the user deletes a shot in the session overview
- **THEN** the shot is removed from the session and the statistics updated

### Requirement: Consistent statistics after editing

The app SHALL update all shown metrics immediately when a shot in the overview is changed, deleted or restored. After deleting, the summary SHALL show the new state without reloading, and a `role="status"` message with `aria-live="polite"` SHALL name the deleted shot („„Schlag 4“ gelöscht.“) and offer „Rückgängig“; after „Rückgängig“, the previous state including all key figures MUST be restored.

#### Scenario: Statistics updates after correction

- **WHEN** the user corrects a shot, which increases the number of hits within the threshold
- **THEN** the overview shows the new percentages and average deviations without reloading

#### Scenario: Deleting updates and reports the shot

- **WHEN** the user deletes a shot
- **THEN** the shot count drops by one immediately, the key figures are recalculated, and a live region reports „„Schlag 4“ gelöscht.“ with the action „Rückgängig“

#### Scenario: Undo restores the key figures

- **WHEN** the user taps „Rückgängig“ after deleting
- **THEN** the session again contains the same shot, and all key figures correspond exactly to the state before deleting

### Requirement: Hit quality metrics

The statistics SHALL show for all shots of the session and separately per used club: (a) share of shots within the session's own failure threshold in percent, (b) mean absolute deviation. A shot lies within the threshold depending on the stored mode of the session: `absolut` – absolute deviation ≤ threshold value; `prozentual` – absolute deviation ≤ target distance × threshold value / 100. The comparison SHALL be exact and without rounding (unit conversion of the threshold value included); the display of the average deviation remains rounded as before. Per club, the club name is shown; if it is missing, an understandable placeholder (e.g. "Unbekannter Schläger") SHALL appear instead of "undefined". Comparison and display happen in the active display unit.

#### Scenario: Metrics overall and per club

- **WHEN** a session with 10 shots (club SW: 6, club GW: 4) is ended, 5 of them within the threshold
- **THEN** the statistics shows 50 % within the threshold overall plus the average deviation, as well as the corresponding two values separately for SW and for GW

#### Scenario: Percentage threshold

- **WHEN** a session with a percentage threshold of 10 % contains a shot with target 80 and actual 74 (deviation 6)
- **THEN** the shot counts as within the threshold, since 6 ≤ 80 × 10 / 100 = 8

#### Scenario: Absolute threshold in the comparison

- **WHEN** a session with an absolute threshold of 5 yd contains the same shot (target 80, actual 74, deviation 6)
- **THEN** the shot counts as outside the threshold, since 6 > 5

#### Scenario: Exact comparison without rounding

- **WHEN** the absolute threshold is stored in a different unit than the display unit and the converted threshold is not an integer
- **THEN** the exact (unrounded) comparison decides within/outside

#### Scenario: Club name instead of undefined

- **WHEN** the statistics renders one row per club
- **THEN** every row contains the stored club name (or for legacy data the name from the session, or as the last fallback "Unbekannter Schläger") – never the text "undefined"

### Requirement: Access to past sessions

The session summary SHALL be callable not only after ending the running session, but also for any past session from the sessions overview (capability `session-history`).

#### Scenario: Review from the history

- **WHEN** the user selects a past session in the sessions overview
- **THEN** the statistics view of this session with all its shots is shown

### Requirement: Empty session

For a session without shots, the statistics SHALL show an understandable hint instead of the metrics.

#### Scenario: Session without shots ended

- **WHEN** a session without a single stored shot is ended
- **THEN** a hint such as "Keine Schläge aufgezeichnet" appears instead of percentage values

### Requirement: Offline availability

The statistics MUST be calculated fully locally from the stored data, without network access.

#### Scenario: Statistics in airplane mode

- **WHEN** a session is ended in airplane mode
- **THEN** the complete statistics is shown correctly

### Requirement: Back and settings from the summary

The session summary SHALL carry a 44×44-px back chevron (`←`, accessible name „Zurück“) on the left and a centered, single-line title in the header; the header SHALL be 57 px (±1 px) high. The chevron SHALL lead back to the origin: if the summary was opened from the sessions list, into the sessions list; after ending a session or with a deep link, into the setup. The way MUST not create an additional history entry; with a deep link without an internal predecessor, the current target SHALL be replaced by the setup. The footer SHALL contain exactly one primary action („Neue Session“) and the secondary actions „CSV exportieren“ and „Einstellungen“; an „Alle Sessions“ button MUST NOT be offered anymore. „Einstellungen“ SHALL open the settings, whose back chevron leads back into the summary.

#### Scenario: Back into the sessions list

- **WHEN** the user opens a session in the sessions list and taps the back chevron in the summary
- **THEN** the sessions list is visible again, the history length is unchanged, and the session URL `#/statistik/<id>` is left

#### Scenario: Back after the session end

- **WHEN** the user ends a session and taps the back chevron in the summary
- **THEN** the setup is visible again

#### Scenario: Deep-link back replaces to setup

- **WHEN** the test opens `#/statistik/<id>` directly and taps the back chevron
- **THEN** the setup is visible and the history length unchanged (replace instead of push)

#### Scenario: Settings and back

- **WHEN** the user taps „Einstellungen“ in the summary and taps the back chevron in the index
- **THEN** the same summary is visible again

#### Scenario: No „Alle Sessions“ in the footer anymore

- **WHEN** the summary is rendered
- **THEN** the footer contains „Neue Session“, „CSV exportieren“ and „Einstellungen“, but no „Alle Sessions“ button

#### Scenario: Header geometry at 390 px

- **WHEN** the test opens the summary at 390×844
- **THEN** the header is 57 px (±1 px) high, the chevron 44×44 px without wrapping and the title center within 1 px around the viewport center

#### Scenario: Focus after navigation

- **WHEN** the user opens a session from the sessions list
- **THEN** the visible `h1` is the focused element

### Requirement: Honest units in the summary

The summary SHALL show every distance in the active display unit (`settings.unit`). In the shot list, target and actual distance MUST be converted from the shot's stored unit (`shot.unit`) into the display unit (via `displayValue(shot.x, shot.unit, unit)`); a stored magnitude MUST NOT be labeled with a foreign unit. The absolute tolerance SHALL name its stored value with at most one decimal place and the stored unit and, if this differs from the display unit, additionally the converted equivalent: „Toleranz: ±5 m · 5,5 yd“. If stored and active unit match, only one value SHALL appear („Toleranz: ±5 yd“). In percentage mode, the line SHALL read „Toleranz: 10 % der Ziel-Distanz“ and carry no distance unit. Numbers SHALL be formatted with the German decimal comma and at most one decimal place, without a trailing „,0“. The active display unit SHALL be named exactly once, immediately below the header, as the meta line „Entfernungen in Yards“ or „Entfernungen in Metern“. If the session lacks a stored threshold (legacy data), the tolerance line SHALL read „Toleranz: nicht gespeichert“ and name no number.

#### Scenario: Session stored in meters shown in yards

- **WHEN** a session with target 60 m, actual 70 m and absolute threshold 5 m is opened with display unit yards
- **THEN** the row shows „66 yd“ and „77 yd“, the tolerance line „Toleranz: ±5 m · 5,5 yd“ and the meta line „Entfernungen in Yards“; the values „60 yd“ and „70 yd“ appear nowhere

#### Scenario: Session stored in yards shown in meters

- **WHEN** a session with target 100 yd, actual 95 yd and absolute threshold 5 yd is opened with display unit meters
- **THEN** the row shows „91 m“ and „87 m“ and the tolerance line „Toleranz: ±5 yd · 4,6 m“

#### Scenario: Same unit without duplication

- **WHEN** a session stored in yards with absolute threshold 5 yd is opened with display unit yards
- **THEN** the tolerance line reads „Toleranz: ±5 yd“ and contains no second equivalent

#### Scenario: Percentage threshold names no distance

- **WHEN** a session with percentage threshold 10 % is opened
- **THEN** the tolerance line reads „Toleranz: 10 % der Ziel-Distanz“

#### Scenario: Legacy data without threshold invents no tolerance

- **WHEN** a session without a stored threshold is opened
- **THEN** the tolerance line reads „Toleranz: nicht gespeichert“ and names no number

#### Scenario: Unit stays with the number

- **WHEN** the shot list is rendered at 320 px
- **THEN** every target/actual cell contains number and unit in one line, without a break between number and unit

### Requirement: Shot verdict per row

The shot list SHALL show a result per shot and for that NOT render the column `#` anymore; the columns SHALL be named `Ziel`, `Ist`, `Ergebnis` and `Aktion`. The result SHALL consist of a mark (`✓` for within, `×` for outside), the magnitude of the deviation and the direction („zu weit“ when actual > target, „zu kurz“ when actual < target), e.g. „✓ 2 yd zu kurz“ or „× 8 yd zu weit“; the direction statement carries the sign, the number stays without „+“/„−“. The within/outside decision MUST happen exactly and unrounded according to the session's own threshold (`isWithinTolerance`); the rounded display MUST NOT decide the verdict. The deviation SHALL be formed as a whole number of the display unit from the difference of the displayed target and actual values; if the exact deviation is below 1 display unit, it SHALL appear with one decimal place so that a miss does not appear as „0“. With deviation 0, „✓ 0 yd“ SHALL appear without direction. If the session lacks a stored threshold (legacy data), the result cell SHALL show „–“ with the screen reader text „Keine Schwelle gespeichert“, instead of inventing a verdict. The mark MUST also carry the verdict as text („Innerhalb der Schwelle“ or „Außerhalb der Schwelle“ for screen readers); color MUST NOT be the sole carrier: hits in Sight-Green font, misses in Flag Shadow, without an additional surface.

#### Scenario: Hit with direction

- **WHEN** a shot target 75 yd, actual 73 yd is rendered with absolute threshold 5 yd
- **THEN** the result cell shows „✓ 2 yd zu kurz“ in Sight-Green font and the accessible text names „Innerhalb der Schwelle“

#### Scenario: Miss with direction

- **WHEN** a shot target 75 yd, actual 83 yd is rendered with absolute threshold 5 yd
- **THEN** the result cell shows „× 8 yd zu weit“ in Flag-Shadow font and the accessible text names „Außerhalb der Schwelle“

#### Scenario: Verdict follows the exact value, not the rounding

- **WHEN** the absolute threshold is 5 m (5.47 yd) and a shot has an exact deviation of 5.4 yd or 5.6 yd
- **THEN** the first shot counts as within and the second as outside, although the rounded threshold reads „5 yd“

#### Scenario: A narrow miss does not appear as zero

- **WHEN** a shot with display unit yards has an exact deviation of 0.4 yd and lies outside the threshold
- **THEN** the result cell shows „× 0,4 yd zu kurz“ instead of „0 yd“

#### Scenario: Dead-on shot

- **WHEN** target and actual distance of a shot are identical
- **THEN** the result cell shows „✓ 0 yd“ without a direction statement

#### Scenario: Legacy data without threshold carries no verdict

- **WHEN** a session without a stored threshold is opened
- **THEN** the result cell shows „–“ and the accessible text names „Keine Schwelle gespeichert“

### Requirement: Shot list follows the design system and stays readable

The shot list SHALL use the same metric as the statistics table: 0.9375 rem font, cell padding 10 px × 8 px, one hairline per row, muted header rows in 500 (Flag Shadow) and `tabular-nums` for numbers. Every action SHALL be at least 44 × 44 px large and have at least 12 px distance to the next action. Number and unit MUST stand in a non-wrapping element. At 320 px width and at 200 % text size, the page MUST stay without horizontal overflow (`document.scrollWidth === document.clientWidth`) and the table font MUST grow with the root font size, instead of being shrunk by browser zoom. If the four columns do not fit (320 px at normal font or 200 % text at 390 px), the row SHALL become two-line: „Ziel → Ist“ in the first line, „Ergebnis“ and „Aktion“ in the second.

#### Scenario: Statistics table metric

- **WHEN** the shot list is rendered at 390 px
- **THEN** font size, cell padding, row line and header color correspond to those of the by-club table

#### Scenario: No overflow at 320 px

- **WHEN** the summary is opened at 320 × 568
- **THEN** `document.documentElement.scrollWidth` equals `clientWidth`, and no cell breaks between number and unit

#### Scenario: No shrinking at 200 % text

- **WHEN** the root font size is set to 32 px and the summary is opened at 390 px
- **THEN** no horizontal overflow is present, and the computed font size of the table cells is at least 24 px

#### Scenario: Two-line row in the narrow layout

- **WHEN** the summary is rendered at 320 px
- **THEN** target and actual stand in the first line as well as result and action in the second line of every shot row

### Requirement: Edit state with a validated field

The shot list SHALL open editing as its own state: an editor sub-row below the data row with an input field in the `input-field` token (Night-Turf surface, 1 px border, 10 px radius, 1 rem font, at least 44 px high), a visible unit suffix of the display unit (`yd` or `m`) and the actions „Speichern“ (primary), „Abbrechen“ and „Löschen“, each at least 44 px high and at least 12 px apart from each other. The height of the data row and of the other rows MUST not change when the editor opens. „Speichern“ SHALL NOT write a value that is empty, 0, negative or non-numeric: the editor stays open, shows „Bitte eine Distanz größer als 0 eingeben.“ as `role="alert"`, sets `aria-invalid="true"` on the field and keeps focus in the field. A valid value SHALL be converted from the display unit into the shot's stored unit and stored unrounded (e.g. 77 yd in a session stored in meters → 70.41 m ± 0.05), update the key figures and set focus on the row's action. „Abbrechen“ SHALL return to the display state without a write and set focus on the row action.

#### Scenario: Editor uses the field token and stays in the row

- **WHEN** the user taps „Bearbeiten“ for a shot at 390 px
- **THEN** the field is at least 44 px high, has a Night-Turf surface (not white), at least 1 rem font, shows the unit suffix „yd“, and the height of the data row as well as the neighboring rows stays unchanged

#### Scenario: Empty value is visibly rejected

- **WHEN** the user empties the field and taps „Speichern“
- **THEN** „Bitte eine Distanz größer als 0 eingeben.“ appears as an alert, the field carries `aria-invalid="true"`, focus stays in the field and nothing is stored

#### Scenario: Zero is visibly rejected

- **WHEN** the user enters „0“ and taps „Speichern“
- **THEN** the editor stays open, shows the same error message and writes nothing

#### Scenario: Valid value is converted into the stored unit

- **WHEN** a session stored in meters is shown in yards and the user enters and saves 77 in the editor
- **THEN** the stored shot contains `actualDistance` ≈ 70.41 m (tolerance ±0.05) and the key figures are updated

#### Scenario: Cancel writes nothing

- **WHEN** the user enters another value in the editor and taps „Abbrechen“
- **THEN** the row shows the stored value again, the record is unchanged and focus lies on the row action

### Requirement: Delete only in the edit state, with undo

The resting row of a shot MUST NOT contain a delete action and SHALL carry exactly one action: a quiet, at least 44 × 44 px large action „Bearbeiten“ with the accessible name „Schlag <n> bearbeiten“ (n = position in the session). Deleting SHALL be offered exclusively in the edit state and do without a modal. After deleting, the existing undo snackbar (`.undo-snackbar`, `role="status"`, `aria-live="polite"`) SHALL show „„Schlag <n>“ gelöscht.“ and the at least 44 px high action „Rückgängig“ for about 5 seconds. „Rückgängig“ SHALL restore the exact record (same ID, same values, same `syncStatus`) and change no other records; after deleting, focus SHALL lie on „Rückgängig“ and after restoring on the action of the restored row. After the window expires or when leaving the view, the undo option MUST disappear. `window.confirm` MUST NOT be used.

#### Scenario: Resting row offers only edit

- **WHEN** the summary with 12 shots is rendered
- **THEN** every shot row contains exactly one action („Bearbeiten“, ≥44 × 44 px) and no visible delete action

#### Scenario: Delete from the editor

- **WHEN** the user edits a row and taps „Löschen“ in the editor
- **THEN** the row disappears, the key figures are recalculated, and the snackbar reports „„Schlag 4“ gelöscht.“ with „Rückgängig“, without a dialog

#### Scenario: Undo restores the record exactly

- **WHEN** the user taps „Rückgängig“ after deleting
- **THEN** the shot with the same ID, the same values and the same `syncStatus` is back in the session, the key figures correspond to the state before, and focus lies on its row action

#### Scenario: Restoring creates no second sync

- **WHEN** an already synced shot is deleted and undone
- **THEN** the restored shot still carries `syncStatus: 'synced'` and is not uploaded again as `pending`

#### Scenario: Undo window ends

- **WHEN** the user leaves the view or the window of about 5 seconds passes
- **THEN** no undo action is offered anymore and the shot stays deleted

### Requirement: Hit rate card in the summary

The second key figure card of the session summary SHALL be named `Trefferquote` and show the share of shots within the session's own threshold as a percentage. Immediately below the value, the card SHALL name the threshold in the active display unit: in absolute mode `innerhalb <Wert> <Einheit>` (e.g. `innerhalb 5,5 yd`, conversion via `formatDistance`, at most one decimal place with German decimal comma), in percentage mode `innerhalb <Wert> % der Ziel-Distanz` without a distance unit. If stored threshold and display unit match, no second value MUST appear. If the session lacks a stored threshold (legacy data), the value SHALL read `–` and the line `ohne Schwelle`; a 0 % rate MUST NOT appear.

On the first display of the summary, exactly one sentence SHALL explain the number in plain language („Sie zählt die Schläge, die innerhalb der Schwelle am Ziel liegen.“). After the first display, the sentence MUST no longer appear visually; the card SHALL then show only label, value and threshold. The sentence MUST remain as the accessible description of the card: the card carries `role="group"`, is named via the label and connected via `aria-describedby` to the sentence, which stands in an `sr-only` element after the first time. Without a stored threshold, neither the sentence MUST appear nor the marker be set. The marker SHALL lie exclusively locally (`localStorage`), MUST NOT be synced and MUST be resettable by deleting the app data.

#### Scenario: Card is named Trefferquote and names the threshold

- **WHEN** a session with absolute threshold 5 m is opened with display unit yards
- **THEN** the second card is named `Trefferquote`, shows the percentage and below it `innerhalb 5,5 yd`

#### Scenario: Same unit without a second value

- **WHEN** a session with absolute threshold 5 yd is opened with display unit yards
- **THEN** the threshold line reads `innerhalb 5 yd` and contains no further number

#### Scenario: Percentage threshold names no distance

- **WHEN** a session with percentage threshold 10 % is opened
- **THEN** the threshold line reads `innerhalb 10 % der Ziel-Distanz` and contains no distance unit

#### Scenario: First visit explains the number

- **WHEN** the summary is opened for the first time and the local marker is not yet set
- **THEN** exactly the sentence „Sie zählt die Schläge, die innerhalb der Schwelle am Ziel liegen.“ appears visibly below the threshold line

#### Scenario: After the first time only label, value and threshold

- **WHEN** the summary is opened again or reloaded after the first display
- **THEN** the sentence is no longer visually visible, the card shows only label, value and threshold, and the sentence still stands in the DOM as the `sr-only` target of `aria-describedby`

#### Scenario: Screen readers still reach the explanation

- **WHEN** a screen reader approaches the hit rate card as a group
- **THEN** it is named via `Trefferquote` and described via `aria-describedby` with the explanation sentence, even when this is visually hidden

#### Scenario: Deleted app data resets the hint

- **WHEN** the local marker is deleted and the summary is opened again
- **THEN** the explanation sentence appears visibly again

#### Scenario: Legacy data without threshold invents no rate

- **WHEN** a session without a stored threshold is opened
- **THEN** the card shows `Trefferquote`, the value `–` and the line `ohne Schwelle`, but no explanation sentence and no 0 % rate

#### Scenario: Card stays readable in the narrow layout

- **WHEN** the summary is opened at 320 × 568 or at 390 px with 200 % root font
- **THEN** `document.documentElement.scrollWidth` stays equal to `clientWidth`, and label, value, threshold and explanation sentence wrap within the card instead of widening the page

### Requirement: Session identity in the summary

Directly below the page title and above the hit rate, the session summary SHALL show a meta line with club, date and duration. The meta line SHALL have the form `Schläger · Datum · Dauer`, e.g. `7er Eisen · Sa, 28. Nov · 12 min`. The shared header (`app/src/ui/viewHeader.js`) MUST stay unchanged for this: the title remains `Session-Zusammenfassung`, single-line and without a second line.

The club SHALL come from the `clubName` stored in the session. If it is missing or empty, `Unbekannter Schläger` SHALL appear. The date SHALL be formed from `startedAt` in the local time zone via `Intl.DateTimeFormat('de-DE')`, with short weekday, day and short month without trailing dots (`Sa, 28. Nov`); a new runtime dependency MUST NOT be introduced. The duration SHALL appear from `startedAt` and `endedAt` as the difference rounded to whole minutes (`12 min`); if the difference is below one minute, `unter 1 min` SHALL appear. If `endedAt` is missing or invalid or lies before `startedAt`, the duration segment MUST be fully omitted and in particular `0 min` MUST NOT appear. If `startedAt` is missing or invalid, the date MUST be omitted; the line then shows only the segments actually present. Legacy data MUST NOT be supplemented by estimated values.

The meta line SHALL wrap instead of being truncated; an ellipsis MUST NOT be used. At 320 px width and at 200 % text size, the page MUST stay without horizontal overflow (`document.scrollWidth === document.clientWidth`) and the header MUST keep its existing single-line geometry (no second line, regardless of the larger font). The heading SHALL be connected via `aria-describedby` to the meta line, so that it describes the view; the meta line SHALL carry a fully spelled-out description as a group (e.g. `7er Eisen, Samstag, 28. November, 12 Minuten`), without additionally announcing the visible abbreviated text.

#### Scenario: Completed session names club, date and duration

- **WHEN** a session with club `7er Eisen`, start on Saturday, 28 November, and a duration of 12 minutes is opened
- **THEN** directly below the title reads `7er Eisen · Sa, 28. Nov · 12 min`, and below it follow the unit line, the tolerance line and the hit rate

#### Scenario: Date follows the local time zone

- **WHEN** `startedAt` is a timestamp that falls on Saturday, 28 November in the local time zone
- **THEN** the meta line names `Sa, 28. Nov`, independent of the UTC representation of the stored value

#### Scenario: Duration is rounded to minutes

- **WHEN** 12 minutes and 20 seconds lie between `startedAt` and `endedAt`
- **THEN** the meta line names `12 min`; with 40 seconds it names `unter 1 min`

#### Scenario: Open session invents no duration

- **WHEN** a session without `endedAt` is opened via `#/statistik/<id>`
- **THEN** the meta line contains club and date, but no duration segment and nowhere `0 min`

#### Scenario: Invalid legacy data stays honest

- **WHEN** a session without a valid `startedAt` is opened
- **THEN** the meta line contains no date and no duration, but only the club or `Unbekannter Schläger`

#### Scenario: Missing club name

- **WHEN** a session without a stored `clubName` is opened
- **THEN** the meta line begins with `Unbekannter Schläger` and does not contain `undefined`

#### Scenario: Long club names wrap

- **WHEN** a session with a very long club name is opened at 320 px or at 390 px with 200 % root font
- **THEN** `document.documentElement.scrollWidth` stays equal to `clientWidth`, the meta line wraps, and the header stays single-line without a second line (still 57 px high at 320 px)

#### Scenario: Screen readers get context without duplication

- **WHEN** a screen reader focuses the heading of the summary
- **THEN** it is described via `aria-describedby` with the meta line, whose group carries the fully spelled-out form `7er Eisen, Samstag, 28. November, 12 Minuten`, and the visible abbreviated text is not additionally announced
