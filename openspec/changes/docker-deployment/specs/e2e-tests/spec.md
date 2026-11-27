# Spec Delta

## ADDED Requirements

### Requirement: E2E-Suite prüft den Produktions-Build hinter dem Caddy-Proxy

Die Playwright-E2E-Suite (`app/e2e/deployment.spec.js`) SHALL gegen den produktionsnahen Stack laufen: `docker compose up -d` (Caddy auf einem Test-Port, z. B. 8080, proxyt `/api/*` an den FastAPI-Container), Playwright-`baseURL` per Env-Override auf diesen Port. Damit ist sichergestellt, dass der Production-Build (Service Worker, precache inkl. Vosk-Modell, same-origin `/api`) im Container-Setup funktioniert – nicht nur unter `vite preview`.

#### Scenario: Alle E2E-Tests laufen grün
- **WHEN** der Stack läuft und `E2E_BASE_URL=http://localhost:8080 npx playwright test e2e/deployment.spec.js` ausgeführt wird
- **THEN** bestehen alle Tests (0 failures)

#### Scenario: App-Shell und Service Worker aus dem Container
- **WHEN** die App unter dem Caddy-Port geladen wird und der Service Worker aktiviert ist
- **THEN** sind App-Shell, `sw.js` und die Vosk-Modell-Zips über den Caddy erreichbar (kein 404, korrekter MIME-Typ); nach `context.setOffline(true)` + Reload funktioniert die App (Offline-First auch im Deployment)

#### Scenario: Same-origin API-Routing über Caddy
- **WHEN** `GET /api/health` über den Caddy-Port aufgerufen wird
- **THEN** antwortet der FastAPI-Container mit `{"status": "ok"}` (Proxy-Regel `/api/*` greift, kein CORS nötig)

#### Scenario: Persistenz über Container-Neustart
- **WHEN** Daten über die API gespeichert, `docker compose up -d --force-recreate` ausgeführt und erneut abgefragt werden
- **THEN** ist der Datenbestand unverändert (SQLite-Volume)

Hinweis: Dieser Spec läuft nur, wenn der Stack lokal gestartet ist (Guard per `process.env.E2E_BASE_URL` bzw. `test.skip`), damit `npm run test:e2e` ohne Docker unverändert grün bleibt.
