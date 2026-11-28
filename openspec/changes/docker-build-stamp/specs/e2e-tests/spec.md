# E2E Tests Specification

## ADDED Requirements

### Requirement: Build-Smoke prüft den Stempel im gebauten Bundle

Da `docker-build-stamp` nur Build-Konfiguration ändert (kein neues browser-sichtbares Verhalten), erfolgt die Abdeckung als CI-/Smoke-Schritt statt als neue Playwright-Spec. Der dokumentierte Smoke-Check SHALL beweisen, dass `WEDGE_BUILD_STAMP` im gebauten Bundle ankommt: Build mit gesetztem Stempel, danach Grep nach dem Stempel in `app/dist/assets/*.js`; zusätzlich ein Build ohne Env-Wert, dessen Stempel dem kurzen Git-HEAD entspricht. Die bestehende Playwright-Spec `app/e2e/settings-build-stamp.spec.js` (nutzt `app/e2e/helpers/settings.js`, Viewport 390×844) deckt unverändert die Anzeige im Footer und die einmalige Konsolenzeile ab; die Voice-Mocks aus `app/e2e/helpers/voiceMocks.js` bleiben unberührt.

#### Scenario: Build-Stempel landet im Bundle

- **WHEN** `WEDGE_BUILD_STAMP="deadbeef 2026-11-28T00:00:00Z" npm run build` ausgeführt und `app/dist/assets/*.js` nach `deadbeef` durchsucht wird
- **THEN** ist der Stempel im Bundle vorhanden

#### Scenario: Build ohne Env-Wert stempelt den Checkout

- **WHEN** `npm run build` ohne `WEDGE_BUILD_STAMP` ausgeführt wird
- **THEN** enthält das Bundle den kurzen HEAD des aktuellen Checkouts (`git rev-parse --short HEAD`)

#### Scenario: Alle E2E-Tests laufen grün

- **WHEN** `cd app && npm run test:e2e` ausgeführt wird
- **THEN** bestehen alle Tests der Suite (0 failures), inklusive `settings-build-stamp.spec.js`, ohne dass eine Spec angepasst werden musste
