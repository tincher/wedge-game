# E2E Tests Specification

## ADDED Requirements

### Requirement: E2E suite covers the session identity of the summary

On the built bundle, the Playwright spec `app/e2e/summary-identity.spec.js` SHALL check that the session summary names the session being viewed with club, German date and rounded duration, that these details match the tapped history row, that legacy data and edge cases stay honest and that the line stays legible at 320 px as well as 200 % text without horizontal overflow. The spec uses `installVoiceMocks` and `startSession` from `app/e2e/helpers/voiceMocks.js`, `openSettings`, `addClub` and `readStore` from `app/e2e/helpers/settings.js` as well as `seedSecurityData` from `app/e2e/helpers/securityData.js` (load the app once, then seed, then open `#/statistik/<id>` or `#/sessions`). It sets the viewport to 390 × 844 per test, measures via `boundingBox()`/`getComputedStyle()` and sets the root font size for the 200 % scenario like `app/e2e/setup-card.spec.js`.

#### Scenario: All E2E tests run green

- **WHEN** `cd app && npm run test:e2e` is executed
- **THEN** all tests of the suite pass (0 failures), including `summary-identity.spec.js`

#### Scenario: Meta line matches the tapped history row

- **WHEN** the test opens a completed session with club, start and end time in the history hub and compares the meta line of the summary with the row tapped before
- **THEN** the meta line names the same club, the same local date and the duration rounded from the stored timestamps, and the history row names the same session

#### Scenario: Open session and legacy data invent nothing

- **WHEN** a session without `endedAt` is opened via `#/statistik/<id>` and a second session without `clubName` and without a valid `startedAt` is opened
- **THEN** the duration segment is missing for the open session (no `0 min`), and the legacy session shows `Unbekannter Schläger` without date and without duration

#### Scenario: No overflow at 320 px and 200 % text

- **WHEN** the test measures the summary with a long club name at 320 × 568 with a 16 px root font as well as at 390 × 844 with a 32 px root font
- **THEN** `document.documentElement.scrollWidth === clientWidth` each time, the meta line wraps within the page, and the header stays on one line (about 57 px high at 320 px, at 200 % text with the larger font but without a second line)

#### Scenario: Heading is described by the meta line

- **WHEN** the test checks the accessible description of the heading and the role of the meta line
- **THEN** the heading carries `aria-describedby="summary-identity"`, the meta line is a group with a fully spelled-out description (`Samstag`, `November`, `12 Minuten`), and no additional live region exists for the same details
