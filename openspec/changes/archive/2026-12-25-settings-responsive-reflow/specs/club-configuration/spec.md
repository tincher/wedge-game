# Spec Delta

## MODIFIED Requirements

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
