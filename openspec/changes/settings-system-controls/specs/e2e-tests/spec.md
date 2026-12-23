# Spec Delta

## ADDED Requirements

### Requirement: E2E suite covers settings system controls

The Playwright spec `app/e2e/settings-controls.spec.js` SHALL check the settings design-system controls at 390×844 via computed styles and bounding boxes on the built bundle, using `app/e2e/helpers/settings.js` and `app/e2e/helpers/voiceMocks.js` (`installVoiceMocks`, `VOICE_MODEL_KEYS`). Existing bag specs and helpers SHALL adapt to the single empty-state add action without weakening assertions.

#### Scenario: All E2E tests run green

- **WHEN** `cd app && npm run test:e2e` is executed
- **THEN** all tests of the suite pass (0 failures), including `settings-controls.spec.js` and the adapted `clubs.spec.js`, `bag-screen.spec.js`, `settings-saves.spec.js`, `settings-index.spec.js`, `voice-settings.spec.js`, `settings-model-download.spec.js` and `sync.spec.js`

#### Scenario: Settings controls use the system font and 44 px height

- **WHEN** the spec opens the settings index, clubs, unit and threshold, voice input, data and sync screens at 390×844
- **THEN** every visible button, input and select computes the body `system-ui` font stack with `line-height: 1.4`, and every one has a height of at least 44 px, including the borderless primary buttons and the voice „Herunterladen“ buttons

#### Scenario: One primary action where scoped and single empty-state CTA

- **WHEN** the spec opens the voice screen with both models not loaded and the empty clubs screen
- **THEN** the voice screen shows two secondary „Herunterladen“ buttons and zero `.btn-primary`, the empty clubs screen shows exactly one visible „+ Hinzufügen“ button and no header duplicate, and each non-sync settings view has at most one visible `.btn-primary`

#### Scenario: Form field grouping is measured on unit and sync

- **WHEN** the spec measures the unit and threshold screen and the sync screen at 390×844
- **THEN** every label sits 6 px (±1 px) above its own control, and consecutive fields are separated by at least 16 px

#### Scenario: Loading state, color scheme and progress are dark and readable

- **WHEN** the spec starts a speech model download with a stalled model stream and observes the loading state
- **THEN** the loading status computes Sight Green (`rgb(74, 222, 128)`) with contrast of at least 4.5:1 against the row surface, the root computes `color-scheme: dark`, `<meta name="color-scheme" content="dark">` exists, and the progress element computes dark color scheme with a Sight-Green accent

#### Scenario: Switches are accessible system switches with visible focus

- **WHEN** the spec opens voice input and sync, toggles each switch and tabs to a control
- **THEN** every toggle row is at least 44 px high, the switch is found by `role="switch"` with matching `aria-checked` after toggling, it renders with the designed switch styling instead of a platform checkbox, and keyboard focus draws a solid 2 px Sight-Green outline

#### Scenario: Failed model download focuses the English error banner

- **WHEN** the spec triggers a failing model download through `installVoiceMocks` with a `{ fail: true }` download plan
- **THEN** the `role="alert"` error banner shows the English message from `errors.json`, `document.activeElement` is the banner (not `BODY`), and the model row returns to „Nicht geladen“ with the secondary „Herunterladen“ action

#### Scenario: Existing bag and settings specs remain unweakened

- **WHEN** the adapted `clubs.spec.js`, `bag-screen.spec.js`, `settings-saves.spec.js` and the shared `addClub` helper run against the empty bag
- **THEN** they open the add form through the single empty-state CTA (or the header action when clubs exist) and keep all previous assertions unchanged
