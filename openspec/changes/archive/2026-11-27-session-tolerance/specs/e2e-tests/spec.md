# Spec Delta

## ADDED Requirements

### Requirement: E2E suite covers the session's own miss threshold

The Playwright E2E suite (`app/e2e/session-tolerance.spec.js`) SHALL ensure that the mode/value from the settings are correctly pre-filled into the session setup, can be overridden there per session (without changing the settings) and that the session summary calculates the hit quality according to the session's own, exact threshold. All tests run against the built bundle with the voice mocks from `app/e2e/helpers/voiceMocks.js`.

#### Scenario: All E2E tests run green
- **WHEN** `cd app && npm run test:e2e` is executed
- **THEN** all tests of the suite pass (0 failures), including `session-tolerance.spec.js`

#### Scenario: Settings mode is pre-filled into the setup
- **WHEN** the threshold mode in the settings is set to "prozentual" with value 10 and saved and a session is started afterwards
- **THEN** the session setup (`.setup-view`) shows the mode "prozentual" and the value 10 pre-filled

#### Scenario: Setup override changes only the session, not the settings
- **WHEN** the threshold value is changed to 5 in the session setup and the session is started
- **THEN** the session uses the threshold 5; after the session end the settings still show the value 10

#### Scenario: Percentage threshold decides the hit quality exactly
- **WHEN** a club with range 70–90 is configured, the session runs with a percentage threshold of 10 %, shots are entered via numpad (e.g. target 80, actual 74 → within at 10 %, actual 70 → outside) and the session is ended
- **THEN** the session summary shows the hit rate exactly according to the percentage rule (74 with target 80 counts as a hit, 70 does not), without rounding

#### Scenario: Absolute threshold follows the session unit
- **WHEN** the display unit is yards, the absolute threshold is 5 m and a session is started
- **THEN** the session stores the threshold exactly converted into yards (5 m = 5/0,9144 yd, rounded only for the display); the summary evaluates with this value

#### Scenario: Session threshold survives reload
- **WHEN** a session with an overridden threshold is ended and the app is reloaded
- **THEN** the session summary opened again shows the same threshold and the same hit rate as before the reload
