# E2E Tests Specification

## ADDED Requirements

### Requirement: E2E suite covers truth and safe review of the summary

The Playwright spec `app/e2e/summary-payoff.spec.js` SHALL check on the built bundle that the session summary shows the right numbers in every display unit, gives every shot a verdict, allows deletion only via the edit state with undo, keeps the editor in the design system and stays legible at 320 px and 200 % text without horizontal overflow. The spec uses `installVoiceMocks`, `startSession` from `app/e2e/helpers/voiceMocks.js`; `openSettings`, `addClub`, `readStore` from `app/e2e/helpers/settings.js`; `seedSecurityData` from `app/e2e/helpers/securityData.js` for sessions and shots stored in meters (load the app once, then seed, then open `#/statistik/<id>`). It sets the viewport to 390 × 844 per test and measures via `boundingBox()`/`getComputedStyle()`; the font size scenarios set `document.documentElement.style.fontSize` like `app/e2e/setup-card.spec.js`.

#### Scenario: All E2E tests run green

- **WHEN** `cd app && npm run test:e2e` is executed
- **THEN** all tests of the suite pass (0 failures), including `summary-payoff.spec.js`

#### Scenario: Meters session in yards and back

- **WHEN** a session with `unit: 'm'`, target 60 m, actual 70 m and absolute threshold 5 m is seeded and opened with display unit yards
- **THEN** the rows show „66 yd“ and „77 yd“ (not „60 yd“/„70 yd“), the tolerance line „Toleranz: ±5 m · 5,5 yd“ and the meta line „Entfernungen in Yards“; after switching to meters the same rows show „60 m“/„70 m“, the tolerance line „Toleranz: ±5 m“ and the meta line „Entfernungen in Metern“

#### Scenario: Verdict decides exactly at the rounded threshold

- **WHEN** a session with absolute threshold 5 m and two shots stored in yards with target 59,7 yd and exact deviations of 5,4 yd and 5,6 yd is opened with display unit yards
- **THEN** the first result cell carries the hit mark `✓` and the second the miss mark `×`, although both actual values appear as „65 yd“

#### Scenario: Idle row without deletion, undo restores

- **WHEN** a session with 12 shots is opened, the test checks the idle rows for actions, then opens „Bearbeiten“ of shot 4, taps „Löschen“ and then taps „Rückgängig“
- **THEN** every idle row has exactly one visible action („Bearbeiten“, ≥44 × 44 px) and no delete action, after deletion the snackbar „„Schlag 4“ gelöscht.“ with „Rückgängig“ and 11 rows appears, and after „Rückgängig“ 12 rows with the same shot ID and the same key figures are present again

#### Scenario: Editor keeps metric, unit and validation

- **WHEN** the test taps „Bearbeiten“, measures the field metrics, empties the field and taps „Speichern“
- **THEN** the field is at least 44 px high, has a non-white surface and at least 1 rem font, shows the suffix „yd“, the data row keeps its height, and the empty save attempt shows „Bitte eine Distanz größer als 0 eingeben.“ with `aria-invalid="true"` without a write to IndexedDB

#### Scenario: Valid editor value is converted into the stored unit

- **WHEN** a session stored in meters is displayed in yards and the test enters 77 in the editor and saves
- **THEN** the shot in IndexedDB contains `actualDistance` ≈ 70,41 m (tolerance ±0,05) and the key figures are updated

#### Scenario: No overflow and no shrinking at 320 px and 200 % text

- **WHEN** the test measures the summary at 320 × 568 with a 16 px root font as well as at 390 × 844 with a 32 px root font
- **THEN** `document.documentElement.scrollWidth === clientWidth` each time, every number stands with its unit on one line, and the computed font size of the table cells is at least 24 px with a 32 px root
