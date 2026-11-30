# Shot Sync Specification

## ADDED Requirements

### Requirement: Subsequently supplied session end reaches the server

A session may already have been synchronised while it was still open. If it is closed locally later (regularly or automatically after 24 hours), the next sync SHALL supply its `endedAt` afterwards. The server MUST accept a repeated batch with the same session ID and update `ended_at` without changing other stored fields of the session or reporting an error. A later batch without `endedAt` MUST not delete an already stored end. The local marking remains confirmation-based (`synced` only after ACK).

#### Scenario: Open session is ended subsequently

- **WHEN** an open session has already been synchronised with `endedAt: null`, is closed automatically later and the next sync sends it again
- **THEN** the server updates `ended_at` to the subsequently supplied point in time, the session stays unique, and the client marks it as `synced` after the ACK

#### Scenario: An end is not deleted by null

- **WHEN** the server has already stored an `ended_at` for a session and a further batch sends the same session without `endedAt`
- **THEN** the stored `ended_at` remains unchanged

#### Scenario: Server test covers the upsert

- **WHEN** `varlock run -- uv run --project server pytest` is executed
- **THEN** `server/tests/test_db.py` checks the session upsert (`ended_at` set, other fields unchanged, `null` deletes no end) and all server tests are green
