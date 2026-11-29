## MODIFIED Requirements

### Requirement: Cloudflare-ready ohne eigene TLS-Konfiguration

Der Stack SHALL den Static-Container ausschließlich plain HTTP auf dem internen Container-Port 80 ausliefern und keine automatischen HTTPS-Weiterleitungen erzwingen, damit hinter einem TLS-Terminierer keine Redirect-Loops entstehen. Der Host-Port des Static-Containers MUST ausschließlich an Loopback gebunden werden (`127.0.0.1`); die öffentliche Erreichbarkeit MUST über den Tunnel-Container im Compose-Netz erfolgen, nicht über einen im Gastnetz erreichbaren Host-Port. Die TLS-Terminierung selbst bleibt außerhalb des Repos.

#### Scenario: Betrieb hinter einem TLS-Terminierer

- **WHEN** der Tunnel-Container TLS terminiert und Anfragen per HTTP an den Static-Container weiterleitet
- **THEN** wird die App ohne HTTPS-Weiterleitung des Containers ausgeliefert, und es entsteht kein Redirect-Loop

#### Scenario: Host-Port ist nur lokal erreichbar

- **WHEN** der Stack gestartet ist und der Host-Port des Static-Containers von einem anderen Gerät im selben Netz abgefragt wird
- **THEN** ist der Port dort nicht erreichbar, während `127.0.0.1:<Port>` auf dem Host weiterhin antwortet

## ADDED Requirements

### Requirement: Tunnel-Container im Compose-Stack

Der Stack SHALL einen dritten Container für den Cloudflare-Tunnel bereitstellen. Der Container MUST ohne veröffentlichte Ports laufen, MUST den Static-Container über den internen Servicenamen erreichen (`http://web:80`) und MUST so konfiguriert sein, dass er nach einem Fehler automatisch neu startet. Das Image MUST auf eine explizite Version gepinnt sein. Der Container SHALL über das Compose-Profil `tunnel` aktiviert werden, damit der lokale Dev-Betrieb und die E2E-Suite ohne Tunnel-Token unverändert starten.

#### Scenario: Produktionsstart mit Profil

- **WHEN** `docker compose --profile tunnel up -d` mit gesetztem Tunnel-Token ausgeführt wird
- **THEN** laufen `web`, `server` und der Tunnel-Container, und der Tunnel erreicht den Static-Container über `http://web:80`

#### Scenario: Lokaler Start ohne Profil

- **WHEN** `docker compose up -d` ohne Profil und ohne Tunnel-Token ausgeführt wird
- **THEN** laufen nur `web` und `server`, und der Start scheitert nicht wegen des fehlenden Tokens

#### Scenario: Fehlender Token verhindert den Tunnel-Start

- **WHEN** `docker compose --profile tunnel up -d` ohne `WEDGE_TUNNEL_TOKEN` ausgeführt wird
- **THEN** erreicht der Tunnel-Container keinen laufenden Zustand – cloudflared bricht sofort mit seinem Usage-Fehler ab (Exit ≠ 0), `docker compose ps` zeigt `Restarting`, und die Logs nennen den Abbruchgrund –, während `web` und `server` unverändert weiterlaufen

#### Scenario: Tunnel-Container veröffentlicht keinen Port

- **WHEN** die Port-Veröffentlichungen des laufenden Stacks geprüft werden
- **THEN** hat der Tunnel-Container keine veröffentlichte Port-Zuordnung, und die einzige Host-Bindung des Stacks ist der Loopback-Port des Static-Containers

### Requirement: Tunnel-Token aus der Umgebung

Der Tunnel-Token SHALL als `@sensitive`-Variable `WEDGE_TUNNEL_TOKEN` in der `.env.schema` deklariert sein und dem Tunnel-Container ausschließlich zur Laufzeit aus der Umgebung zugeführt werden. Im Repository und in den Images MUST kein Token-Wert enthalten sein; fehlt der Wert, MUST der Tunnel-Container sofort scheitern (Exit ≠ 0 mit sichtbarer cloudflared-Fehlermeldung) statt still ohne Tunnel weiterzulaufen.

#### Scenario: Token kommt aus der Umgebung

- **WHEN** der Stack mit gesetztem `WEDGE_TUNNEL_TOKEN` gestartet wird
- **THEN** erhält der Tunnel-Container den Wert aus der Umgebung, und `.env.schema` sowie die Compose-Dateien enthalten weiterhin keinen Secret-Wert

#### Scenario: Kein Token im Image

- **WHEN** die gebauten Images und die Compose-Dateien nach dem Token-Wert durchsucht werden
- **THEN** findet sich kein aufgelöster Wert
