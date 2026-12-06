# Proposal

## Why

On a `multi` server the shared secret is not a credential at all: the server rejects it, and the account session token is what authorizes sync. Today, however, the app only asks the server for its auth mode **after** a successful connection test, and the stored mode starts at `single`. A user who points the app at a `multi` server therefore first sees the shared-secret field, is nudged to obtain and paste a secret that is useless and must not be public, and only after a test – or a sync attempt – learns that an account is required. The sign-in gate is in the wrong place: it must come **on connect**, not after a secret step.

## What Changes

- **Mode discovery on connect, without a secret or a connection test.** The server's auth mode is public (`GET /api/auth/mode`), so the app discovers it as soon as a server URL is available:
  - at boot, when sync is enabled and a server URL is stored (online only), fire-and-forget;
  - in the sync screen, debounced while the user types a URL;
  - when the sync switch is turned on in the form (typed value, else the prefilled/stored URL; switching off never probes) – the user's "enable sync" gesture opens the correct auth field immediately;
  - on the explicit save of the sync settings with sync enabled – the first-enablement path: toggling sync on with the prefilled URL and pressing „Speichern“ probes immediately, so no restart is needed.
- **Neither credential until the mode is known.** The stored auth mode starts as unknown (`null`) instead of `single`, so a fresh or never-probed server shows neither the shared-secret field nor the account flow – only a localized status (checking / not reachable / offline) with one manual retry. A `single`/`multi` answer reveals the matching field; no polling loop is used, reopening/typing/toggling/saving are the probe triggers.
- **No credential is sent before the mode is known.** A sync that starts while a mode probe is still running (boot, typed URL, save) waits for its answer, so a just-connected `multi` server cannot be pushed with the shared secret and its misleading 401.
- **`multi` shows the account flow immediately.** As soon as the server answers `multi`, the credential block switches to sign-in (email + magic link / passkey); the shared-secret field is never rendered in `multi` mode. No save and no successful connection test are needed for the switch.
- **Discovery is scoped to the server it probed.** A mode found for a URL that is not saved yet is kept as a live, in-memory override for the sync screen; it is persisted together with the explicit save. The stored mode is only rewritten when the probed URL is the stored one (boot) or on save – a discarded draft can never leave a wrong mode behind for a different server.
- **No answer means no change.** An unreachable server, an older server without the endpoint (404) or an unexpected body leaves the stored mode untouched instead of silently downgrading a `multi` server to `single`; while the mode was still unknown the credential area stays neutral and names the unreachable server, without an error banner.
- **`single` is unchanged.** The shared-secret field, connection test, explicit save and sync behave exactly as before; the only addition is one public mode request per typed/connecting URL.
- **Offline-first stays intact.** No request is made when sync is off, when no URL is configured or when the device is offline; local play is never blocked by a mode probe. A failed probe is silent (no banner, no status line).

Out of scope: the server (`/api/auth/mode` already exists and is public), an app-wide login wall in front of local play, and persisting the session token anywhere but the account store.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `settings-screen`: The account/sign-in block of the sync screen appears as soon as the server's `multi` mode is discovered – at boot or while typing the URL – without a secret, a save or a successful connection test; the shared-secret field never appears in `multi` mode.
- `shot-sync`: The auth mode is discovered when a server URL becomes available, not only on the connection test; the shared secret is never the multi-mode credential.
- `e2e-tests`: Playwright coverage in `app/e2e/account.spec.js` for the immediate sign-in on connect (typed URL), the boot-time discovery and the unchanged `single` flow.

## Impact

- **`app/src/auth/authService.js`**: `probeAuthMode` (answer or `null`) next to the fail-safe `discoverAuthMode`.
- **`app/src/repos/settingsRepo.js`**: the default auth mode is `null` (unknown) instead of `single`.
- **`app/src/ui/appSync.js`**: `discoverServerAuthMode` / `discoverStoredServerAuthMode` (sequence-guarded, online-only, no persistence for unsaved URLs) plus the probe state (`pending` / `unavailable` / `offline`) for the neutral area.
- **`app/src/ui/configSyncAccountView.js`**: the neutral credential block (no field, localized status, one manual retry) and the three-state view model (`single` / `multi` / `unknown`).
- **`app/src/ui/app.js`**: boot discovery after the stored settings and account are loaded, fire-and-forget before the first route.
- **`app/src/ui/configSyncView.js`**: debounced discovery on the typed URL, one probe when the sync switch is turned on, and the retry action of the neutral area.
- **`app/src/ui/appConfigScreen.js` / `app/src/ui/appAccount.js`**: the live override feeds the credential block and is persisted with the explicit save (and before an account action that saves the URL).
- **`app/src/i18n/locales/{de,en}.json`**: the sign-in hint names that no shared secret is needed; the neutral area's checking / unknown / unreachable / offline status and its retry label.
- **Tests**: `app/src/ui/appSync.test.js`, `app/src/ui/configSyncAccountView.test.js`, `app/src/auth/authService.test.js`, `app/src/ui/app.test.js`, `app/e2e/account.spec.js`.
- **Not affected**: `server/`, `docker-compose*.yml`, the storage/sync payload, the offline behaviour of a device without a configured server.
