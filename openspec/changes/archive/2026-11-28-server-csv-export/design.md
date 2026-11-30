# Design

## Context

Builds on the `server-sync` revision: SQLite with `clubs`/`sessions`/`shots` (incl. the session's tolerance fields), shared secret auth (`WEDGE_SYNC_SECRET`, bearer, fail closed), storage layer. The app export (`app-csv-export`) defines the uniform schema. See proposal.md – Why.

## Goals / Non-Goals

**Goals:**
- Complete, secret-protected export of the server data set (all + single via API)
- Identical schema and identical hit decisions as the app export
- App button for the all-sessions export with configured sync

**Non-Goals:**
- App UI for the server single export (API-only; sessions beyond the retention period are not browsable in the app)
- Threshold query parameters (the session threshold is stored and synced along – no need)
- Multi-user scoping (comes with user management; today: one data set, one secret)

## Decisions

1. **Uniform schema, computed server-side.** The same columns as `app-csv-export` (design.md there, decision 4); `within_threshold` is computed from the stored session tolerance (exact check, absolute/percentage). *History:* originally a raw export without derived columns was planned (option C), because the server did not know the threshold; with the session-own, synced-along tolerance fields this decision was withdrawn – the server now exports everything incl. session settings. `synced` is always `yes` server-side.

2. **Endpoint shape:** `GET /api/export` (all) and `GET /api/export?session=<id>` (single, 404 for unknown ID). CSV as `text/csv; charset=utf-8` with `Content-Disposition` file name. In-memory generation (data volume small); streaming can be added later without changing the contract.

3. **Auth reused:** the same bearer check as `POST /api/sync` (shared secret, fail closed when `WEDGE_SYNC_SECRET` is missing). No separate export configuration.

4. **App download via fetch + blob.** A plain link/download cannot send an Authorization header; the app fetches with the bearer header, creates a blob and downloads it (like the app export). Errors (network, 401, 404) → understandable message. Button visible only with configured sync.

5. **Sorting:** sessions newest first, shots by `createdAt`/`shot_nr` – consistent with the app export and `session-history`.

## Risks / Trade-offs

- [Public endpoint reveals the data set if the secret leaks] → the secret is a stopgap until user management; different secrets for dev/prod; fail closed
- [Schema drift app/server] → both changes reference the same column definition; structure-equality test as verification
- [Large data set at some point] → in-memory uncritical today; streaming can be added without a contract change
- [404 vs. empty file on single export] → 404 for an unknown ID, header-only for a known session without shots (consistent with the app export)

## Migration Plan

1. Server: export module + endpoints + auth tests (pytest)
2. App: service + button + error handling (vitest)
3. End to end: sync → export → structure comparison with the app export
4. Rollback: remove endpoints/button; no data change
