# Spec Delta

## ADDED Requirements

### Requirement: E2E-Suite bleibt grün mit varlock-konfiguriertem Server

Da `varlock-env-config` keine App-Code-Änderung vorsieht, SHALL die bestehende Playwright-Suite sicherstellen, dass die App mit einem Server läuft, der über `varlock run --` mit validierter, typisierter Konfiguration gestartet wurde. Der E2E-Aspekt ist ein Smoke-Test (`app/e2e/env-config.spec.js`, optional als CI-Schritt): Server via `varlock run -- uv run uvicorn …`, App-Build via `vite preview`; geprüft wird, dass Health-Check und ein Sync-/Export-Endpunkt über den so konfigurierten Server erreichbar sind und sensible Werte nicht in Logs landen.

#### Scenario: Alle E2E-Tests laufen grün
- **WHEN** der Server über `varlock run --` gestartet ist und `cd app && npm run test:e2e` ausgeführt wird
- **THEN** bestehen alle Tests der Suite (0 failures)

#### Scenario: Server startet nur mit valider Konfiguration
- **WHEN** `varlock run -- uv run uvicorn server.api:create_app --factory …` mit ungültigem Wert (z. B. nicht-numerisches `WEDGE_PORT`) ausgeführt wird
- **THEN** bricht der Start mit einer Fehlermeldung ab, die Variable und erwarteten Typ nennt; ohne `varlock run`-Präfix schlägt der Start ebenfalls fehl (keine stillen Defaults) – geprüft als Shell-/CI-Schritt, nicht als Playwright-Test

#### Scenario: Secret-Redaktion in Server-Logs
- **WHEN** der Server über `varlock run --` läuft und ein Prozess den Wert von `WEDGE_SYNC_SECRET` ausgibt
- **THEN** erscheint in der Log-Ausgabe der redigierte Wert, nicht das Secret (Shell-/CI-Schritt)

#### Scenario: App-Verhalten unverändert
- **WHEN** die App gegen den varlock-konfigurierten Server läuft (Health-Check grün)
- **THEN** funktionieren Session-Flow und Offline-Betrieb wie in der übrigen E2E-Suite spezifiziert
