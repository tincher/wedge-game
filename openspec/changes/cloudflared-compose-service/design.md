## Context

Der Compose-Stack läuft im Proxmox-Gastnetz und besteht heute aus `web` (Caddy, `app/Caddyfile`, `:80`) und `server` (FastAPI). `docker ps` zeigt `0.0.0.0:8080->80/tcp`; der Tunnel läuft außerhalb des Repos. Siehe proposal.md – Why. Der varlock-Override tauscht nur den Server-Entrypoint und bleibt von diesem Change unberührt.

## Goals / Non-Goals

**Goals:**

- Der Tunnel ist Teil desselben Compose-Modells wie die App und startet mit einem Befehl.
- Kein Port des Stacks ist aus dem Gastnetz erreichbar; die einzige Host-Bindung ist Loopback.
- Lokaler Dev-Betrieb und die bestehende E2E-Suite funktionieren ohne Tunnel-Token unverändert.
- Kein Secret-Wert im Repo oder in einem Image.

**Non-Goals:**

- Cloudflare-DNS, Public-Hostname und Edge-Einstellungen (WAF, Rate-Limits, Access) – die bleiben im Dashboard.
- Automatische Token-Rotation oder Secret-Verwaltung über varlock.
- Ein Healthcheck für den Tunnel-Container (siehe Decisions 6).

## Decisions

1. **Token-basierter, remotely-managed Tunnel statt lokaler `config.yml` mit Credentials-JSON.** Der Container bekommt nur ein Token; Ingress-Regeln liegen im Cloudflare-Dashboard. *Alternative:* lokal verwalteter Tunnel mit `config.yml` + `credentials.json` im Mount – besser versionierbar, aber legt eine langlebige Credentials-Datei auf die VM und braucht einen zusätzlichen Mount. Der Token ist die kleinere Angriffsfläche und in einem Befehl rotierbar. Preis: Die Ingress-Regel (`hostname → http://web:80`) ist nicht im Repo versioniert; README dokumentiert sie als Soll-Zustand.

2. **Compose-Profil `tunnel` statt Pflicht-Variable oder Dauerbetrieb.** *Alternativen:* (a) `${WEDGE_TUNNEL_TOKEN:?}` – scheitert ohne Token und bricht damit `docker compose up -d`, die E2E-Suite und jeden lokalen Start; (b) Service immer starten – ohne Token entsteht eine Neustart-Schleife mit irreführenden Logs. Das Profil hält den Default-Start unverändert und macht den öffentlichen Betrieb zu einer bewussten, einen Flag langen Entscheidung (`docker compose --profile tunnel up -d`).

3. **Ingress auf `http://web:80` über das Compose-Netz statt auf den Host-Port.** Der Tunnel wird nicht von der veröffentlichten Portnummer abhängig; ein Portwechsel in `WEDGE_HTTP_PORT` berührt den Tunnel nicht. Zusätzlich verschwindet die Notwendigkeit, den Port überhaupt im Gastnetz zu veröffentlichen.

4. **`web` bindet nur an `127.0.0.1`.** Erhält `curl http://localhost:8080/api/health` und `E2E_BASE_URL=http://localhost:8080` unverändert, entfernt aber die Erreichbarkeit aus dem Gastnetz. *Trade-off:* Direktzugriff von einem anderen Gerät im Gastnetz funktioniert nicht mehr – gewollt; für ad-hoc-Tests dient ein SSH-Port-Forward über Tailscale.

5. **Gepinntes `cloudflare/cloudflared`-Image, kein `latest`.** Passt zur bestehenden Konvention (`caddy:2.10-alpine`, `python:3.13-alpine`, `ghcr.io/dmno-dev/varlock:1.25.0`). Die konkrete Version wird bei der Umsetzung aus dem aktuellen stabilen Tag gewählt und im Task festgehalten.

6. **Kein Healthcheck für `cloudflared`.** Das offizielle Image bringt keine verlässliche Shell-/HTTP-Tooling-Garantie mit, und `/ready` setzt einen zusätzlichen Metrics-Listener voraus. Stattdessen tragen `restart: unless-stopped`, `depends_on: web` und der Connector-Status im Cloudflare-Dashboard die Betriebssicherheit.

7. **Token per Umgebungsvariable an `cloudflared`, nicht per `--token`-Argument.** Ein Argument steht in der Prozessliste (`docker inspect`, `ps`) und in Compose-Logs; die Umgebungsvariable `TUNNEL_TOKEN` ist der von Cloudflare dokumentierte Weg für den Container. Falls die gepinnte Version die Variable nicht liest, fällt die Implementierung auf `--token ${WEDGE_TUNNEL_TOKEN}` zurück – dann bleibt der Eintrag in `docker inspect` als bewusste, dokumentierte Grenze.

8. **E2E prüft das Compose-Modell, nicht die Tunnel-Verbindung.** `deployment.spec.js` liest `docker compose --profile tunnel config --format json`; das ist ohne Cloudflare-Zugangsdaten deterministisch und belegt die eigentliche Zusicherung (Loopback-Bindung, Profil, kein Port, interner Ingress). Eine Live-Verbindung bliebe von externen Faktoren abhängig und wäre als Test wertlos.

9. **Locker interpolierter Token statt Pflicht-Interpolation (`:?`).** `cloudflare/cloudflared` basiert auf distroless (keine Shell, also kein Guard-Skript), und Compose wertet `${WEDGE_TUNNEL_TOKEN:?…}` beim Laden für **alle** Services aus, auch für inaktive Profile – der Start ohne Profil und die E2E-Suite würden daran scheitern. Der Token wird deshalb als `${WEDGE_TUNNEL_TOKEN:-}` übergeben; fehlt er, bricht cloudflared sofort mit Exit 255 und dem Usage-Fehler ab, `docker compose ps` zeigt `Restarting`. Das ist sichtbar, nennt aber – anders als eine Compose-Pflichtvariable – nicht den Variablennamen; README und dieses Design nennen die Grenze. Der spätere Wechsel auf ein lokales `config.yml` würde hier nichts verbessern.

## Risks / Trade-offs

- [Ingress-Regeln sind nicht im Repo versioniert] → README nennt den Soll-Zustand (`hostname → http://web:80`); ein späterer Wechsel auf eine lokale `config.yml` ist ein eigener, kleiner Change.
- [`docker compose up -d` ohne Profil liefert keine öffentliche Erreichbarkeit] → Der Startbefehl steht in README/AGENTS.md; `docker compose ps` zeigt sofort, ob der Tunnel läuft.
- [Loopback-Bindung bricht direkten LAN-Zugriff] → Gewollt; SSH-Port-Forward über Tailscale als dokumentierter Ausweg.
- [Token ist für jeden mit Docker-/Root-Zugriff auf der VM lesbar] → Unvermeidbar bei einem Runtime-Secret; die VM ist ein Einzweck-Host ohne weitere Workloads.
- [Gepinnte Tunnel-Version veraltet] → Version im Task dokumentieren; Update ist ein Ein-Zeilen-Bump plus `docker compose --profile tunnel up -d`.

## Migration Plan

1. `WEDGE_TUNNEL_TOKEN` in die gitignorierte `.env` auf der VM schreiben.
2. `sh scripts/docker-build.sh && docker compose --profile tunnel up -d`.
3. Prüfen: `docker compose ps` (drei Container), Cloudflare-Dashboard zeigt einen gesunden Connector, der öffentliche Hostname liefert die App.
4. Alten host-weiten `cloudflared`-Dienst deaktivieren (`systemctl disable --now cloudflared`), damit nicht zwei Connectoren denselben Tunnel bedienen.
5. Rollback: `docker compose --profile tunnel down`, alten Dienst wieder aktivieren; `web` und `server` laufen unverändert weiter.

## Open Questions

- Konkreter Public-Hostname und Pfad-Regeln im Dashboard – ändern die Specs nicht.
- Gepinnter `cloudflared`-Tag bei der Umsetzung: `2026.11.2` (aktueller stabiler Tag am 2026-11-29). Update ist ein Ein-Zeilen-Bump plus `docker compose --profile tunnel up -d`.
