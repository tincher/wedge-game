## ADDED Requirements

### Requirement: CI-Smoke deckt die Verschlüsselungs-Grenze ab

Da `env-config-encryption-scope` nur Spec-/Schema-Kommentare und das daraus generierte Env-Modul ändert, SHALL die Abdeckung als CI-/Smoke-Schritt erfolgen; es wird keine neue browser-sichtbare Playwright-Spec benötigt und `app/e2e/env-config.spec.js` bleibt unverändert. Geprüft werden: Schema-Validierung und Regeneration des generierten Moduls, die Server-Testsuite unter `varlock run --`, das unveränderte Blockieren von Klartext-Secrets durch den Pre-Commit-Hook sowie die unveränderte App-Suite. Die bestehenden Playwright-Helfer (`app/e2e/helpers/voiceMocks.js`) und alle übrigen Specs bleiben unberührt.

#### Scenario: Alle E2E-Tests laufen grün
- **WHEN** `cd app && npm run test:e2e` ausgeführt wird
- **THEN** bestehen alle Tests der Suite (0 failures), inklusive `env-config.spec.js`, ohne dass eine Spec angepasst werden musste

#### Scenario: Schema und generiertes Modul sind konsistent
- **WHEN** `varlock load` aus dem Repo-Root nach der Kommentar-Anpassung ausgeführt wird
- **THEN** validiert die `.env.schema` fehlerfrei, und `server/src/server/env.py` wird deterministisch regeneriert (nur Doku-Strings ändern sich)

#### Scenario: Server-Suite bleibt grün
- **WHEN** `varlock run -- uv run --project server pytest -q` ausgeführt wird
- **THEN** laufen alle Tests grün, und das generierte Env-Modul lädt weiterhin ohne Fehler

#### Scenario: Hook blockiert Klartext weiterhin
- **WHEN** ein im Schema als sensitiv deklarierter Wert im Klartext in eine Datei gestaged und committet werden soll
- **THEN** blockiert der Pre-Commit-Hook den Commit mit Hinweis auf den Fund (Shell-/CI-Schritt, keine Playwright-Spec)

#### Scenario: Container-Override bleibt ohne Repo-Secret
- **WHEN** `git check-ignore .env.local` und ein Commit-Versuch mit einer plaintext `.env.local` im Arbeitsverzeichnis geprüft werden
- **THEN** ist die Datei ignoriert, wird nicht committet, und der Container-Modus benötigt keine Code-Änderung
