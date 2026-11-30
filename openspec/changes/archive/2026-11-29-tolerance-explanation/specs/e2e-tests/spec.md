# E2E Tests Specification

## ADDED Requirements

### Requirement: E2E suite covers the explained hit rate

On the built bundle, the Playwright spec `app/e2e/tolerance-explanation.spec.js` SHALL check that the session summary calls the second card `Trefferquote`, shows the session's own threshold in the display unit, renders the explanatory sentence visibly only on the first display and retains it afterwards as the accessible description. It uses `installVoiceMocks` and `startSession` from `app/e2e/helpers/voiceMocks.js` and `seedSecurityData` from `app/e2e/helpers/securityData.js` (load the app once, then seed, then open `#/statistik/<id>`). It sets the viewport to 390 × 844 per test and measures via `boundingBox()`, `getComputedStyle()` and `document.documentElement.scrollWidth`; for 200 % text it sets `document.documentElement.style.fontSize` like `app/e2e/setup-card.spec.js`.

#### Scenario: All E2E tests run green

- **WHEN** `cd app && npm run test:e2e` is executed
- **THEN** all tests of the suite pass (0 failures), including `tolerance-explanation.spec.js` as well as the existing `summary-payoff.spec.js`, `navigation-hub.spec.js`, `session-tolerance.spec.js` and `csv-export.spec.js`

#### Scenario: Hit rate names the converted threshold

- **WHEN** a session with absolute threshold 5 m is opened with display unit yards
- **THEN** the label of the second card reads `Trefferquote` and the threshold line `innerhalb 5,5 yd`

#### Scenario: Explanation only the first time, afterwards for screen readers

- **WHEN** the summary is opened in a fresh browser context and then reloaded
- **THEN** the sentence „Sie zählt die Schläge, die innerhalb der Schwelle am Ziel liegen.“ is visible on the first display, no longer visually visible after the reload, but still the content of the card's `aria-describedby` target

#### Scenario: Legacy data without threshold shows no invented rate

- **WHEN** a session without a stored threshold is opened
- **THEN** the card shows `Trefferquote`, the value `–` and `ohne Schwelle`, but neither an explanatory sentence nor `0 %`

#### Scenario: No overflow at 320 px and 200 % text

- **WHEN** the summary is opened at 320 × 568 with a 16 px root font as well as at 390 × 844 with a 32 px root font
- **THEN** `document.documentElement.scrollWidth === clientWidth` each time, and the card stays fully visible
