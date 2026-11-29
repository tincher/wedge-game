## ADDED Requirements

### Requirement: Deployment-Smoke belegt Loopback-Bindung und Tunnel-Service

Da dieser Change nur Deployment-Konfiguration ändert und kein neues browser-sichtbares Verhalten einführt, erfolgt die E2E-Abdeckung als Smoke-Schritt in der bestehenden Playwright-Spec `app/e2e/deployment.spec.js` – es wird keine neue Spec angelegt. Die Spec SHALL das aufgelöste Compose-Modell prüfen, statt eine laufende Tunnel-Verbindung zu Cloudflare vorauszusetzen: Sie liest `docker compose --profile tunnel config --format json` und belegt daran die Loopback-Bindung des Static-Containers sowie die Konfiguration des Tunnel-Containers. Die bestehenden Szenarien (App-Shell, Service Worker, Vosk-Modell, same-origin `/api/health`, Persistenz über Container-Neuerstellung) MUST unverändert bestehen bleiben. Wie bisher gilt der `E2E_BASE_URL`-Guard: Ohne gesetzte Variable bleibt `npm run test:e2e` unverändert grün.

#### Scenario: Alle E2E-Tests laufen grün

- **WHEN** `cd app && npm run test:e2e` ausgeführt wird
- **THEN** bestehen alle Tests der Suite (0 failures), und `app/e2e/deployment.spec.js` wird wie bisher ohne `E2E_BASE_URL` übersprungen

#### Scenario: Static-Container bindet nur an Loopback

- **WHEN** der Stack läuft und `app/e2e/deployment.spec.js` das aufgelöste Compose-Modell liest
- **THEN** ist die einzige Host-Bindung des `web`-Service eine `127.0.0.1:<WEDGE_HTTP_PORT>`-Zuordnung auf Container-Port `80`, und es existiert keine `0.0.0.0`-Bindung

#### Scenario: Tunnel-Service ist im Profil und ohne Ports konfiguriert

- **WHEN** die Spec `docker compose --profile tunnel config --format json` ausführt
- **THEN** enthält das Modell einen Service `cloudflared` mit dem Profil `tunnel`, einem gepinnten Image-Tag (nicht `latest`), ohne `ports`-Eintrag und mit `restart: unless-stopped`

#### Scenario: Tunnel-Ingress zielt auf den internen Service

- **WHEN** die Spec die Compose-Konfiguration des Tunnel-Service prüft
- **THEN** nennt das Label `wedge.tunnel.ingress` den internen Servicenamen des Static-Containers (`http://web:80`) und keinen Host-Port wie `localhost:8080`

#### Scenario: Laufender Tunnel-Container ohne veröffentlichte Ports

- **WHEN** der Stack mit gesetztem `WEDGE_TUNNEL_TOKEN` über das Profil `tunnel` gestartet ist und die Spec `docker compose --profile tunnel ps --format json` liest
- **THEN** ist der Tunnel-Container `running` und meldet keine veröffentlichten Ports; ohne gesetzten Token überspringt die Spec dieses Szenario statt zu scheitern

#### Scenario: Bestehende Deployment-Szenarien bleiben bestehen

- **WHEN** `E2E_BASE_URL=http://localhost:8080 npx playwright test e2e/deployment.spec.js` gegen den gestarteten Stack ausgeführt wird
- **THEN** bestehen die bisherigen Szenarien zu App-Shell, Service Worker, Vosk-Modell, same-origin `/api/health` und Persistenz unverändert
