# Proposal

## Why

The settings critique (Priority Issue 2) found the Sync screen overwhelming in its default state and untrustworthy at the moments that matter: with sync off it shows 8–12 controls including credential and policy fields, three competing green primary actions in the account/code path, a permanently sticky green „Speichern“ bar that covers content even when nothing changed, a sync failure banner that lands off-screen, and lost focus after „Code senden“ and „Abmelden“. Sync is the only place where users entrust training data and an account to the app, so explicit saving and guided setup need a calm, predictable hierarchy.

This is change 3 of 4: it builds on the responsive settings reflow (change 1) and the settings system controls (`settings-system-controls`: accessible switch, `color-scheme: dark`, shared button/input tokens; change 2, implemented first) and leaves copy/jargon polish (change 4) untouched.

## What Changes

- **Progressive disclosure for sync off (default):** a compact card with the sync toggle, a short status/hint, the server URL and one closed „Erweitert“ disclosure containing storage mode and retention period. No credential block, account flow, connection test, manual sync, iOS warning or sticky save bar in the start state.
- **Guided flow for sync on:** ordered steps server-URL/mode status → credential (account in `multi`, shared secret in `single`) → test/manual sync, with later steps hidden until usable. The mode retry („Server prüfen“) is integrated into the mode status instead of sitting as a separate button next to „Verbindung testen“. Action buttons stack full-width, stay ≥44 px and keep single-line labels.
- **One primary action at a time:** while the form is dirty, the sticky „Speichern“ is the sole primary-styled action and step actions are secondary; while clean, the next step action is the sole primary where present. In the multi code-entry state code verification is primary and passkey sign-in is demoted to secondary.
- **Dirty-only sticky save bar:** „Speichern“ stays fully visible without scrolling while unsaved changes exist; in the clean state no sticky bar or visible green Save button covers content. Explicit saving, „Gespeichert“ confirmation and focus on the live line remain unchanged.
- **Focus and failure feedback:** after a successful code request focus moves into the code field; opening the sign-out confirmation focuses the warning, isolates the destructive confirmation and hides competing green primaries; after a failed manual sync the calm sync error banner („Erneut synchronisieren“/„Schließen“) is scrolled into the viewport and focused, and dismissing returns focus to the trigger. Error texts stay English from `errors.json`; visible labels come from the `de`/`en` catalogs.
- **Discovery stays unchanged while the credential surface is disclosed:** the existing auth-mode discovery triggers remain unchanged (debounced probe on a typed URL, on switching sync on, on explicit save with sync enabled, and at boot with sync enabled and a stored URL). While sync is off the credential block stays hidden; a typed URL still probes once without secret/save/test and keeps its answer as a live override, which is revealed as the matching flow once sync is switched on (immediately after toggling, or on next enablement after the URL was saved while sync stayed off). No changes to sync/auth/export semantics, data model, server endpoints, account storage, draft persistence or the secret exclusion from `sessionStorage`; no new feature such as auto-sync or mandatory passkeys. Existing main-spec requirements for multi account flow remain in substance, only UI hierarchy/disclosure changes.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `settings-screen`: modify the explicit sync save requirement and the account sign-in/sign-out requirement; add requirements for progressive disclosure, the guided flow with one primary action, visible/focused manual-sync failure feedback, and focus/sign-out warning priority.
- `e2e-tests`: add the Playwright spec `app/e2e/settings-sync-disclosure.spec.js` and the requirement to migrate existing sync/settings specs to the disclosure without weakening assertions.

## Impact

- App code: `app/src/ui/configSyncView.js`, `configSyncAccountView.js`, `configView.js` (exports only if needed), `appConfigScreen.js`, `appConfigScreen`/`app.js` wiring, `appSync.js`, `appErrorBanner.js`, `appInPlaceUpdates.js`, `app/src/style.css`, `app/src/i18n/locales/{de,en}.json` (minimal new labels), and a narrow sync-specific note in `DESIGN.md` referencing the change-2 tokens (only if required).
- Tests: `app/src/ui/configView.test.js`, `configSyncAccountView.test.js`, `appSync.test.js`, `app.test.js`; new `app/e2e/settings-sync-disclosure.spec.js`; migration of existing Playwright specs touching sync controls (including `app/e2e/settings-controls.spec.js` from change 2, whose clean-state save-bar/primary assertion moves to the clean/dirty states) and `app/e2e/helpers/settings.js`; `app/e2e/settings-responsive.spec.js` remains unaffected (only sync header/overflow checks) and stays green.
- No server, data model, IndexedDB schema, sync payload or export changes.
