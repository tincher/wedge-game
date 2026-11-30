# Spec Delta

## MODIFIED Requirements

### Requirement: Sync status lifecycle

New records receive the sync status `pending`. The transition to `synced` happens exclusively after a successful sync with server ACK (capability `shot-sync`). A local removal happens exclusively through the retention logic of the same capability (only synced sessions beyond the period, only in the mode "minimal local", only after successful server contact). This capability SHALL never delete data or change the sync status on its own.

#### Scenario: New shots are pending

- **WHEN** a shot is stored
- **THEN** it carries the sync status `pending` and counts as a pending record

#### Scenario: Marking instead of deletion after ACK

- **WHEN** the server confirms receipt of a shot
- **THEN** the shot is marked locally as `synced` and stays stored; a removal is possible only via the retention rules of `shot-sync`
