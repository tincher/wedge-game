# Session Stats Specification

## ADDED Requirements

### Requirement: Hit rate card in the summary

The second key figure card of the session summary SHALL be called `Trefferquote` and show the share of shots within the session's own threshold as a percentage value. Immediately below the value, the card SHALL name the threshold in the active display unit: in absolute mode `innerhalb <Wert> <Einheit>` (e.g. `innerhalb 5,5 yd`, conversion via `formatDistance`, at most one decimal place with a German decimal comma), in percent mode `innerhalb <Wert> % der Ziel-Distanz` without a distance unit. If the stored threshold and the display unit are the same, no second value MUST appear. If the session lacks a stored threshold (legacy data), the value SHALL read `–` and the line `ohne Schwelle`; a 0 % rate MUST NOT appear.

On the first display of the summary, exactly one sentence SHALL explain the number in plain language („Sie zählt die Schläge, die innerhalb der Schwelle am Ziel liegen.“). After the first display, the sentence MUST no longer appear visually; the card SHALL then show only label, value and threshold. The sentence MUST be retained as the accessible description of the card: the card carries `role="group"`, is named via the label and connected via `aria-describedby` to the sentence, which after the first time stands in an `sr-only` element. Without a stored threshold, neither the sentence SHALL appear nor the marker be set. The marker SHALL lie exclusively locally (`localStorage`), MUST NOT be synchronized and MUST be resettable by deleting the app data.

#### Scenario: Card is called Trefferquote and names the threshold

- **WHEN** a session with absolute threshold 5 m is opened with display unit yards
- **THEN** the second card is called `Trefferquote`, shows the percentage value and below it `innerhalb 5,5 yd`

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

- **WHEN** a screen reader targets the hit rate card as a group
- **THEN** it is named via `Trefferquote` and described via `aria-describedby` with the explanatory sentence, even when the latter is visually hidden

#### Scenario: Deleted app data resets the hint

- **WHEN** the local marker is deleted and the summary is opened again
- **THEN** the explanatory sentence appears visibly again

#### Scenario: Legacy data without threshold invents no rate

- **WHEN** a session without a stored threshold is opened
- **THEN** the card shows `Trefferquote`, the value `–` and the line `ohne Schwelle`, but no explanatory sentence and no 0 % rate

#### Scenario: Card stays legible in the narrow layout

- **WHEN** the summary is opened at 320 × 568 or at 390 px with a 200 % root font
- **THEN** `document.documentElement.scrollWidth` stays equal to `clientWidth`, and label, value, threshold and explanatory sentence wrap within the card instead of widening the page
