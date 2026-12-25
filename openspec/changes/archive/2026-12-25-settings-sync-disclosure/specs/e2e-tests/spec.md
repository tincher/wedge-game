# Spec Delta

## ADDED Requirements

### Requirement: E2E suite covers sync disclosure and guided flow

The Playwright spec `app/e2e/settings-sync-disclosure.spec.js` SHALL cover the progressive sync screen on the built bundle at 390×844. It SHALL use `app/e2e/helpers/settings.js` (`openSettings`, `openSync`, `expandSyncAdvanced`, `readSettings`, `addClub`) and `app/e2e/helpers/accountMocks.js` (`mockAuthServer`, `mockAuthMode`, `writeSettings`, `installWebAuthnMock`). It MUST run without a real server and assert geometry with `boundingBox()` and focus with `document.activeElement`.

#### Scenario: Default sync-off screen is compact and reveals advanced fields

- **WHEN** the test opens the sync screen with sync off and presses „Erweitert“
- **THEN** the start state shows only the toggle, status/hint, server URL and closed disclosure without credentials or action buttons; expanding reveals storage mode and retention and focuses storage mode; no values were persisted

#### Scenario: Typed URL while sync is off probes without showing credentials

- **WHEN** the test types a mocked `multi` server URL into `#settings-server` on the compact sync-off screen, waits for the debounced probe, then checks `#sync-credentials` and toggles `#settings-sync-enabled` on without saving
- **THEN** exactly one `/api/auth/mode` request was made without secret/save/test, the URL node, value and focus are retained, `#sync-credentials` stayed hidden while sync was off, and once sync is on it becomes visible with `data-auth-mode="multi"` and the sign-in flow

#### Scenario: Guided steps follow the discovered auth mode

- **WHEN** the test enables sync against a mocked `single` or `multi` server
- **THEN** in unknown mode only the mode-status block with inline `#auth-mode-retry` shows and no `#test-connection`/`#sync-now`; in `single` mode secret and final actions appear; in `multi` signed-out account flow appears with final actions hidden; after sign-in the final actions appear; each visible `.sync-actions .btn` is at least 44 px high and its label stays on one line

#### Scenario: One primary action and dirty-only save bar

- **WHEN** the test toggles sync on at 390×844 and later saves
- **THEN** while dirty `#save-sync` is the sole primary action, sits in the sticky bar within the viewport (height ≥44 px), and is visible without scrolling; clicking it shows „Gespeichert“ in `#sync-saved`, retains focus there, hides the save button and removes the sticky bar; in a clean multi code-entry state `#auth-verify-code` is primary and `#auth-passkey-signin` is secondary

#### Scenario: Hidden invalid retention opens disclosure with focused error

- **WHEN** the test types an invalid retention, closes the disclosure and presses „Speichern“
- **THEN** the disclosure opens, `#settings-retention-error` is visible, `#settings-retention-days` has `aria-invalid="true"` and focus, and IndexedDB is unchanged

#### Scenario: Code request and sign-out focus

- **WHEN** the test requests a code and later opens sign-out confirmation as a signed-in user with a pending record
- **THEN** after the code request `document.activeElement` is `#settings-auth-code`; after `#auth-sign-out` `#auth-signout-warning` is visible and focused, `#auth-signout-confirm` is danger-styled, and no `.btn-primary` or `#sync-save-bar` is visible; cancel returns focus to `#auth-sign-out`

#### Scenario: Failed manual sync shows a focused banner in view

- **WHEN** the test scrolls the sync screen, clicks `#sync-now` against a failing `/api/sync` route and then dismisses the banner
- **THEN** `.error-banner-sync` lies within the 390×844 viewport and `document.activeElement` is the banner root with `#error-banner-retry` and `#error-banner-dismiss` visible; dismissing removes the banner and returns focus to `#sync-now`

#### Scenario: All E2E tests run green via `npm run test:e2e`

- **WHEN** `cd app && npm run test:e2e` is executed
- **THEN** all tests of the suite pass (0 failures), including `app/e2e/settings-sync-disclosure.spec.js`

### Requirement: Existing sync and settings specs are migrated without weakening

Existing Playwright specs touching sync controls (`app/e2e/{sync,settings-index,settings-controls,settings,settings-reload-drafts,navigation,account,signin-code,passkey-signin,startup-recovery,server-csv-export,restore}.spec.js`) SHALL migrate to the compact/guided screen. Fields behind „Erweitert“ SHALL open via `expandSyncAdvanced` (`app/e2e/helpers/settings.js`); the three sync draft scenarios MUST stay verbatim and assertions intact.

#### Scenario: Advanced field specs expand the disclosure through the helper

- **WHEN** a migrated spec sets storage mode or retention days
- **THEN** it calls `expandSyncAdvanced(page)` first, the disclosure is expanded and the existing value assertions remain unchanged

#### Scenario: Three sync draft scenarios remain verbatim

- **WHEN** the migrated sync specs run
- **THEN** the scenarios „the first connection test on a freshly opened settings view keeps the typed URL“, „tapping the connection test with a finger keeps the typed URL“ and „a finishing auto-sync keeps a settings draft typed while it was running“ pass with unchanged titles, URL value, node identity, focus and nothing persisted

#### Scenario: Settings-controls spec migrates its sync save-bar assertion

- **WHEN** `app/e2e/settings-controls.spec.js` reaches the sync screen after change 3
- **THEN** in the clean state it asserts `#save-sync` is hidden and `#sync-save-bar` is not sticky; after toggling `#settings-sync-enabled` (dirty) it asserts `#save-sync` is visible, `.btn-primary` and ≥44 px, and `#sync-save-bar` is sticky within the viewport; the spec's sync font, height and field-grouping assertions remain; the assertion was migrated, not deleted or weakened

#### Scenario: Responsive spec needs no sync assertion change

- **WHEN** `app/e2e/settings-responsive.spec.js` from change 1 runs with the compact sync start state
- **THEN** its sync header and overflow assertions pass unchanged (no sync-control or sticky-bar assumption), and no assertion is deleted or weakened

#### Scenario: All E2E tests run green via `npm run test:e2e`

- **WHEN** `cd app && npm run test:e2e` is executed
- **THEN** all tests of the suite pass (0 failures), including `settings-sync-disclosure.spec.js`, migrated specs and unchanged `settings-responsive.spec.js`
