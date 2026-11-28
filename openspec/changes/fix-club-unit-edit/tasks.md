# Tasks

- [x] 1. `app/e2e/club-units.spec.js` zuerst schreiben und auf dem unveränderten Code den Fehler beim unveränderten Bearbeiten nachweisen; den Meter-Anlegepfad und den direkten IndexedDB-Check ergänzen.
- [x] 2. Die Speichereinheit und Distanzwerte beim Bearbeiten in `app/src/ui/configView.js` korrekt normalisieren; die Erstellung in der aktiven Anzeige-Einheit beibehalten.
- [x] 3. Regressionstests in `app/src/ui/configView.test.js` für unveränderte und geänderte Distanzen ergänzen und ausführen.
- [x] 4. Die Delta-Specs `specs/club-configuration/spec.md` und `specs/e2e-tests/spec.md` ergänzen und `openspec validate fix-club-unit-edit --strict` erfolgreich ausführen.
- [ ] 5. Abschließend `app/e2e/club-units.spec.js` und alle bestehenden E2E-Specs mit `cd app && npm run build && npm run test:e2e` grün verifizieren; danach die Unit-Specs mit `cd app && npm test` ausführen.
