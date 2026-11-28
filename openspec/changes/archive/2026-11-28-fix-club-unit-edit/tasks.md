# Tasks

- [x] 1. `app/e2e/club-units.spec.js` zuerst schreiben und auf dem unveränderten Code den Fehler beim unveränderten Bearbeiten nachweisen; den Meter-Anlegepfad und den direkten IndexedDB-Check ergänzen.
- [x] 2. Die Speichereinheit und Distanzwerte beim Bearbeiten in `app/src/ui/configView.js` korrekt normalisieren; die Erstellung in der aktiven Anzeige-Einheit beibehalten.
- [x] 3. Regressionstests in `app/src/ui/configView.test.js` für unveränderte und geänderte Distanzen ergänzen und ausführen.
- [x] 4. Die Delta-Specs `specs/club-configuration/spec.md` und `specs/e2e-tests/spec.md` ergänzen und `openspec validate fix-club-unit-edit --strict` erfolgreich ausführen.
- [x] 5. Gate: `export PATH="$HOME/.cache/varlock/bin:$PATH" XDG_CONFIG_HOME="$HOME/.cache/varlock/xdg" UV_NO_CONFIG=1; cd app && npm run build && npm run test:e2e && npm test` — Build exit 0; E2E 47 passed, 3 skipped, 0 failed; Vitest 227/227.
