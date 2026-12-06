## 1. Mode discovery without a secret

- [x] 1.1 Add `probeAuthMode(serverUrl)` in `app/src/auth/authService.js` that answers `'single' | 'multi' | null` (no usable answer stays `null`), keep `discoverAuthMode` as the fail-safe wrapper (`null` → `single`); verify `app/src/auth/authService.test.js` covers both and that no Authorization header is sent
- [x] 1.2 Add the sequence-guarded, online-only `discoverServerAuthMode({ serverUrl })` and `discoverStoredServerAuthMode()` to `app/src/ui/appSync.js`: persist `authMode` only when the probed URL is the stored one, otherwise keep a live override in `state.discoveredAuthMode`, patch the credential block in place, and never touch the test result or show a message on failure; verify `app/src/ui/appSync.test.js` covers typed URL, boot, no answer, offline and a superseded (stale) answer

## 2. Boot and sync-screen wiring

- [x] 2.1 Fire the boot discovery in `app/src/ui/app.js` after the stored settings and account are loaded (fire-and-forget, before the first route) so a `multi` server is known before or while the sync screen renders; verify `app/src/ui/app.test.js` asserts the persisted mode and that no connection test runs
- [x] 2.2 Trigger the discovery in `app/src/ui/configSyncView.js` from the typed server URL (debounced), never on render; keep the in-place credential update and the typed node/focus; verify `app/src/ui/configSyncAccountView.test.js` covers the debounce, the coalescing of fast typing and the empty-URL no-op
- [x] 2.3 Feed the live override into the credential block and persist it with the explicit save (`app/src/ui/appConfigScreen.js`) and before an account action that saves the URL (`app/src/ui/appAccount.js`), so an unsaved URL never rewrites the stored mode; the rendered credential block also falls back to the captured draft URL after a background render; verify the unit tests cover the discard case

## 3. Copy and i18n

- [x] 3.1 State in the sign-in hint (`config.sync.account.signInHint`) that no shared secret is needed, in both `app/src/i18n/locales/de.json` and `en.json`; verify the parity/structure tests of `app/src/i18n/index.test.js` stay green and no error catalog entry was added (no new English error text)

## 4. E2E and verification

- [x] 4.1 Extend `app/e2e/account.spec.js`: typed `multi` URL switches to sign-in without a secret or test, boot discovery flips the stored mode, `single` keeps the secret field, and an offline boot stays local and silent (mocked `**/api/auth/mode`, no real server); the shared `mockAuthMode` helper answers the new public probe in the specs that type a URL (`settings.spec.js`, `settings-reload-drafts.spec.js`, `navigation.spec.js`, `server-csv-export.spec.js`); verify `cd app && npm run test:e2e` green including `account.spec.js`
- [x] 4.2 Run `cd app && npm test` and `cd app && npm run test:e2e` green, and confirm the touched specs (`sync.spec.js`, `restore.spec.js`, `settings-index.spec.js`, `settings-reload-drafts.spec.js`) were not weakened
