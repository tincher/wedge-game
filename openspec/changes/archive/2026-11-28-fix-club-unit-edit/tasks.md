# Tasks

- [x] 1. Write `app/e2e/club-units.spec.js` first and prove the bug with unchanged editing on the unchanged code; add the metres creation path and the direct IndexedDB check.
- [x] 2. Correctly normalise the storage unit and distance values when editing in `app/src/ui/configView.js`; keep creation in the active display unit.
- [x] 3. Add and run regression tests in `app/src/ui/configView.test.js` for unchanged and changed distances.
- [x] 4. Add the delta specs `specs/club-configuration/spec.md` and `specs/e2e-tests/spec.md` and run `openspec validate fix-club-unit-edit --strict` successfully.
- [x] 5. Gate: `export PATH="$HOME/.cache/varlock/bin:$PATH" XDG_CONFIG_HOME="$HOME/.cache/varlock/xdg" UV_NO_CONFIG=1; cd app && npm run build && npm run test:e2e && npm test` — build exit 0; E2E 47 passed, 3 skipped, 0 failed; vitest 227/227.
