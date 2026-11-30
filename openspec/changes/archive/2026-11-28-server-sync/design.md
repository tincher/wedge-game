# Design

## Context

Builds on `setup-project` (FastAPI skeleton) and `app-core-game` (IndexedDB with `syncStatus: "pending"`, `serverUrl` in the settings). Revision of the original home-network proposal: the app becomes public (Cloudflare, see `docker-deployment`), multi-user is the direction, user management comes later. `session-tolerance` provides tolerance fields per session. See proposal.md – Why.

## Goals / Non-Goals

**Goals:**
- Lossless sync in every path: ACK-first marking, no sync deletion, cleanup only after server contact
- Auto-sync (app open, session end) with sync enabled; default off
- Public operation with shared secret (fail closed); self-hosting with own URL
- Local history stays offline-first; retention is an explicit opt-in

**Non-Goals:**
- User management/per-user auth (later change; replaces the shared secret)
- Download/delta sync (server → app), multiple devices
- Encryption of the payload data (TLS terminates at Cloudflare; the secret protects access)

## Decisions

1. **Keep-and-mark instead of delete-after-ACK.** After ACK, records are marked as `synced`, never deleted by the sync. *Reason:* (a) `session-history` demands offline access to the history – delete-after-ACK violates that; (b) the app CSV export should stay complete; (c) small data volume. *Alternative:* delete-after-ACK (original proposal) – rejected.

2. **Retention as a setting: "local first" (default) vs. "minimal local".** Period default 30 days, configurable, from the session start date. Cleanup runs only after successful server contact (sync/connection test) and removes only synced sessions (+ their shots) beyond the period. Sync off → never cleanup; unsynced → never cleanup. *Reason:* user choice between a full offline history and a lean device; safety invariant "no data loss" in every path. *Alternative:* fixed 30 days not configurable – rejected (user decision).

3. **Auto-sync triggers: app open + session end, each only online + configured.** Snapshot of the pending IDs before sending; inflight guard; manual button remains. *Alternative:* manual only (original) – rejected (user decision); background intervals – not wanted.

4. **Shared secret as an auth stopgap.** `WEDGE_SYNC_SECRET` as an environment variable (`@sensitive` in `.env.schema`, see `varlock-env-config`); the app sends `Authorization: Bearer`; fail closed without a configured secret; 401 leaves all data local. Different secrets for dev/prod. *Alternatives:* no auth (original, home network) – rejected (public); immediate user management – postponed (user decision).

5. **Server URL always explicit, sync off by default.** The URL is prefilled with the public Cloudflare production URL (self-hosters enter their own URL, development uses `tincher.de`, https, Cloudflare TLS); an empty URL counts as "not configured". There is no same-origin fallback to `/api` in the app – the Docker/Cloudflare instance is addressed via its full public URL. Connection test via `GET /api/health`. *Alternative:* empty default with same-origin `/api` fallback – rejected (user decision: always an explicit URL, prefilled with the Cloudflare URL).

6. **One batch endpoint, client IDs as primary keys** (as in the original): `POST /api/sync` with `{ clubs, sessions, shots }`, `INSERT OR IGNORE` for sessions/shots, upsert for clubs; the whole batch = one transaction; 422 with an error list on validation errors; ACK lists of all stored IDs. Sessions additionally carry `tolerance_mode`, `tolerance`, `tolerance_unit` (from `session-tolerance`).

7. **SQLite access layer as a replaceable module** (`sqlite3` standard library, no ORM; `CREATE TABLE IF NOT EXISTS` at start). Schema:
   - `clubs(id TEXT PK, name TEXT, min_distance REAL, max_distance REAL, unit TEXT, updated_at TEXT)`
   - `sessions(id TEXT PK, club_id TEXT, club_name TEXT, mode TEXT, range_min REAL, range_max REAL, unit TEXT, tolerance_mode TEXT, tolerance REAL, tolerance_unit TEXT, started_at TEXT, ended_at TEXT, received_at TEXT)`
   - `shots(id TEXT PK, session_id TEXT, club_id TEXT, club_name TEXT, target_distance REAL, actual_distance REAL, unit TEXT, mode TEXT, created_at TEXT, received_at TEXT)`
   *Alternative:* SQLAlchemy – rejected (overhead); Postgres right away – postponed (see `docker-deployment`, storage remains replaceable).

8. **App: sync service as a pure module + thin UI.** Flow: snapshot pending (clubs → sessions → shots) → fetch with bearer + 15 s timeout → on 200: mark ACKs (`synced`), store `lastSync`, then cleanup if "minimal local" → on anything else: error message, change nothing. Settings: toggle, URL, secret, storage mode, period, connection test, status display.

## Risks / Trade-offs

- [Public endpoint, secret as stopgap] → fail closed, dev/prod separation, rate limiting later with user management; until public exposure, operated only locally/LAN
- [Race condition: new shot during upload] → snapshot of the pending IDs; new shots stay pending
- [Cleanup despite ACK theoretically risky (server data loss after ACK)] → cleanup only on successful contact; "local first" as default; server persistence via volume (`docker-deployment`)
- [Clocks client/server] → business timestamps from the client; `received_at` only technical; period measured from the client `startedAt`
- [401 loop with a wrong secret] → clear error message with a hint on URL/secret; no auto-retry loop (the next trigger tries again)

## Migration Plan

1. Server: storage layer + schema (incl. tolerance), sync endpoint with secret check
2. App: sync settings (sync default off, URL default prefilled with the Cloudflare URL), service with marking + cleanup, auto triggers
3. Tests: pytest (auth, ACK, idempotence), vitest (marking, cleanup invariants, triggers)
4. End to end against `tincher.de` (dev) or the local stack; afterwards public via Cloudflare
5. Rollback: switch sync off; local data stays complete (no migration needed, because keep-and-mark)

## Open Questions

- Concrete Cloudflare infrastructure (tunnel, domain, access) – postponed as in `docker-deployment`; the sync contract (URL + bearer) is independent of it
