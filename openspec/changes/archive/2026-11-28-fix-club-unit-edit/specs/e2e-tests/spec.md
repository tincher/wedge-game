# E2E Tests Specification

## ADDED Requirements

### Requirement: Club units are regression-tested in the browser

The Playwright spec `app/e2e/club-units.spec.js` SHALL check the display and storage of the club unit against the built app bundle. It uses `openSettings` and `addClub` from `app/e2e/helpers/voiceMocks.js`; clubs are created via the UI for the tests.

#### Scenario: Unchanged editing preserves a yards range

- **WHEN** the test creates PW 100–135 yd via the UI, sets metres as the display unit and saves the club unchanged
- **THEN** the row stays at 91–123 m, switching back shows 100–135 yd, and IndexedDB contains unit `yd` as well as minDistance 100 and maxDistance 135

#### Scenario: A new club takes over the metres unit

- **WHEN** the test sets metres as the display unit and creates a club with 60–110
- **THEN** IndexedDB contains the club with unit `m`, minDistance 60 and maxDistance 110

#### Scenario: All E2E tests run green

- **WHEN** `cd app && npm run test:e2e` is executed
- **THEN** all tests of the suite pass (0 failures), including `club-units.spec.js` as well as the existing `clubs.spec.js`, `settings.spec.js`, `settings-model-download.spec.js`, `sync.spec.js` and `offline.spec.js`
