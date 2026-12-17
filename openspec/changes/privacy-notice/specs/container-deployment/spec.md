## ADDED Requirements

### Requirement: Bounded server container logs

The compose `server` service SHALL configure Docker's `json-file` log driver with a bounded size and file count (`max-size: "10m"`, `max-file: "3"`) in both `docker-compose.yml` (build stack) and `docker-compose.pull.yml` (published-image stack), so uvicorn stdout/stderr logs (including access logs) rotate and cannot grow without bound on the host. This configuration MUST NOT change the pinned container environment values or break the varlock override.

#### Scenario: Server logs rotate in both deployment modes

- **WHEN** `docker compose --profile tunnel config --format json` or `docker compose -f docker-compose.pull.yml --profile tunnel config --format json` is resolved
- **THEN** the `server` service has a `json-file` logging configuration with `max-size` `10m` and `max-file` `3`

#### Scenario: Pinned environment stays unchanged

- **WHEN** the compose file is changed
- **THEN** `WEDGE_HOST`, `WEDGE_DB_PATH` and `WEDGE_ENV` remain pinned literals on the `server` service and the existing compose tests pass
