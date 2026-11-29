## 1. Konfiguration

- [x] 1.1 `WEDGE_TUNNEL_TOKEN` in `.env.schema` deklarieren: `@sensitive`, leerer Default, Beschreibung (Token des remotely-managed Cloudflare-Tunnels; fehlt er, startet der Tunnel-Container nicht). Verify: `varlock load` parst das Schema ohne Fehler, und die Datei enthält keinen Wert
- [x] 1.2 `docker-compose.yml`: Service `cloudflared` mit Profil `tunnel`, gepinntem `cloudflare/cloudflared`-Tag (gewählt: `2026.11.2`, aktueller stabiler Tag am 2026-11-29), `TUNNEL_TOKEN` aus der Umgebung, `command: tunnel --no-autoupdate run`, `depends_on: web`, `restart: unless-stopped` und ohne `ports`. Verify: `docker compose --profile tunnel config` rendert den Service; `docker compose config` ohne Profil listet ihn nicht als aktiven Start
- [x] 1.3 `web`-Portbindung in `docker-compose.yml` auf `127.0.0.1:${WEDGE_HTTP_PORT:-8080}:80` ändern. Verify: `docker compose config` zeigt nur die Loopback-Bindung; `curl http://localhost:8080/api/health` antwortet weiterhin, ein Zugriff über die LAN-Adresse des Hosts nicht

## 2. E2E-Smoke

- [x] 2.1 `app/e2e/deployment.spec.js` um die Smoke-Szenarien erweitern: `docker compose --profile tunnel config --format json` lesen und Loopback-Bindung, Profil, gepinnten Tag, fehlende `ports` sowie den Ingress auf `http://web:80` prüfen; das Laufzeit-Szenario (Container `running`, keine veröffentlichten Ports) nur mit gesetztem Token ausführen, sonst `test.skip`. Verify: `E2E_BASE_URL=http://localhost:8080 npx playwright test e2e/deployment.spec.js` grün gegen den gestarteten Stack
- [x] 2.2 Sicherstellen, dass die Spec ohne `E2E_BASE_URL` weiterhin vollständig übersprungen wird. Verify: `cd app && npm run test:e2e` grün (0 failures), Deployment-Spec als skipped

## 3. Dokumentation

- [x] 3.1 README (Abschnitt Deployment) und AGENTS.md aktualisieren: dreiteiliger Stack, `docker compose --profile tunnel up -d` als Produktionsbefehl, `WEDGE_TUNNEL_TOKEN` in der gitignorierten `.env`, Loopback-Bindung des Web-Ports und der Hinweis, dass ein host-weiter `cloudflared`-Dienst deaktiviert werden muss. Verify: Kommandos sind copy-pastefähig und nennen die Profil-Variante
- [x] 3.2 In README den Soll-Zustand der Dashboard-Ingress-Regel dokumentieren (Public Hostname → `http://web:80`) sowie die Prüfung über `docker compose ps` und den Connector-Status im Zero-Trust-Dashboard. Verify: ein Leser kann den Tunnel ohne Rückfragen aufsetzen

## 4. Abnahme

- [ ] 4.1 End-to-End auf der Ziel-VM: `WEDGE_TUNNEL_TOKEN` in `.env` setzen, `sh scripts/docker-build.sh && docker compose --profile tunnel up -d`, danach öffentlichen Hostnamen laden. Verify: App-Shell und `/api/health` über den öffentlichen Host erreichbar, Cloudflare-Dashboard zeigt genau einen gesunden Connector, und von einem zweiten Gerät im Gastnetz ist der Web-Port des Hosts nicht erreichbar
- [ ] 4.2 Rollback prüfen: `docker compose --profile tunnel down` stoppt den Tunnel, `web` und `server` laufen unverändert weiter. Verify: lokaler `curl http://localhost:8080/api/health` bleibt grün, während der öffentliche Hostname nicht mehr antwortet

## 5. Offen (Ziel-VM)

- Die Abnahme 4.1/4.2 braucht die Produktions-VM mit echtem Cloudflare-Token und
  öffentlichem Hostnamen; im Repo ist sie nicht ausführbar. Der Deployment-Smoke
  (`app/e2e/deployment.spec.js`) deckt die Repo-seitigen Zusicherungen ab.
