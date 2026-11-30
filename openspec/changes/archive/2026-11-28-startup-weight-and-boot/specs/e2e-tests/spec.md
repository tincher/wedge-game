## ADDED Requirements

### Requirement: E2E suite covers start and startup weight

The Playwright suite SHALL run its own regression in `app/e2e/startup.spec.js` that checks the visible start and the startup weight. It SHALL run without a real microphone, TTS and model and use `app/e2e/helpers/voiceMocks.js` where needed. It SHALL check: the loading line appears before or with the first render and disappears afterwards, the watchdog replaces it with the error message including „Erneut laden“ after the wait expires, a rejected `initApp` start renders the error surface, the `pending` status reads „Wird vorbereitet …“, and the setup with voice disabled triggers no request to the `vosk-browser` bundle or the model file.

#### Scenario: All E2E tests run green

- **WHEN** `cd app && npm run test:e2e` is executed
- **THEN** all tests of the suite pass (0 failures), including `app/e2e/startup.spec.js`

#### Scenario: Loading line and first screen

- **WHEN** the test opens the app and waits for the first screen
- **THEN** the loading line was visible before the first render (`#boot`) and is no longer in the DOM afterwards

#### Scenario: Watchdog shows retry

- **WHEN** the test blocks the app module and lets the wait expire
- **THEN** `#boot` shows „Die App konnte nicht geladen werden.“ and an action „Erneut laden“

#### Scenario: Setup loads no Vosk

- **WHEN** the test opens the setup with voice disabled and records all requests
- **THEN** the list contains no request whose URL contains `vosk-browser` or the model file

#### Scenario: Status line names no technical state

- **WHEN** the test opens the setup before the service worker is ready
- **THEN** the status text reads „Wird vorbereitet …“
