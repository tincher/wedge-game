# Club Configuration Specification

## Purpose

Lets the user manage his clubs with individual distance ranges and central game settings (display unit, failure threshold) persistently and locally on the device.

## Requirements

### Requirement: Create clubs

The app SHALL allow creating a club with a name and a distance range (minimum and maximum distance in the active display unit). The range MUST be validated: both values greater than 0 and minimum distance less than maximum distance. The name MUST not be empty. Creation SHALL happen via a `+ Hinzufügen` action on the clubs page; the form is not permanently open, but appears only after `+ Hinzufügen` with the title „Schläger hinzufügen“ and the action „Hinzufügen“.

#### Scenario: Successful creation

- **WHEN** the user creates a club with the name "SW", minimum distance 60 and maximum distance 110
- **THEN** the club appears in the club list and is available for selection in the play flow

#### Scenario: Invalid range is rejected

- **WHEN** the user enters a range where the minimum distance is greater than or equal to the maximum distance
- **THEN** the app shows an error message and does not save the club

#### Scenario: Creation behind add

- **WHEN** the user opens the clubs page
- **THEN** the form is not permanently open; only `+ Hinzufügen` opens it with the action „Hinzufügen“

#### Scenario: Empty name is rejected

- **WHEN** the user creates a club without a name (or only spaces)
- **THEN** the app shows an error message and does not save the club

### Requirement: Edit and delete clubs

The app SHALL allow editing a club's name and range as well as deleting a club. Already recorded sessions and shots of a deleted club MUST be retained.

Editing SHALL be a visible mode: a tap on the row opens a panel with the title „Schläger bearbeiten – <Name>“, a highlighted row, a scroll to the row, focus in the name field and the actions „Abbrechen“ and „Änderungen speichern“. The actions SHALL each be at least 44 px high and single-line (stacked, primary action at the bottom and full width), so that the label does not wrap at 390 px. Deleting SHALL be a calm row action (no red pill button); the in-app confirmation names the club and offers delete/cancel. Delete confirmation and edit form SHALL be mutually exclusive (opening one action closes the other). The confirmation SHALL close with Escape without deleting and return focus to the delete button of the affected row. After deleting, an undo snackbar (about 5 s, in memory only) SHALL restore the club with its original ID, so that history and session references are preserved; after saving a club, focus SHALL lie on the saved row.

**Editing preserves the stored unit.** When saving an edited club, the distance SHALL be stored in the unit in which it was entered; the stored values of an unchanged club MUST remain unchanged.

#### Scenario: Adjust range afterwards

- **WHEN** the user changes and saves the maximum distance of an existing club
- **THEN** the next session start uses the new range

#### Scenario: Delete a club with history

- **WHEN** the user deletes a club for which shots have already been recorded
- **THEN** the club disappears from the selection, the recorded shots remain stored unchanged

#### Scenario: Save an unchanged club in meter display

- **WHEN** the display unit is meters and the user opens a club (100–135 yd) and saves it without changes
- **THEN** minDistance/maxDistance/unit remain unchanged (100/135/yd) and the display stays at 91–123 m

#### Scenario: Create a new club in meter display

- **WHEN** the display unit is meters and the user enters a new club 60–110
- **THEN** it is stored with unit m and 60/110

#### Scenario: Convert a changed value back

- **WHEN** the user edits a club in the non-default unit and changes a value in doing so
- **THEN** the new value is converted back into the stored unit, rounded like displayValue

#### Scenario: Edit mode is visible

- **WHEN** the user taps a club row
- **THEN** a panel appears with the title „Schläger bearbeiten – <Name>“, a highlighted row, focus in the name field and the actions „Abbrechen“ and „Änderungen speichern“

#### Scenario: Edit actions stay single-line

- **WHEN** editing is open at 390 px
- **THEN** „Abbrechen“ and „Änderungen speichern“ are each at least 44 px high, without a wrapping label

#### Scenario: Delete and edit exclude each other

- **WHEN** an edit is open and the user taps delete for another club
- **THEN** the edit form closes, and only the confirmation for the tapped club is visible

#### Scenario: Escape cancels deleting

- **WHEN** the delete confirmation is open and the user presses Escape
- **THEN** the confirmation is closed, nothing was deleted, and focus lies on the delete button of the row

#### Scenario: A saved club receives focus

- **WHEN** the user creates or edits and saves a club
- **THEN** focus lies on the row button of the saved club

#### Scenario: Undo after deleting

- **WHEN** the user deletes a club and taps undo within the undo window
- **THEN** the club is back in the list with its original ID; recorded shots are retained

### Requirement: Switch display unit

The app SHALL provide a switchable display unit (yards or meters, default yards). Stored values MUST remain unchanged in their input unit; the conversion (1 yard = 0.9144 m) happens only for display, rounded to whole numbers.

#### Scenario: Switch from yards to meters

- **WHEN** the display unit is switched from yards to meters
- **THEN** the app shows all distance values converted into meters, without changing the stored values

### Requirement: Configure failure threshold

The app SHALL make the failure threshold configurable as the default for new sessions – consisting of mode and value. Mode `absolut`: a distance in the active display unit (default 5 in the display unit, so 5 yd with the default yards), integer. Mode `prozentual`: a share of the target distance in percent, decimal values allowed (e.g. 7.5 %). The absolute threshold is entered and stored in the display unit; `thresholdUnit` follows the display unit. A change of the display unit takes the value over unchanged and does not convert it. The threshold serves statistics evaluation and later the failure definition in training. Every session receives its own immutable copy of the threshold at start (capability `practice-session`).

#### Scenario: Change threshold

- **WHEN** the user changes the default value or mode of the failure threshold in the settings
- **THEN** every newly started session uses the new threshold as a preset; already running or finished sessions keep their stored threshold

#### Scenario: Absolute threshold appears in the display unit

- **WHEN** the display unit is yards and the user opens the settings for unit and threshold
- **THEN** the field is labeled `Toleranz (Yards)`, shows the stored value 5 and names yards as the display unit in the hint; an additional converted equivalent does not appear

#### Scenario: Unit change leaves the threshold value unchanged

- **WHEN** the absolute threshold 5 is stored in yards and the user switches the display unit to meters
- **THEN** the field stays at 5, `thresholdUnit` switches to meters and the stored value remains 5; no conversion takes place

#### Scenario: Old meter threshold moves into the display unit without conversion

- **WHEN** an existing installation stores the display unit yards and an absolute threshold of 5 m and the app starts
- **THEN** `thresholdUnit` is set to yards, while the value 5 remains unchanged; the display shows `Toleranz (Yards)` with 5

#### Scenario: Configure percentage threshold

- **WHEN** the user sets the mode to percentage and enters 7.5 as the value
- **THEN** the default for new sessions is a tolerance of 7.5 % of the target distance

#### Scenario: Absolute threshold stays integer

- **WHEN** the user enters a non-integer value in absolute mode
- **THEN** the app shows an error message and does not save the value

### Requirement: Local persistence of the configuration

Clubs and settings MUST be stored locally and persistently on the device, without a network connection.

#### Scenario: Configuration survives app restart

- **WHEN** the app is fully closed after creating clubs and changing settings and reopened offline
- **THEN** all clubs and settings are available unchanged

### Requirement: Club list sorted and readable

The app SHALL sort clubs ascending by minDistance (converted to the display unit), ties by maximum distance then name; distances use `tabular-nums`. Long names SHALL truncate with an ellipsis without horizontal scroll. At 320 px and 200 % text the name SHALL take priority: never a zero-width clip, use the row width and wrap where needed, with range and delete moving below the name when they no longer fit. The full club name SHALL stay accessible.

#### Scenario: Ascending order

- **WHEN** the user creates clubs with different minimum distances
- **THEN** the list appears ascending by minimum distance, not in random UUID order

#### Scenario: Long names are truncated

- **WHEN** a club has a very long name
- **THEN** the name is truncated with an ellipsis and the page does not scroll horizontally

#### Scenario: Club names stay visible at 320 px and 200 % text

- **WHEN** the clubs screen lists clubs (including long names such as „Callaway Paradym …“) at 320×568 or at 390×844 with root font size 32 px
- **THEN** every club name has a visible width greater than zero, no name is clipped to a 0-px column, and the page has no horizontal overflow

#### Scenario: Range and delete move to a second line when space is tight

- **WHEN** a club row is rendered at 320×568 or at 390×844 with root font size 32 px
- **THEN** the name uses the first line, the range and delete action are stacked below it inside the row, and neither the range nor the delete button overlaps or clips the name

### Requirement: Empty bag state

The app SHALL show an empty state with an explanation and exactly one primary CTA („+ Hinzufügen“) when no clubs exist, instead of an empty list next to an open form. The empty-state CTA SHALL be at least 44 px high and open the add form; while the list is empty, the header MUST NOT additionally render a second „+ Hinzufügen“ action. With at least one club, the header action „+ Hinzufügen“ remains the add action and the empty state disappears.

#### Scenario: Empty club list

- **WHEN** the user opens the clubs page without created clubs
- **THEN** an explanation appears (e.g. „Noch keine Schläger“) and exactly one „+ Hinzufügen“ CTA is visible, with no duplicate add action in the header, and the CTA is at least 44 px high

#### Scenario: Empty-state CTA opens the add form

- **WHEN** the user taps the empty-state „+ Hinzufügen“ CTA
- **THEN** the form opens with the title „Schläger hinzufügen“ and the action „Hinzufügen“

#### Scenario: Non-empty bag offers the header add action

- **WHEN** the user has created at least one club
- **THEN** the empty state is gone and the header „+ Hinzufügen“ action is visible as the add action

### Requirement: Hit areas and accessible names of club rows

The app SHALL provide hit areas of at least 44×44 px with at least 12 px spacing for club rows. The accessible name of each row button (edit and delete) SHALL contain the club name. This SHALL also hold at 320×568 and at 200 % text where the visual name may wrap or be truncated: the accessible name MUST include the full club name (e.g. via `aria-label` or the untruncated text), and the edit and delete actions SHALL remain at least 44×44 px.

#### Scenario: Hit areas large enough

- **WHEN** the club rows are rendered at 390 px width
- **THEN** the row buttons are at least 44×44 px large and at least 12 px apart from each other

#### Scenario: Accessible names contain the club

- **WHEN** a screen reader reads the row buttons
- **THEN** each accessible name contains the club name (e.g. „SW bearbeiten“, „SW löschen“)

#### Scenario: Accessible full name at 320 px and 200 % text

- **WHEN** a club with a long name is rendered at 320×568 or at 390×844 with root font size 32 px
- **THEN** the accessible names of the edit and delete buttons still contain the full club name, and both buttons remain at least 44×44 px
