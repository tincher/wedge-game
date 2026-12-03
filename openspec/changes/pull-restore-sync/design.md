# Design

## Context

`multi-user-identity` (a prerequisite) introduces accounts, opaque session tokens and a `require_user` dependency that scopes `/api/sync` and `/api/export` to the authenticated user. Data records are client-generated UUIDs: shots are `INSERT OR IGNORE` (immutable), sessions upsert with `ended_at` coalesced (append-only), clubs upsert last-write-wins. The app's `syncService.js` is push-only and marks ACKed IDs `synced`. See `proposal.md` — Why for motivation.

## Goals / Non-Goals

**Goals:**

- A signed-in user can restore their full history on a new or cleared device.
- Push and pull compose without duplicates or loss, reusing the existing idempotent UUID writes.
- One shared read path for both `single` and `multi` modes.

**Non-Goals:**

- Incremental sync (deltas, timestamps, tombstoning) — deliberately a full snapshot, which is ample for golf practice data volumes.
- Pulling device settings (language, unit, voice models) — those stay device-local; only clubs/sessions/shots are restored.
- Offline conflict resolution beyond "merge by UUID" (shots immutable, sessions append-only, clubs last-write-wins).

## Decisions

### 1. Full snapshot over incremental sync

`GET /api/data` returns all of the user's clubs, sessions and shots in one response. The client upserts each record by its UUID (same rules the push path already uses). *Alternative*: incremental sync — rejected as much more complex for no benefit at this data scale, and it would need tombstone/updated-at machinery the current schema does not track.

### 2. Pull is a separate read, push is unchanged

The upload path (`POST /api/sync`) stays as-is. The client pulls first (on sign-in or manual refresh), then pushes any local pending records. Ordering matters: pulling first avoids re-pushing records that already exist on the server, and marking pulled records `synced` keeps the "minimal local" retention from deleting freshly restored data. *Alternative*: a bidirectional sync endpoint — rejected because it would entangle the two directions and complicate the existing ACK contract.

### 3. Reuse `require_user` for scoping

`GET /api/data` uses the same `require_user` dependency as sync/export, so it is scoped identically in both modes with no new auth code. The snapshot contains only the resolved user's rows.

### 4. Pulled records are marked synced

Records that arrive from the server are written with `syncStatus: 'synced'` (not `pending`), since the server is authoritative for them. Only locally-created pending records push. This keeps the confirmation-based marking invariant intact.

### 5. The pull is an opt-in step of one sync run

`syncNow({ pull: true })` reads the snapshot and then uploads; the automatic triggers (app open, session end) call it without `pull`. So a plain app start never contacts the server for a restore, and the manual "Jetzt synchronisieren" is the refresh. Sign-in triggers the pull explicitly (in `single` mode also a successful connection test); the pull runs before the first push, and a failed pull aborts the run because the push would fail on the same credential. The sync switch does not gate the restore on an explicit sign-in: without it, a signed-in user would see an empty device until they enable the switch.

### 6. A pull never overwrites pending local records

The snapshot is merged by record ID, but a local record that is still `pending` is left exactly as it is (and is pushed right after). Without this rule the pull would overwrite a local edit with the older server copy and then mark it `synced` — the edit would be lost even though it was never uploaded. Inserted records and refreshed `synced` records are the server's data. A server without the endpoint (404/405) counts as "nothing to restore" instead of an error, so the unchanged push keeps working against older deployments.

## Risks / Trade-offs

- **[Large snapshot for many users]** → full snapshots are small for golf data; if this ever grows, incremental sync is a later follow-up, not a change to this contract.
- **[Local edits vs server snapshot]** → clubs are last-write-wins by UUID, sessions append-only, shots immutable, so a pull cannot destroy local data worse than a push already could; a club edited locally and also changed server-side resolves to whichever write arrives last (documented, acceptable).
- **[Pulling before pushing on a partially-synced device]** → a device that had unsynced local data and signs in will pull the server snapshot and then push its pending records; because writes are idempotent by UUID, this is safe.

## Migration Plan

No schema or config change. The new endpoint is additive; existing deployments simply gain the read path. `single` mode users get restore by re-entering their server URL + shared secret.

## Open Questions

None — the full-snapshot scope and the "pull first, then push" ordering are resolved above.
