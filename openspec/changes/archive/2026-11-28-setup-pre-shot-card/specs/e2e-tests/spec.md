## ADDED Requirements

### Requirement: E2E suite covers the pre-shot card

The Playwright suite SHALL check the setup pre-shot card as its own browser regression in `app/e2e/setup-card.spec.js`. It SHALL use the shared helpers `app/e2e/helpers/settings.js` (create clubs, settings) and – for starting with voice input – `app/e2e/helpers/voiceMocks.js` (`installVoiceMocks`, `enableVoice`, `startSession`), so that no real microphone, no TTS and no ASR model are needed. The spec SHALL prove: one-tap start with the values of the last session, preselection without history, range disclosure with „angepasst · zurücksetzen“, tolerance disclosure with the exact display value, inline validation without `window.alert`, first-start path without clubs, hit areas ≥44 px, thumb-anchored start action as well as reflow at 320 px and 200 % text size. Existing specs that use setup selectors or header actions SHALL be adapted to the new footer actions and disclosure selectors without losing their previous assurances.

#### Scenario: All E2E tests run green

- **WHEN** `cd app && npm run test:e2e` is executed
- **THEN** all tests of the suite pass (0 failures), including `app/e2e/setup-card.spec.js`

#### Scenario: One-tap start repeats the last session

- **WHEN** `app/e2e/setup-card.spec.js` ends a session via the card and opens the setup again
- **THEN** the card shows club, range, mode and tolerance of the last session and „Wie letzte Session“, and a tap on the primary action starts the session with exactly these values

#### Scenario: Validation error appears inline and blocks the start

- **WHEN** the test enters min 200 and max 150 and taps the primary action
- **THEN** an error text appears in the card, no native dialog opens, and the URL stays `/`

#### Scenario: First start leads to the club screen

- **WHEN** the test opens the setup without a configured club and taps the primary action
- **THEN** `#/einstellungen/schlaeger` opens

#### Scenario: Hit areas and footer anchoring

- **WHEN** the test opens the setup at 390×844 and 320×700
- **THEN** `#open-sessions`, `#open-config`, the segment options and „Toleranz ändern“ are at least 44 px high, and the primary action lies at the lower end of the column

#### Scenario: No overflow at 320 px and 200 % text

- **WHEN** the test opens the setup at 320 px width with a 32 px root font size
- **THEN** `document.documentElement.scrollWidth` is not greater than `clientWidth`, and the title „Neue Session“ is fully visible
