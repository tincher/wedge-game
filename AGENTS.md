# Agent Guidance: Wedge Game

## Projektübersicht

Wedge Game ist eine offline-first Progressive Web App (PWA) für Golf-Distanztraining auf dem iPhone. Die App arbeitet vollständig lokal; optional synchronisiert sie auf einen eigenen Server (Default-URL `https://tincher.de`, Sync standardmäßig aus). Der FastAPI-Server unter `server/` nimmt die Sync-Daten an, die ML-Trainings-Pipeline ist noch ein Platzhalter. ML-gestützte Ziel-Ansagen sind für spätere Phasen vorgesehen.

## Repo-Layout

```
.
├── app/                    # Vite-PWA (Vanilla-JS, kein Framework)
│   ├── index.html          # App-Shell (lang=de, Viewport, noscript)
│   ├── vite.config.js      # vite-plugin-pwa (generateSW), HTTPS via certs/
│   ├── certs/              # Lokale TLS-Zertifikate (gitignored)
│   ├── public/             # Icons, Manifest-Assets
│   └── src/                # App-Quellcode
├── server/                 # FastAPI + Trainings-Pipeline (Python via uv)
│   ├── src/server/api/     # FastAPI App-Factory und Endpunkte
│   ├── src/server/training/# Platzhalter für ML-Training
│   ├── data/               # SQLite-Datenbank (gitignored)
│   ├── models/             # ML-Modelle (gitignored)
│   └── pyproject.toml      # uv-Projekt, Python ≥ 3.11
├── openspec/               # OpenSpec-Planungsartefakte
├── README.md               # Projektüberblick und Dev-Kommandos
└── .gitignore              # node_modules, dist, .venv, data, models, …
```

## Konventionen

- **App:** Kein JS-Framework in `app/`. Vanilla-JS mit Vite. Einzige Ausnahme ist `i18next` (nur für i18n, siehe unten); Views bleiben framework-frei.
- **i18n:** Alle sichtbaren Texte (Screens, Buttons, Hinweise, Statusmeldungen, Aria-Labels, Boot-Shell) kommen aus den Katalogen `app/src/i18n/locales/{de,en}.json`; die i18next-Instanz mit `language`/`t()` liegt in `app/src/i18n/index.js`, Formate in `app/src/i18n/format.js`. **Fehler- und Diagnosemeldungen sind immer englisch**, auch bei deutscher Oberfläche: Sie stehen ausschließlich in `app/src/i18n/locales/errors.json` (ein `errors`-Baum, beim Init in beide Sprachressourcen gemerged) – nie zusätzlich in `de.json`/`en.json`; Buttons/Labels der Fehlerflächen bleiben lokalisiert. Ein Struktur-Test (`app/src/i18n/index.test.js`) erzwingt gleichen englischen Text in `de` und `en` und schließt deutsche Marker im Fehlerkatalog aus. Neue lokalisierte Strings in **beide** Kataloge eintragen (Plural `_one`/`_other`); der Paritäts-Test (`app/src/i18n/index.test.js`, läuft in `npm test`) erzwingt gleiche Schlüsselmengen, fehlende Schlüssel fallen zur Laufzeit auf Englisch zurück; das gilt auch für Erfolgs-, Status- und Hinweistexte. Neue Sprache: JSON-Katalog plus Eintrag in `SUPPORTED_LANGUAGES`. Nutzerdaten werden nie übersetzt; CSV-Export und Server-Fehler bleiben englisch (`server-message-localization`), Voice-Grammatik zu `voice-multilingual-models`. Die E2E-Suite pinnt Deutsch über `app/e2e/helpers/lang.js` (Auto-Fixture) und prüft in dieser deutschen Oberfläche englische Fehlertexte; `app/e2e/i18n.spec.js` deckt Umschaltung und Formate ab. Boot-Texte in `app/public/boot.js` sind eine eingebettete Kopie (klassisches Skript ohne Imports) und werden per Drift-Test gegen die Kataloge geprüft; die Watchdog-Fehlerfläche ist auch dort englisch.
- **Server:** Python ausschließlich via `uv`. Kein manuelles `pip install` oder systemweite Python-Pakete.
- **Konfiguration:** Alle Projekt-Variablen stehen in der committeten `.env.schema` (Typ, Default, Beschreibung, `@sensitive`); neue Variablen dort deklarieren, bevor Code sie liest. Server-/Test-/Skript-Prozesse laufen über `varlock run --`, damit die Konfiguration validiert und typisiert ankommt. Sensible Werte im Host-Workflow verschlüsselt in `.env.local`; im Docker-Override ist die gemountete `.env.local` plaintext, weil Container kein Verschlüsselungs-Backend haben. Details siehe „Konfiguration (varlock)“.
- **Datenbank:** Pfad über `WEDGE_DB_PATH` überschreibbar; Default ist `server/data/wedge.db` (deklariert in `.env.schema`).
- **Commits:** Klein und fokussiert. Ein Commit pro inhaltlichem Schritt.
- **Sub-Sessions/Delegationen:** Sub-Sessions und delegierte Agenten laufen ausschließlich mit `opencode-go/deepseek-v4.1-flash`; jedes andere Modell nur nach ausdrücklicher Freigabe des Nutzers.
- **PWA:** App-Shell und der Vosk-Engine-Code (WASM) werden via `vite-plugin-pwa` geprecached; Offline-Fähigkeit ist Kernanforderung. Die Vosk-Sprachmodelle (`app/public/models/*.zip`) werden **nicht** mehr mitinstalliert: Sie sind nutzerinitiierte Downloads aus der Modell-Liste der Einstellungen, liegen im Runtime-Cache `vosk-models` und stehen damit offline erst nach diesem Download zur Verfügung.
- **E2E-Pflicht bei UI-/App-Changes:** Jeder OpenSpec-Change, der App-UI oder browser-sichtbares Verhalten ändert, MUSS eine `e2e-tests`-Capability deklarieren: Delta-Spec unter `openspec/changes/<change>/specs/e2e-tests/spec.md` (WHEN/THEN-Szenarien im Stil von `openspec/specs/e2e-tests/spec.md`, konkrete Spec-Datei z. B. `app/e2e/sync.spec.js`, Verweis auf `app/e2e/helpers/voiceMocks.js`), Eintrag in `proposal.md` unter New Capabilities und ein Task in `tasks.md`, der die Playwright-Spec schreibt und `cd app && npm run test:e2e` grün verifiziert. Reine Server-/Config-Changes decken E2E als CI-/Smoke-Schritte in derselben Delta-Spec ab. Regeln siehe auch `openspec/config.yaml` (rules).

## Wichtige Kommandos

```bash
# App
cd app && npm install
cd app && npm run dev
cd app && npm run build
cd app && npm run preview
cd app && npm run preview:https       # HTTPS-Preview für iPhone-Offline-Tests

# App-Tests
cd app && npm test                 # Unit-Tests (vitest + jsdom + fake-indexeddb)
cd app && npm run test:e2e         # End-to-End-Tests (Playwright)

# Server (aus dem Repo-Root)
uv sync --project server
varlock run -- uv run --project server uvicorn server.api:create_app --factory --host 127.0.0.1 --port 8000
varlock run -- uv run --project server pytest
varlock run -- uv run --project server python -c "from server.api import create_app; print(create_app().title)"

# Konfiguration
varlock load                       # aufgelöste, validierte Konfiguration anzeigen
varlock run -- <command>           # Prozess mit injizierter, validierter Konfiguration starten
varlock encrypt --file .env.local  # Host-Workflow: sensible Werte lokal verschlüsseln

# Docker-Deployment (aus dem Repo-Root)
sh scripts/docker-build.sh         # stempelt den Web-Build; plain `docker compose build` bricht ab
docker compose up -d               # lokaler/dev Stack (web + server, ohne Tunnel)
docker compose --profile tunnel up -d   # Produktion inkl. cloudflared (WEDGE_TUNNEL_TOKEN in .env)
docker compose down
sh scripts/docker-build.sh -f docker-compose.yml -f docker-compose.varlock.yml
docker compose -f docker-compose.yml -f docker-compose.varlock.yml up -d
```

varlock liest das Schema aus dem aktuellen Arbeitsverzeichnis (es läuft nicht in Elternverzeichnisse); Server-/Test-Kommandos laufen deshalb aus dem Repo-Root. So wird auch der relative `WEDGE_DB_PATH`-Default (`server/data/wedge.db`) relativ zum Repo-Root aufgelöst.

## Konfiguration (varlock)

varlock ist ein Standalone-Binary (keine npm-/Python-Abhängigkeit) und Voraussetzung für Server- und Test-Kommandos:

```bash
curl -sSfL https://varlock.dev/install.sh | sh
# alternativ: brew install dmno-dev/tap/varlock
```

- **Schema:** `.env.schema` im Repo-Root ist die einzige Konfigurations-Oberfläche (Namen, Typen, Defaults, Beschreibungen, `@sensitive`). Keine geheimen Werte eintragen; Agenten lesen nur das Schema.
- **Typisiertes Modul:** `server/src/server/env.py` wird aus dem Schema generiert (bei `varlock load`/`varlock run`). Der Server liest `ENV.<KEY>` aus `server.env`; Import ohne varlock ist seitenwirkungsfrei, der erste `ENV`-Zugriff nennt das fehlende `varlock run`-Präfix.
- **Werte:** Defaults aus dem Schema reichen für die Entwicklung. Lokale Overrides gehören in die gitignored `.env.local`; im Host-Workflow werden sie mit `varlock encrypt --file .env.local` verschlüsselt (Geräteverschlüsselung, keine Klartext-Secret-Datei). Dev und Prod nutzen unterschiedliche Secrets; Prod setzt sie als plain Umgebungsvariable (z. B. im Compose-Override). **Nicht host-verschlüsselt** wird die Datei, die in den varlock-Container gemountet wird: dort ist sie plaintext (siehe „Docker“).
- **Leak-Schutz:** Der versionierte Pre-Commit-Hook `scripts/git-hooks/pre-commit` führt `varlock scan --staged` aus und blockiert Commits mit aufgelösten Secret-Werten. Installation in das gemeinsame Git-Verzeichnis:

  ```bash
  sh scripts/install-hooks.sh
  ```

  Git-Hooks liegen im gemeinsamen Git-Verzeichnis (`git-common-dir`) und gelten damit für master **und alle Worktrees/Sessions** – eine Änderung wirkt überall.
- **Hook blockiert fail closed:** Der Hook probiert varlock aus PATH und – falls das nicht startet – automatisch die erlaubte Sandbox-Kopie `~/.cache/varlock/bin/varlock` mit `XDG_CONFIG_HOME=~/.cache/varlock/xdg`; ein genutzter Fallback wird in einer Zeile gemeldet. Startet kein Kandidat oder scheitert der Scan ohne Secret-Fund, bricht der Commit mit Remediation ab (Install-One-Liner, PATH-/XDG-Hinweis, `nono run --allow …`); nur echte Scan-Funde werden als Fund gemeldet.
- **Escape Hatch:** `WEDGE_SKIP_LEAK_SCAN=1 git commit …` überspringt den Scan mit lauter Warnung – nur für bewusste Einzelfälle und nie für echte Secret-Werte.

- **Redaktion:** Prozesse unter `varlock run` geben `@sensitive`-Werte nur redigiert aus; das gilt auch für Server-/Container-Logs.
- **Docker:** Self-Hoster-Default sind plain Umgebungsvariablen im Compose-File (kein varlock nötig). Optional schaltet `docker-compose.varlock.yml` (aus `docker-deployment`) den Entrypoint auf `varlock run --`, mountet `.env.schema` und eine plaintext `.env.local` und nutzt das versionierte `ghcr.io/dmno-dev/varlock`-Binary aus dem Server-Image – Validierung beim Start plus Log-Redaktion. Verschlüsselung at rest gibt es im Container nicht; der Mehrwert ist Validierung + Redaktion. Details siehe README.
- **Agent-Skill:** `.opencode/skills/varlock/SKILL.md` (via `npx skills add dmno-dev/varlock -a opencode`) bringt Schema-Checkliste, CLI-Nutzung und `--agent`-Flags mit.

## Docker-Deployment

`docker-compose.yml` startet im Default zwei Container: `web` (Caddy, liefert den PWA-Build aus und proxyt `/api/*` an `server:8000`) und `server` (FastAPI, SQLite unter `/data/wedge.db` im benannten Volume `wedge-data`). Als dritter Service liegt `cloudflared` im Compose-Profil `tunnel`; er hat keinen veröffentlichten Port und erreicht `web` über das Compose-Netz. Build-Kontext beider App-Images ist das Repo-Root; `.dockerignore` hält `node_modules`, `dist`, `.venv`, `data`, `models`, `certs` und alle `.env*`-Werte aus dem Kontext.

- **Plain-Modus (Default):** `sh scripts/docker-build.sh && docker compose up -d`; Konfiguration über `environment:` und optional eine gitignorierte `.env` (per `env_file`, z. B. für `WEDGE_SYNC_SECRET`). Der Entrypoint-Adapter `server/src/server/container_entrypoint.py` validiert die plain Werte und versorgt das generierte Env-Modul – der App-Code bleibt unverändert.
- **Produktionsstart mit Tunnel:** `WEDGE_TUNNEL_TOKEN` in die gitignorierte `.env` schreiben, dann `sh scripts/docker-build.sh && docker compose --profile tunnel up -d`; `docker compose ps` zeigt drei Container. Ohne Profil bleibt der Tunnel aus, `docker compose up -d` startet nur `web` und `server`.
- **Build-Stempel:** Das Image kann den Commit nicht selbst lesen (`.git` ist im Build-Kontext via `.dockerignore` ausgeschlossen), deshalb stempelt `scripts/docker-build.sh` den Web-Build mit „`<kurzer HEAD> <UTC>`“ aus dem Checkout (auch detached HEAD) und reicht ihn als Build-Arg `WEDGE_BUILD_STAMP` durch (`vite.config.js`: Env-Wert vor git-HEAD-Fallback). Nur so nennt der Settings-Footer den laufenden Commit. Ein direktes `docker compose build` bricht jetzt bewusst ab: der Guard in `app/Dockerfile` (`scripts/check-build-stamp.sh`) lehnt ein Image ohne Stempel ab, weil der Footer sonst „Build: unknown“ zeigt und eine veraltete precache-Shell nicht mehr vom aktuellen Build zu unterscheiden wäre. Bewusst ungestempelt (nur Entwicklung): `WEDGE_ALLOW_UNSTAMPED=1 docker compose build` oder `WEDGE_ALLOW_UNSTAMPED=1 sh scripts/docker-build.sh`; ohne git warnt das Skript und bricht ab, außer `WEDGE_ALLOW_UNSTAMPED=1` macht den Build zur bewussten Entscheidung. `docker compose restart` ohne Rebuild liefert weiterhin das alte Image aus.
- **varlock-Override:** `docker-compose.varlock.yml` tauscht nur Entrypoint (`varlock run -- /usr/local/bin/wedge-server`) und Mounts (`.env.schema`, `.env.local` read-only). Es validiert beim Start und redigiert `@sensitive`-Werte in den Logs. `.env.local` muss existieren und enthält **plaintext**-Werte: Container haben kein Verschlüsselungs-Backend, host-verschlüsselte `varlock(...)`-Werte scheitern beim Start mit `Decryption failed` (Crash-Schleife). Verschlüsselung at rest ist hier nicht möglich – der Mehrwert ist Validierung + Log-Redaktion.
- **Persistenz:** `docker compose down` behält das Volume; `--force-recreate` ersetzt Container ohne Datenverlust. `docker compose down -v` löscht die Datenbank.
- **Loopback-Port:** `WEDGE_HTTP_PORT` (Default `8080`) wird nur an `127.0.0.1` gebunden – lokale Prüfungen und E2E erreichen ihn, das Gastnetz nicht. Öffentliche Erreichbarkeit kommt allein über den Tunnel-Container; Caddy lauscht nur auf `:80` ohne Auto-HTTPS/Weiterleitung, TLS terminiert bei Cloudflare. Für Direktzugriff von einem anderen Gerät dient ein SSH-Port-Forward über Tailscale.
- **Tunnel-Konfiguration:** Der Tunnel ist token-basiert und remotely-managed; Ingress-Regeln (Soll-Zustand: Public Hostname → `http://web:80`) und DNS bleiben im Cloudflare-Dashboard und sind nicht Teil des Repos. Das Label `wedge.tunnel.ingress` am Service dokumentiert den Soll-Zustand und wird vom Deployment-Smoke geprüft. Ein host-weiter `cloudflared`-Dienst (systemd/ad hoc) muss deaktiviert werden (`systemctl disable --now cloudflared`), damit nicht zwei Connectoren denselben Tunnel bedienen. Fehlt `WEDGE_TUNNEL_TOKEN`, bricht der Tunnel-Container sofort ab, statt still ohne Tunnel weiterzulaufen.
- **E2E gegen den Stack:** `docker compose up -d`, dann `cd app && E2E_BASE_URL=http://localhost:8080 npx playwright test e2e/deployment.spec.js`. Die Spec prüft zusätzlich das aufgelöste Compose-Modell (`docker compose --profile tunnel config --format json`): Loopback-Bindung, Profil, gepinnter Tag, keine Ports und das Ingress-Label; das Laufzeit-Szenario für den Tunnel-Container läuft nur mit gesetztem `WEDGE_TUNNEL_TOKEN`. Ohne `E2E_BASE_URL` wird die Spec übersprungen; `npm run test:e2e` bleibt der lokale Preview-Lauf.

## Zertifikats-Setup (HTTPS-Preview)

Für iPhone-Offline-Tests läuft die Preview über HTTPS (`npm run preview:https`). Vite lädt dabei `app/certs/key.pem` und `app/certs/cert.pem` (siehe `app/vite.config.js`, aktiviert via `HTTPS=true`). Der Ordner `app/certs/` ist gitignored.

Aufbau: Eine eigene lokale CA (`ca-cert.pem`/`ca-key.pem`, CN=Wedge Game Local CA, 10 Jahre gültig) signiert das Server-Zertifikat (`cert.pem`/`key.pem`, CN=wedge.local, 365 Tage gültig). Die SANs stehen in `san.cnf`.

### Zertifikate erzeugen

```bash
cd app/certs

# 1. Lokale CA (einmalig)
openssl genrsa -out ca-key.pem 2048
openssl req -x509 -new -nodes -key ca-key.pem -sha256 -days 3650 \
  -out ca-cert.pem -subj "/CN=Wedge Game Local CA"

# 2. Server-Key und CSR
openssl genrsa -out key.pem 2048
openssl req -new -key key.pem -out csr.pem -subj "/CN=wedge.local"

# 3. san.cnf anpassen (Hostname/LAN-IP des Dev-Rechners!)
#    subjectAltName=DNS:localhost,DNS:wedge.local,DNS:fedora,IP:127.0.0.1,IP:192.168.178.198
#    extendedKeyUsage=serverAuth

# 4. Server-Zertifikat mit der CA signieren
openssl x509 -req -in csr.pem -CA ca-cert.pem -CAkey ca-key.pem -CAcreateserial \
  -out cert.pem -days 365 -sha256 -extfile san.cnf

# 5. CA-Zertifikat für iOS als .cer exportieren
openssl x509 -in ca-cert.pem -outform DER -out ca-cert.cer
```

### CA auf dem iPhone vertrauen

1. `ca-cert.cer` aufs iPhone übertragen (z. B. per AirDrop) und das Profil installieren.
2. **Einstellungen → Allgemein → Info → Zertifikatsvertrauenseinstellungen** → volles Vertrauen für „Wedge Game Local CA“ aktivieren.

Ohne Schritt 2 zeigt Safari trotz installiertem Profil eine Warnung, die den Service-Worker-Betrieb stört.

### Hinweise

- Bei Wechsel der LAN-IP oder des Hostnamens: `san.cnf` anpassen und Schritte 4–5 wiederholen (CA bleibt bestehen).
- Das Server-Zertifikat läuft nach 365 Tagen ab → Schritt 4 wiederholen.

## OpenSpec-Workflow

Planungsartefakte liegen unter `openspec/changes/<change-name>/`. Änderungen werden über OpenSpec-Changes getrackt. Nach Fertigstellung eines Changes wird dieser archiviert (`/opsx-archive`).
