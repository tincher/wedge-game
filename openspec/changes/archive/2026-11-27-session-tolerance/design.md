# Design

## Context

Today: `settings.threshold` (default 5) + `thresholdUnit` (default 'm'), globally configurable in `configView`; `computeStats` compares rounded deviations with a rounded converted threshold. Sessions store range/mode/unit, but no threshold. See proposal.md – Why.

## Goals / Non-Goals

**Goals:**
- Tolerance per session: absolute or percentage, selectable once in the setup
- Exact, reproducible within check (basis for statistics and exports)
- Settings remain the default for new sessions

**Non-Goals:**
- Live adjustment of the threshold in the session summary (deliberately rejected)
- Change of the statistics display (hit %, Ø deviation remain)
- Fallback for old sessions (assumption: none exist)
- Sync/export itself (follow-up changes `server-sync`, `app-csv-export`, `server-csv-export`)

## Decisions

1. **Two modes with an exact definition.** `absolut`: |actual − target| ≤ threshold value (distance in the session unit). `prozentual`: |actual − target| ≤ target × value / 100. Percentage is unit-independent (relative to the target). *Alternative:* asymmetric bands (−x/+y) – not wanted; the tolerance remains symmetric around the target.

2. **Percentage with decimal values, absolute as integers.** Inputs are distances (whole numbers); percentage values may be decimal (e.g. 7.5 %). Non-integer absolute values are rejected with an error message (consistent with the range validation).

3. **Absolute tolerance in the session unit.** The settings default (value + unit) is converted exactly into the session unit at setup and stored (1 yd = 0.9144 m). *Alternative:* separate unit choice per session – rejected (unnecessary complexity; the session already has a unit).

4. **Override only in the setup.** The threshold is pre-filled at start and can be changed there; afterwards it is unchangeable and part of the session. *Alternatives:* adjustment in the summary with live recalculation – rejected (user decision: override only at start); both – also rejected.

5. **Session fields:** `toleranceMode` ('absolute' | 'percent'), `tolerance` (number), `toleranceUnit` (for absolute the session unit; for percentage the session unit is also stored so that exports can always fill the column). Settings fields: `thresholdMode`, `threshold` (existing), `thresholdUnit` (existing).

6. **Exact check, rounded display.** The within check calculates without rounding (including the unit conversion of the threshold); the displayed Ø deviation remains rounded as before. *Reason:* statistics and CSV exports must decide the same hits; the export is true to the raw value. Today's rounding in the check (`Math.round` in `computeStats`) is dropped for the comparison.

7. **No old sessions.** There are no sessions without tolerance fields; no fallback is implemented (user decision).

## Risks / Trade-offs

- [Exact check changes hit results compared to today] → deliberate: rounding artifacts (e.g. 5 m → 5.47 yd → rounded 5) disappear; tests cover the edge cases
- [Percentage tolerance very tight with a small target distance] → accepted; the user chooses mode and value per session
- [Follow-up changes must take over the fields] → dependencies named in the proposal; sync payload and export schema are defined there

## Migration Plan

1. Settings fields + UI (mode/value), defaults compatible (absolute, 5 m)
2. Session fields + setup override; new sessions store the threshold
3. `computeStats` mode-dependent + exact; tests green
4. Rollback: fields remain readable in a backward-compatible way; old statistics logic restorable
