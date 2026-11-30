# Spec Delta

## ADDED Requirements

### Requirement: E2E suite simulates model status without a network

The E2E suite SHALL simulate the state of the voice model list deterministically without a real model download: the existing mock `window.__E2E_VOICE_MOCK__` (helper `app/e2e/helpers/voiceMocks.js`) is extended by a configurable model availability (loaded model keys, simulated download progress), so that specs can check loaded, partially loaded and empty states without a network. No spec may trigger the download of a real model. New spec `app/e2e/voice-models.spec.js`: UI English with the English model (mock transcript "seventy three" → 73), UI English with only the German model (mock transcript "dreiundsiebzig" → 73, parsing follows the model), and a missing model (error message with link → navigation to the settings, download action simulates success).

#### Scenario: All E2E tests run green

- **WHEN** `cd app && npm run test:e2e` is executed
- **THEN** all tests of the suite pass (0 failures), including `voice-models.spec.js`, without any model download

#### Scenario: English recognition with the English model

- **WHEN** the UI is set to English, the English model is mocked as loaded and the test feeds the transcript "seventy three"
- **THEN** the value 73 appears in the confirmation countdown (`.confirm-value`)

#### Scenario: A missing model leads into the settings

- **WHEN** no model is loaded and the user triggers speech recognition in the session
- **THEN** the English error message appears with a localized link/button, the test navigates by click into the settings to the model list, and the simulated download completes successfully

#### Scenario: Download does not block the session flow

- **WHEN** a simulated model download runs and the user makes numpad entries in parallel
- **THEN** manual entry works unchanged (manual entry takes precedence)
