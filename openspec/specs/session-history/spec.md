# Session History Specification

## Purpose

Overview of all previous sessions, so that the user can access the review (statistics and shots) of every session afterwards – even long after ending.

## Requirements

### Requirement: Sessions overview

The app SHALL show an overview of all locally stored sessions. Every entry shows start time, club name, mode (carry/total) and the range of the session. A completed session (`endedAt` set) additionally shows its result: `X von Y in Schwelle` (X = shots within the session's own threshold, Y = assessable shots) or `N Schlag/Schläge · ohne Schwelle` if no assessable shots exist; a completed session without shots shows `keine Schläge`. An open session (`endedAt == null`) shows `Läuft · N Schlag/Schläge` and must not appear as completed; the singular reads `1 Schlag`, the plural `N Schläge`. The list is sorted descending by start time by default and grouped by local calendar day: `Heute`, `Gestern`, `Diese Woche`, `Älter`. A segment control with the options `Neueste` and `Schläger` switches the grouping; `Schläger` groups by club name, sorts the groups by their respective newest session descending and the rows within a group newest first. `Neueste` is active on opening; the choice is not persisted. With sync switched off or storage mode "local first", these are all previous sessions; in mode "minimal local", synced sessions beyond the retention period can be removed locally after successful server contact (capability `shot-sync`) and then no longer appear in the overview. The result, group and sort texts MUST be calculated fully locally without a network.

#### Scenario: Overview lists all sessions

- **WHEN** the user opens the sessions overview and 3 completed sessions exist
- **THEN** all 3 sessions are shown, sorted descending by start time, each with date, club, mode, range and their result `X von Y in Schwelle`

#### Scenario: Result per completed session

- **WHEN** a completed session has 8 of 10 assessable shots within the threshold and another completed session without a valid threshold has 3 shots
- **THEN** the first row shows `8 von 10 in Schwelle` and the second `3 Schläge · ohne Schwelle`

#### Scenario: Open session stays visible and marked

- **WHEN** a fresh open session with 2 shots and a completed session exist
- **THEN** the open row shows `Läuft · 2 Schläge` and the completed row its result; both stay visible in the same overview

#### Scenario: Grouping Neueste

- **WHEN** sessions from today, yesterday, this week and older exist and the hub is opened
- **THEN** `Neueste` is active and the list shows the groups `Heute`, `Gestern`, `Diese Woche`, `Älter` in this order, newest first within each group

#### Scenario: Sorting Schläger

- **WHEN** the user chooses `Schläger` in the segment control
- **THEN** the list groups by club name, the group with the newest session stands on top, and within each group the order stays newest first

#### Scenario: No sessions present

- **WHEN** the user opens the sessions overview and no session has been stored yet
- **THEN** the instructive empty state according to Requirement `Leerzustand mit nächstem Schritt` appears instead of a list

#### Scenario: Retention removes old synced sessions

- **WHEN** the storage mode is "minimal local" and a synced session lies beyond the period after successful server contact
- **THEN** this session no longer appears in the overview; all remaining sessions stay visible unchanged

### Requirement: Key figures in the history

Above the list, the sessions overview SHALL show a key figure row with three cards as soon as at least one completed session (`endedAt` set) exists:

| Card | Value | Rule |
| --- | --- | --- |
| Abgeschlossen | Count | completed sessions |
| Schläge | Sum | shots of these completed sessions |
| Trefferquote | Percent | weighted share of shots within the threshold of their own session |

Below the percentage value, the `Trefferquote` card SHALL show the basis as `X von Y Schlag/Schlägen` (X = shots within, Y = assessable shots) and the threshold as `± <Wert> <Einheit>` if all assessable completed sessions use the same threshold (mode, value and unit); if they use different thresholds, it SHALL show `Schwellen je Session`. Without assessable shots, the value SHALL be `–` and the basis `keine bewertbaren Schläge`. Every shot MUST be checked against the immutable threshold of its session (`toleranceMode`, `tolerance`, `toleranceUnit`), never against the current setting. The rate SHALL be weighted across all assessable shots (`round(innerhalb / bewertbar × 100)`), not as the mean of the session percentages. Sessions without a valid threshold (legacy data) SHALL count in `Abgeschlossen` and `Schläge`, but not enter the rate; only if such shots exist SHALL the quiet hint `Altdaten ohne Schwelle zählen nur bei den Schlägen.` appear below the cards. An average deviation across sessions MUST NOT be shown, because it mixes clubs, targets and units. If at least one completed and at least one open session exist, the line `N abgeschlossen · M offen` SHALL stand above the cards; the cards themselves count exclusively completed sessions. Without a completed session, no key figure row SHALL appear; open sessions stay visible via marking and banner. At 390 px normal text size, the three values SHALL stand on one baseline (±1 px), use tabular figures and stay within the 16-px inner margin. All values MUST be calculated locally without a network.

#### Scenario: Two completed sessions yield the key figures

- **WHEN** the user has two completed sessions with one shot each within the respective threshold of 5 yd and opens the sessions overview
- **THEN** the cards show `Abgeschlossen` 2, `Schläge` 2 and `Trefferquote` 100 %, below them the basis `2 von 2 Schlägen` and the threshold `± 5 yd`

#### Scenario: Open sessions do not count

- **WHEN** a session has no `endedAt` yet (younger than 24 hours) and the user opens the sessions overview
- **THEN** this session is missing in `Abgeschlossen`, `Schläge` and `Trefferquote`, but still appears as a live row in the list, and above the cards reads `N abgeschlossen · 1 offen`

#### Scenario: Basis and threshold stand in the hit rate

- **WHEN** completed sessions with the same threshold have 15 assessable shots and 13 hits
- **THEN** the `Trefferquote` card shows `87 %`, the basis `13 von 15 Schlägen` and the threshold `± 5,5 yd`

#### Scenario: Deviating thresholds do not become one number

- **WHEN** the assessable completed sessions use different thresholds (mode, value or unit)
- **THEN** instead of a single threshold value, the `Trefferquote` card shows `Schwellen je Session`

#### Scenario: Legacy data without threshold counts only in the shots

- **WHEN** a completed session has no valid threshold and contains shots
- **THEN** its shots increase `Abgeschlossen` and `Schläge`, but not the hit rate, and below the cards reads `Altdaten ohne Schwelle zählen nur bei den Schlägen.`

#### Scenario: No completed session

- **WHEN** only open sessions or no session at all exist
- **THEN** no key figure row appears; an open session stays visible via banner and live row, without producing key figures

#### Scenario: No assessable shots

- **WHEN** completed sessions exist, but no shots with a valid threshold
- **THEN** the `Trefferquote` card shows `–` and the basis `keine bewertbaren Schläge` instead of `0 %`

#### Scenario: Key figures work offline

- **WHEN** the device is in airplane mode and the user opens the sessions overview
- **THEN** key figures, basis, threshold and list are calculated exclusively from the locally stored data

#### Scenario: Key figures follow a shot correction

- **WHEN** the user deletes or corrects a shot in the summary and goes back to the sessions overview with the chevron
- **THEN** the cards show the updated shot count, basis and hit rate of the same database

### Requirement: Navigation to the overview

The sessions overview SHALL be reachable both from the session setup (start page) and from the session summary. The header SHALL follow the settings pattern: a 44×44-px back chevron (`←`, accessible name „Zurück“) on the left, a centered, single-line title „Deine Sessions“ and a header of 57 px (±1 px). The chevron SHALL lead back to the setup without creating a new history entry. In the footer, „Neue Session“ SHALL remain the only primary action; below it, „Einstellungen“ SHALL open the settings as a secondary action.

#### Scenario: Open from the setup

- **WHEN** the user taps „Sessions“ in the setup
- **THEN** the sessions overview is shown

#### Scenario: Open from the summary

- **WHEN** the user taps the back chevron in the session summary
- **THEN** the sessions overview is shown

#### Scenario: Back to the setup

- **WHEN** the user opens the sessions overview from the setup and taps the back chevron
- **THEN** the setup is visible again and the history length unchanged

#### Scenario: Settings from the footer

- **WHEN** the user taps „Einstellungen“ in the sessions overview and taps the back chevron in the index
- **THEN** the sessions overview is visible again

#### Scenario: Header geometry at 390 px

- **WHEN** the test opens the sessions overview at 390×844
- **THEN** the header is 57 px (±1 px) high, the chevron 44×44 px without wrapping and the title center within 1 px around the viewport center

#### Scenario: Focus after navigation

- **WHEN** the user switches from the setup into the sessions overview
- **THEN** the visible `h1` is the focused element

### Requirement: Review of past sessions

A tap on an entry of the sessions overview with `endedAt` set SHALL open the session summary (statistics and shot list according to capability `session-stats`) of exactly this session. A tap on an open session (`endedAt == null`) SHALL instead continue the running session under `#/session/<id>`; it MUST NOT trigger the summary, the state `SESSION_ENDED` or `openSessionReview`.

#### Scenario: Open a past session

- **WHEN** the user taps an ended session in the overview
- **THEN** the statistics view of this session with all stored shots is shown, including editing/deleting the shots

#### Scenario: Open session opens no summary

- **WHEN** the user taps a session without `endedAt` in the overview
- **THEN** `#/session/<id>` opens with the numpad, the session stays open, and no statistics view appears

### Requirement: Offline availability

The sessions overview and the review of past sessions MUST be calculated fully locally from the stored data, without network access.

#### Scenario: History in airplane mode

- **WHEN** the device is in airplane mode and the user opens the sessions overview and shows a past session
- **THEN** list and review are shown correctly from the locally stored data

### Requirement: Running session in the history

The overview SHALL mark an open session (`endedAt == null`) as running. The row shows `Läuft · N Schlag/Schläge` in the accent color `Sight Green` as text, not as a second green surface; its accessible name contains `läuft`. A tap on the row or its action `Fortsetzen` SHALL open `#/session/<id>` and continue the session with its stored shots; it MUST NOT call `openSessionReview`, set `SESSION_ENDED` or open the statistics. If at least one open session exists, a banner SHALL stand above the list: `Session läuft seit HH:MM · Fortsetzen` (local start time of the newest open session, `HH:MM` two-digit). The banner SHALL be an operable button with the same target and also appear when no completed session and thus no key figure row exists. With several open sessions, the banner names the newest; every open row stays individually continuable. After continuing, the URL shows `#/session/<id>`, the session stays open in the database, and the previous shots are retained. The 24-hour auto-close stays unchanged; a session completed by it then appears with a result instead of `Läuft`.

#### Scenario: Open row is marked as running

- **WHEN** an open session with 2 shots appears in the overview
- **THEN** the row shows `Läuft · 2 Schläge` in `Sight Green`, and the accessible name of the row contains `läuft`

#### Scenario: Tapping the live row continues

- **WHEN** the user taps an open row
- **THEN** the URL reads `#/session/<id>`, the numpad is visible, the statistics view is missing, and the session still has no `endedAt`

#### Scenario: Banner continues the newest open session

- **WHEN** an open session was started at 20:20 and the user opens the overview without a completed session
- **THEN** above the list reads `Session läuft seit 20:20 · Fortsetzen`, and a tap on the banner opens `#/session/<id>`

#### Scenario: Several open sessions stay individually continuable

- **WHEN** two open sessions exist and the user opens the overview
- **THEN** the banner names the newest, and each of the two live rows opens its own `#/session/<id>` URL when tapped

#### Scenario: No banner without an open session

- **WHEN** all sessions are completed and the user opens the overview
- **THEN** no `Session läuft seit … · Fortsetzen` banner appears

### Requirement: Key figure layout and text scaling

At 390 px and normal text size, the key figure row SHALL show three cards in one row; every card stays within the 16-px inner margin, the three values stand on one baseline (±1 px), and the labels have a fixed two-line slot, so that a wrapping label does not shift the values. At 320 px normal text size, the row MUST render without horizontal overflow and without truncated label. At 200 % text size (root 32 px), the row SHALL stack in one column: every card takes the full width within the inner margin, no label and no value is truncated, and the page has no horizontal overflow. The same rule applies to a list with at least nine sessions; the footer with `Neue Session` remains reachable without horizontal overflow. The values use tabular figures.

#### Scenario: Values stand on one baseline at 390 px

- **WHEN** the test renders the key figure row at 390×844 with normal text size
- **THEN** the three `.stat-value` boxes lie on the same baseline (±1 px), and the third card ends within the 16-px inner margin

#### Scenario: KPI stays without overflow at 320 px

- **WHEN** the test renders the key figure row at 320×568 with normal text size
- **THEN** `document.scrollWidth` equals `document.clientWidth`, and no label is truncated

#### Scenario: KPI stacks at 200 % text size

- **WHEN** the test renders the key figure row at 390 px width and root 32 px
- **THEN** the three cards stand one below the other, each within the inner margin, without truncated labels and without horizontal overflow

#### Scenario: Nine rows stay readable at 200 % text size

- **WHEN** nine sessions stand in the overview at 390 px width and root 32 px
- **THEN** the page has no horizontal overflow, and the rows overlap neither title nor key figures

### Requirement: Empty state with next step

If no session exists, the overview SHALL show an instructive empty state. If clubs are present, the heading reads `Noch keine Sessions`, the text `Eine Session trainiert die Ziel-Distanzen eines Schlägers. Danach siehst du hier Trefferquote und Verlauf.` and the next step `Starte deine erste Session – die App sagt die Distanz an.`; the primary action stays `Neue Session`. If no clubs exist, the empty state SHALL instead show `Lege zuerst einen Schläger an. Ohne Schläger kann keine Session starten.`, the primary action `Ersten Schläger anlegen` opens `#/einstellungen/schlaeger`, and `Neue Session` may not be offered. `Einstellungen` stays reachable as a secondary action. The empty state MUST work offline.

#### Scenario: Empty state with clubs explains the first session

- **WHEN** no session, but at least one club exists
- **THEN** the overview shows `Noch keine Sessions` with both explanation sentences and `Neue Session` as primary action

#### Scenario: Empty state without clubs leads to the clubs page

- **WHEN** neither session nor clubs exist
- **THEN** the overview shows `Lege zuerst einen Schläger an. Ohne Schläger kann keine Session starten.`, offers `Ersten Schläger anlegen` as primary action, and `Neue Session` is missing

#### Scenario: Creating the first club opens the clubs page

- **WHEN** the user taps `Ersten Schläger anlegen` in the empty state without clubs
- **THEN** `#/einstellungen/schlaeger` opens, and the way back leads into the overview

#### Scenario: Empty state works offline

- **WHEN** the device is in airplane mode and no session exists
- **THEN** the same empty state appears from the locally loaded clubs
