# Proposal

## Why

The server today has no concept of a user: a single shared bearer secret (`WEDGE_SYNC_SECRET`) authorizes every sync and export, and all data lands in one undifferentiated pool. Anyone who knows the secret can read or write everyone's data. To run a shared instance (a family or club on one server) the app needs real per-user accounts whose data is strictly isolated, while private self-hosters must be able to keep the current simple single-user behaviour unchanged.

## What Changes

- **Pluggable authentication providers**: passkeys (WebAuthn) as the primary method and email magic links as the second method and recovery path. No OAuth, no passwords (out of scope).
- **User accounts**: open self-registration with a required email address, no admin role or invite flow. A `users` table plus a `sessions` table (opaque bearer tokens, hashed, with TTL) replace the shared secret in multi-user mode.
- **User-scoped data**: `clubs`, `sessions` and `shots` gain a `user_id`; `/api/sync` and `/api/export` are attributed and filtered to the authenticated user, so one account can never see or overwrite another's data.
- **Configurable auth mode**: a new `WEDGE_AUTH_MODE` (`single` | `multi`). `single` (the default) keeps the existing `WEDGE_SYNC_SECRET` bearer and one implicit user; `multi` enables the account system. The API is always user-scoped internally — `single` is just "exactly one implicit user".
- **App sign-in**: the app discovers the server's auth mode and renders either the shared-secret field (single) or an email + passkey sign-in flow with a signed-in account state and sign-out (multi).
- **Migration**: existing rows without a user are assigned to a designated legacy user (configured via `WEDGE_AUTH_LEGACY_USER_EMAIL`) on a `single → multi` switch, so no data is lost.

## Capabilities

### New Capabilities

- `user-auth`: User identity, account registration (email + magic link), passkey registration/sign-in, session tokens and user-scoped authorization for the data endpoints, plus the `single | multi` mode switch and legacy-data migration.

### Modified Capabilities

- `shot-sync`: The sync configuration and upload are attributed to the signed-in user in `multi` mode (the shared secret is replaced by the account session token); behaviour in `single` mode is unchanged.
- `server-export`: The server export becomes user-scoped — it returns only the authenticated user's data in `multi` mode instead of the whole pool.
- `env-config`: New configuration surface (auth mode, passkey relying-party id/origin, SMTP for magic links, token TTL, registration toggle).
- `settings-screen`: New sign-in / account UI and sign-out in the sync area, shown only when the server runs in `multi` mode.
- `server-localization`: New English-only error messages for the auth endpoints (fail closed, identical for every request).
- `e2e-tests`: Playwright coverage of the app-side sign-in / account flow and the mode-adaptive sync configuration.

## Impact

- **`server/`**: new `users`, `sessions` and `credentials` tables plus a `user_id` column on `clubs`/`sessions`/`shots` (`db.py`); a `require_user` dependency replacing `require_sync_secret` for `/api/sync` and `/api/export`; new auth endpoints (magic-link request/verify, WebAuthn register/assert, session/logout); SMTP delivery; new `webauthn`-style dependency.
- **`app/`**: sign-in screen and account state (token in IndexedDB), mode discovery, `authHeaders` sending the session token in `multi` mode, sign-out that clears local data.
- **`.env.schema`**: new `WEDGE_AUTH_MODE`, `WEDGE_AUTH_RP_ID`, `WEDGE_AUTH_ORIGIN`, `WEDGE_SMTP_*`, `WEDGE_AUTH_TOKEN_TTL`, `WEDGE_AUTH_ALLOW_REGISTRATION`, `WEDGE_AUTH_LEGACY_USER_EMAIL` (all documented, sensitive values marked `@sensitive`).
- **Builds on** `server-sync`/`server-export` (endpoints), `env-config` (schema), `settings-screen` (sync UI). `pull-restore-sync` builds on this change for restore-on-new-device.
