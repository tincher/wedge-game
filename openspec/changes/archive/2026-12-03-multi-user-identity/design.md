# Design

## Context

The server is FastAPI + SQLite (stdlib `sqlite3`, no ORM, schema created with `CREATE TABLE IF NOT EXISTS` in `server/src/server/db.py`). Auth today is `require_sync_secret` (`server/src/server/api/auth.py`): a constant-time compare of `Authorization: Bearer <token>` against `WEDGE_SYNC_SECRET`, fail closed, shared by `/api/sync` and `/api/export`. Client-generated UUIDs are the primary keys, so shot writes are idempotent. The app is a vanilla-JS offline-first PWA; its single global settings record (IndexedDB) holds `serverUrl`, `syncEnabled` and `syncSecret`, and it uses hash routing (`#/einstellungen`, `#/session/<id>`, …). Configuration flows through `.env.schema` (varlock), which also generates `server/src/server/env.py`. Error and diagnostic messages are English-only (`server/src/server/messages.py`). The deployment is same-origin: Caddy proxies `/api/*`, so no CORS is configured. See `proposal.md` — Why for motivation.

## Goals / Non-Goals

**Goals:**

- One server binary serves both `single` and `multi` via configuration, with a single authorization code path (data is always user-scoped internally).
- `single` mode is byte-for-byte the current behaviour for existing private self-hosters.
- In `multi` mode, users can register (email + magic link), sign in with passkeys, and every data read/write is scoped to their account.
- No data loss when an existing `single` instance switches to `multi`.

**Non-Goals:**

- OAuth, passwords, or a self-hosted IdP — deliberately out of scope.
- Cross-origin deployments (CORS): the app and API are same-origin via the Caddy `/api/*` proxy; an arbitrary cross-origin `serverUrl` in `multi` mode is not supported (WebAuthn `WEDGE_AUTH_ORIGIN` must match the app origin anyway).
- An admin role, invite flow, or user-management UI — open self-registration only.
- Multiple accounts/profiles per device — one account at a time; signing out warns about unsynced pending data and then clears local data (re-pullable once `pull-restore-sync` lands).
- Pull/restore (download to a second device) — that is the separate `pull-restore-sync` change. This change only makes the existing push + export scoped.

## Decisions

### 1. Auth mode is a config switch, not a second code path

`WEDGE_AUTH_MODE` (`single` default, `multi`). A single dependency `require_user` resolves the current user for every data endpoint:

- `single`: the bearer token must match `WEDGE_SYNC_SECRET` (constant-time, as today); it resolves to the one implicit user (a real `users` row with a fixed constant id, created at startup). The `auth_sessions` table stays empty in `single` mode.
- `multi`: the bearer token is an opaque session token; its SHA-256 hash is looked up in `auth_sessions` (unexpired, not revoked) to resolve the user.

This keeps the authorization check in exactly one place, so the user-scoping guarantee holds in both modes. *Alternative considered*: keep `require_sync_secret` and bolt a separate token path on top — rejected because it leaves two auth paths that can drift and makes "single" data leaking into "multi" harder to prevent.

### 2. Opaque session tokens, not JWT

A 256-bit random token is returned at sign-in and sent as `Authorization: Bearer <token>`. The server stores only `SHA-256(token)` plus `user_id`, `created_at`, `expires_at` in `auth_sessions`. Revocation is a row delete (sign-out or account disable); no refresh tokens. *Alternative*: JWT — rejected because revocation requires a denylist and the app has no need for stateless claims; the existing bearer pattern is reused unchanged.

### 3. Email magic link as the single recovery path, with pinned parameters

Registration captures the email first (required). The server generates a single-use 256-bit random code, stores only its SHA-256 hash with a **15-minute lifetime**, emails a link (`<WEDGE_AUTH_MAGIC_LINK_URL>#verify=<code>`), and on verification creates the account (if new) and a session. Because email is required, magic link doubles as recovery for a lost passkey device, so no separate recovery codes are needed.

- The code MUST never be returned in a response body; it is delivered only by email.
- The verify endpoint is rate-limited per client IP via `WEDGE_AUTH_VERIFY_RATE_LIMIT` (default: 10 attempts per 15 minutes); beyond the limit the server answers HTTP 429 with an English error and issues no session.
- Anti-enumeration: the request endpoint responds identically for new, already-registered and registration-disabled emails — the link is sent only when delivery is allowed. Verify failures are likewise identical for unknown, used and expired codes.

SMTP is a **requirement** of `multi` mode, not an optional extra: without a working SMTP configuration there is no magic-link delivery and therefore no recovery. Delivery uses stdlib `smtplib` — no extra dependency. In `multi` mode the server fails at startup when SMTP, `WEDGE_AUTH_RP_ID`, `WEDGE_AUTH_ORIGIN` or `WEDGE_AUTH_MAGIC_LINK_URL` are missing.

### 4. Passkeys via WebAuthn (server-side `webauthn` library)

Registration and sign-in use the standard `navigator.credentials.create` / `.get` flows against `register`/`assert` endpoints; public keys and credential IDs live in a `credentials` table keyed to `user_id`. Add the dependency with `uv add --project server webauthn`. `WEDGE_AUTH_RP_ID` (domain) and `WEDGE_AUTH_ORIGIN` (scheme+host) configure the relying party so a self-hoster just sets their domain. Registration is optional at first sign-in (magic link alone also signs in), and can be (re-)registered later.

### 5. Scoping by `user_id` with an implicit user for existing rows

`clubs`, `sessions`, `shots` get a `user_id` column defaulting to the implicit user's id. At startup the server creates the implicit `users` row (fixed constant id, e.g. `implicit`), so migrating an existing database is just adding the column with that default — every pre-existing row is attributed to the implicit user automatically, no sentinel value needed.

All queries (`store_batch`, `export_shots`, `get_session`) filter by the resolved user. Shots are safe via `INSERT OR IGNORE` on the client UUID, but sessions and clubs are upserts, so their `ON CONFLICT(id)` clauses MUST be guarded with `WHERE <table>.user_id = excluded.user_id` — otherwise a user resubmitting a foreign record ID could update another user's row. New rows are inserted with the resolved user's `user_id`.

On a `single → multi` switch, the implicit user's rows are claimed exactly once: when the account whose email matches `WEDGE_AUTH_LEGACY_USER_EMAIL` is created or signs in, a single idempotent `UPDATE … SET user_id = <that account> WHERE user_id = <implicit>` runs in the same transaction. If the variable is unset, the rows stay with the implicit user, who cannot sign in under `multi` — so they remain inert and invisible to every account. Rollback to `single` keeps working because the rows belong to the implicit user until the claim happens.

### 6. App discovers the mode from the server

A public endpoint (`GET /api/auth/mode`) returns `{ "authMode": "single" | "multi" }`. After the user enters a server URL (connection test), the app reads this and renders either the shared-secret field (single, unchanged) or the sign-in flow (multi, no secret field). This avoids a separate "choose mode" control in the app and keeps the server as the single source of truth.

### 7. Magic-link deep link and sign-out on the app

The app uses hash routing, so the magic link's `#verify=<code>` fragment MUST be intercepted at boot, before the router runs: the app calls the verify endpoint once, stores the returned session token in IndexedDB (never in the settings draft mirror), and strips the fragment from the URL. An invalid, expired or already-used code shows the server's English error.

Sign-out revokes the token server-side and clears the local clubs/sessions/shots. If unsynced `pending` records exist, the app warns first that they are not on the server yet and will be lost, and clears only after confirmation (warn, then discard).

## Risks / Trade-offs

- **[Open registration on a public instance can be abused]** → `WEDGE_AUTH_ALLOW_REGISTRATION` (default true) lets an operator close sign-up once their users exist; each account only ever sees its own empty data, so exposure is bounded.
- **[SMTP is a required self-host dependency for `multi` mode]** → a `multi` instance cannot deliver magic links (and therefore cannot recover a lost passkey device) without SMTP; missing SMTP/RP configuration aborts startup in `multi` mode. SMTP credentials are `@sensitive` and redacted. `single` mode is unaffected.
- **[Legacy claim depends on a correctly-set email]** → if `WEDGE_AUTH_LEGACY_USER_EMAIL` is unset, the pre-existing rows stay with the implicit user and are never exposed to anyone; if it is mis-typed, the claim simply never fires (the UPDATE only runs for the exact configured email), so the rows stay inert rather than attaching to a wrong account. The claim is one-time and idempotent.
- **[WebAuthn requires a secure context]** → passkeys need HTTPS and a domain (`RP_ID`/`ORIGIN`); the existing HTTPS preview and Cloudflare tunnel already provide this. Single-user self-hosts behind plain HTTP are unaffected because they stay in `single` mode. Cross-origin app/API setups are out of scope (no CORS by design).
- **[Lost device without passkey still needs email]** → email is required, so magic link always recovers the account; no other fallback exists.
- **[Sign-out can lose unsynced pending data]** → mitigated by the warn-then-discard confirmation; once `pull-restore-sync` lands, server-side data is re-pullable, pending data is not.

## Migration Plan

1. Deploy with `WEDGE_AUTH_MODE=single` (default): behaviour unchanged; at startup the schema gains the `user_id` column (default: the implicit user's id) and the implicit `users` row is created, so all existing rows belong to the implicit user.
2. To go multi, set `WEDGE_AUTH_MODE=multi`, `WEDGE_AUTH_RP_ID`/`ORIGIN`, `WEDGE_AUTH_MAGIC_LINK_URL`, SMTP, `WEDGE_AUTH_VERIFY_RATE_LIMIT`, the registration toggle and `WEDGE_AUTH_LEGACY_USER_EMAIL` (the operator's email). Missing required values abort startup with a clear error.
3. The one-time claim attaches the implicit user's rows to the account with that email when it is created or signs in.
4. Rollback is `WEDGE_AUTH_MODE=single` (the rows remain with the implicit user until the claim; new multi-created accounts' data stays isolated and untouched).

## Open Questions

None — the scope boundaries (no OAuth/passwords, no CORS/cross-origin, no admin/invite, one account per device, no pull here) and the previously open parameters (implicit-user model instead of a sentinel, 15-minute hashed magic-link codes with a configurable rate limit, warn-then-discard sign-out, `#verify=` boot interception, exact endpoint routes left to the implementer per the design) are resolved in the proposal and the decisions above.
