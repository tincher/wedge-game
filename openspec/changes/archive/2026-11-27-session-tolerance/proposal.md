# Proposal

## Why

The miss threshold is today a fixed absolute distance (default 5 m), global for all sessions. For training, the tolerance should be selectable per session – as an absolute distance or as a percentage of the target distance (e.g. target 80, actual 74: within at 10 %, outside at 5 yd).

## What Changes

- **Two threshold modes**: `absolut` (distance ≤ threshold value, in the session unit) and `prozentual` (deviation ≤ target distance × value / 100)
- **Settings**: default mode + default value configurable; absolute as integers in the active display unit (default 5 m), percentage with decimal values (e.g. 7.5 %)
- **Session setup**: mode and value are pre-filled from the settings and can be overridden **only there** per session (absolute value converted into the session unit); unchangeable after start
- **Session data model**: every session stores its threshold mode, value and unit permanently with itself
- **Statistics**: the within check becomes mode-dependent and exact (without rounding); the display (hit %, Ø deviation) stays as before
- No subsequent adjustment of the threshold in the session summary (deliberate decision)

## Capabilities

### New Capabilities

- `e2e-tests`: Playwright E2E coverage of the change (see `specs/e2e-tests/spec.md`)

### Modified Capabilities

- `club-configuration`: the miss threshold changes from a fixed absolute distance to a configurable default from mode (absolute/percentage) + value
- `practice-session`: the session setup allows the one-time override of the threshold (mode + value) and stores it permanently with the session
- `session-stats`: the hit-quality metrics use the session's own threshold and a mode-dependent, exact within check

## Impact

- **`app/`:** `settingsRepo`/`configView` (mode + value), `setupView` (override UI), `sessionsRepo`/`sessionMachine` (session fields `toleranceMode`, `tolerance`, `toleranceUnit`), `logic/stats.js` (mode-dependent check), tests
- **Follow-up changes (dependencies):** the `server-sync` revision takes over the tolerance fields into the session payload; `app-csv-export` and `server-csv-export` export them as self-describing columns
- **Assumption:** there are no old sessions without tolerance fields (no fallback needed)
