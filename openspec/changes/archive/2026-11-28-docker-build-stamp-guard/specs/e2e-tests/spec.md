# Delta: e2e-tests

## MODIFIED Requirements

### Requirement: Build-Smoke prüft den Stempel im gebauten Bundle

Da `docker-build-stamp-guard` nur Build-Konfiguration ändert (kein neues browser-sichtbares Verhalten), erfolgt die Abdeckung als CI-/Smoke-Schritt statt als neue Playwright-Spec.

Der dokumentierte Smoke-Check SHALL beweisen, dass `WEDGE_BUILD_STAMP` im gebauten Bundle ankommt: Build mit gesetztem Stempel, danach Grep nach dem Stempel in `app/dist/assets/*.js`; zusätzlich ein Build ohne Env-Wert, dessen Stempel dem kurzen Git-HEAD entspricht. Zusätzlich SHALL derselbe Smoke-Check die Build-Ablehnung ohne Stempel prüfen, indem `scripts/check-build-stamp.sh` (die vom Dockerfile aufgerufene Guard-Logik, kein Duplikat der Meldung) direkt mit POSIX `sh` ausgeführt wird: ohne Stempel Exit 1 mit der Meldung, mit Stempel Exit 0, mit leerem Stempel und `WEDGE_ALLOW_UNSTAMPED=1` Exit 0 mit Warnung. Wo Docker verfügbar ist, MUST ein `docker compose build` ohne `WEDGE_BUILD_STAMP` ebenfalls scheitern; in Umgebungen ohne Docker ersetzt der direkte Guard-Lauf diesen Nachweis.

Die bestehende Playwright-Spec `app/e2e/settings-build-stamp.spec.js` (nutzt `app/e2e/helpers/settings.js`, Viewport 390×844) deckt unverändert die Anzeige im Footer und die einmalige Konsolenzeile ab; die Voice-Mocks aus `app/e2e/helpers/voiceMocks.js` bleiben unberührt. Es wird keine neue Playwright-Spec benötigt, weil kein Browser-Verhalten hinzukommt.

#### Scenario: Build-Stempel landet im Bundle

- **WHEN** `WEDGE_BUILD_STAMP="deadbeef 2026-11-28T00:00:00Z" npm run build` ausgeführt und `app/dist/assets/*.js` nach `deadbeef` durchsucht wird
- **THEN** ist der Stempel im Bundle vorhanden

#### Scenario: Build ohne Env-Wert stempelt den Checkout

- **WHEN** `npm run build` ohne `WEDGE_BUILD_STAMP` ausgeführt wird
- **THEN** enthält das Bundle den kurzen HEAD des aktuellen Checkouts (`git rev-parse --short HEAD`)

#### Scenario: Guard lehnt einen Build ohne Stempel ab

- **WHEN** `sh scripts/check-build-stamp.sh` ohne `WEDGE_BUILD_STAMP` und ohne `WEDGE_ALLOW_UNSTAMPED=1` ausgeführt wird
- **THEN** endet der Lauf mit Exit 1, und die Meldung nennt `sh scripts/docker-build.sh`, `WEDGE_ALLOW_UNSTAMPED=1` sowie „Build: unknown“ und die nicht mehr unterscheidbaren veralteten precaches

#### Scenario: Guard akzeptiert einen gestempelten Build

- **WHEN** `WEDGE_BUILD_STAMP="e1c4be2 2026-11-28T00:00:00Z" sh scripts/check-build-stamp.sh` ausgeführt wird
- **THEN** endet der Lauf mit Exit 0 ohne Warnung

#### Scenario: Guard erlaubt den bewusst ungestempelten Build

- **WHEN** `WEDGE_BUILD_STAMP="" WEDGE_ALLOW_UNSTAMPED=1 sh scripts/check-build-stamp.sh` ausgeführt wird
- **THEN** endet der Lauf mit Exit 0 und einer Warnung, dass der Footer „Build: unknown“ zeigt

#### Scenario: Alle E2E-Tests laufen grün

- **WHEN** `cd app && npm run test:e2e` ausgeführt wird
- **THEN** bestehen alle Tests der Suite (0 failures, 79 passed/3 skipped), inklusive `settings-build-stamp.spec.js`, ohne dass eine Spec angepasst werden musste
