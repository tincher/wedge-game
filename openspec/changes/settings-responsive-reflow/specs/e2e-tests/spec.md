# Spec Delta

## ADDED Requirements

### Requirement: E2E suite covers responsive settings reflow

`app/e2e/settings-responsive.spec.js` SHALL verify the settings screens at 320×568 and 390×844 with root 32 px, using the German fixture from `app/e2e/helpers/lang.js` and helpers from `app/e2e/helpers/settings.js` (no real microphone or model download). It SHALL measure overflow via `document.documentElement.scrollWidth <= clientWidth` and boxes via `boundingBox()`/`getBoundingClientRect()`, keeping the 390×844 header guarantees (57 px ±1, centered title, 44×44 chevron) green.

#### Scenario: No horizontal overflow on any settings screen

- **WHEN** the spec opens the settings index, clubs, unit and threshold, voice input, data and sync at 320×568 and at 390×844 with root font size 32 px
- **THEN** `document.documentElement.scrollWidth` equals `document.documentElement.clientWidth` on each screen

#### Scenario: Index rows stack without losing the chevron

- **WHEN** the spec renders the settings index at 320×568 and at 390×844 with root font size 32 px
- **THEN** label and summary wrap or stack inside each row, the chevron's right edge stays within the row's right edge, and no row widens the document

#### Scenario: Club names stay visible in the bag

- **WHEN** the spec adds clubs with short and long names and opens the bag at 320×568 and at 390×844 with root font size 32 px
- **THEN** every `.club-row-name` has a visible width greater than zero and a non-zero height, long names wrap or show an ellipsis inside the row, range and delete sit inside the row without overlap, and the accessible name of edit/delete contains the full club name

#### Scenario: Header title is not overlapped and action wraps

- **WHEN** the spec opens the bag and the unit screen at 320×568 and at 390×844 with root font size 32 px
- **THEN** the title's bounding box does not intersect the back chevron or the `#add-club` action, the chevron remains 44×44 px, and `#add-club` moves into its own line below the title instead of overlapping it

#### Scenario: Unit title and voice model info are not clipped

- **WHEN** the spec opens the unit screen and the voice screen at 320×568 and at 390×844 with root font size 32 px
- **THEN** the „Einheit und Schwelle“ heading's `scrollWidth` fits its `clientWidth`, and every voice model name/status fits inside its row without overflowing the document

#### Scenario: Existing 390 px header guarantees hold

- **WHEN** the spec opens all five settings screens at 390×844 with normal text size
- **THEN** the header stays 57 px (±1 px) high, the title center is within 1 px of the viewport center, and the back chevron is 44×44 px

#### Scenario: All E2E tests run green

- **WHEN** `cd app && npm run test:e2e` is executed
- **THEN** all tests of the suite pass (0 failures), including `app/e2e/settings-responsive.spec.js`, `app/e2e/settings-index.spec.js`, `app/e2e/bag-screen.spec.js` and `app/e2e/settings-build-stamp.spec.js`
