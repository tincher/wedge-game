# Proposal

## Why

When a club is edited in a display unit other than its stored unit, the form shows rounded, converted distances. On saving, these display values have so far landed unchanged in the database; an unchanged PW with 100–135 yd thus becomes 91–123 yd. That silently falsifies the training ranges.

## What Changes

- Edited clubs keep their stored unit; changed distances are converted back from the display unit.
- Unchanged, rounded display values keep exactly their stored distances.
- New clubs are still stored in the active display unit.
- No UI overhaul and no new form fields.
- Playwright and vitest regression tests cover editing and creating.

## Capabilities

### New Capabilities

- `e2e-tests`: browser regression for the display and storage unit in `app/e2e/club-units.spec.js`.

### Modified Capabilities

- `club-configuration`: editing preserves the stored unit; new clubs continue to use the active display unit.

## Impact

- **App:** `app/src/ui/configView.js` normalises the distance values when saving the form.
- **Tests:** `app/src/ui/configView.test.js` and `app/e2e/club-units.spec.js`.
- **Out of scope:** settings redesign and further distance or statistics paths.
