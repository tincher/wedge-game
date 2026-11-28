# Wedge Game

Offline-first Golf-Distanztraining für das iPhone, mit Spracheingabe, Synchronisation auf einen Heimserver und später ML-gestützten Ziel-Ansagen.

Das Projekt ist als Monorepo aufgebaut:

- `app/` – Progressive Web App (PWA) mit Vite (Vanilla-JS)
- `server/` – FastAPI-Backend und Trainings-Pipeline (Python via uv)

## Voraussetzungen

- Node.js ≥ 20
- [uv](https://docs.astral.sh/uv/) (Python-Package-Manager)
- [varlock](https://varlock.dev) als Standalone-Binary (keine npm-/Python-Abhängigkeit) – für Server, Tests und den optionalen Docker-varlock-Modus:

  ```bash
  curl -sSfL https://varlock.dev/install.sh | sh
  # alternativ: brew install dmno-dev/tap/varlock
  ```

- Docker mit Compose v2 (nur für das Deployment, siehe unten)

## Konfiguration (varlock)

Alle Projekt-Variablen stehen in der committeten [`.env.schema`](.env.schema) – mit Typ, Default und Beschreibung, aber ohne geheime Werte. Diese Datei ist die Konfigurations-Oberfläche für Menschen, Tools und AI-Agents; neue Variablen werden dort deklariert, bevor Code sie liest.

- **Server und Tests immer über `varlock run --` starten.** Das Präfix löst die Konfiguration auf, validiert sie und injiziert alle Variablen als plain Umgebungsvariablen. Ohne Präfix scheitert der Start mit einer klaren varlock-Meldung statt mit stillen Defaults. Server-/Test-Kommandos laufen aus dem Repo-Root; varlock findet das Schema dort, und relative Pfade wie der `WEDGE_DB_PATH`-Default (`server/data/wedge.db`) werden relativ zum Repo-Root aufgelöst.
- **Lokale Overrides** gehören in die gitignored `.env.local`. Im Dev-Workflow auf dem Host sensible Werte dort niemals im Klartext ablegen, sondern verschlüsseln:

  ```bash
  varlock encrypt --file .env.local
  ```

  Die Datei enthält danach nur noch `varlock("local:…")`-Referenzen; Klartext-Secret-Dateien existieren nicht.

  Für Docker gilt das **nicht**: Container haben kein Verschlüsselungs-Backend, deshalb enthält die in den Container gemountete `.env.local` plaintext-Werte (gitignored, read-only). Details unter „Deployment (Docker Compose)“.

- **Generiertes Env-Modul:** `server/src/server/env.py` wird bei jedem `varlock load`/`varlock run` aus dem Schema erzeugt und ist mitcommittet. Schema-Änderungen immer zusammen mit dem regenerierten Modul committen.
- **Leak-Schutz als Pre-Commit-Hook** blockiert Commits, die einen aufgelösten `@sensitive`-Wert im Klartext enthalten. Der Hook ist versioniert (`scripts/git-hooks/pre-commit`) und wird ins gemeinsame Git-Verzeichnis installiert; er gilt damit für master und alle Worktrees:

  ```bash
  sh scripts/install-hooks.sh
  ```

  Fehlt varlock oder verweigert die Umgebung (z. B. nono-Sandbox) die Ausführung, probiert der Hook automatisch eine erlaubte Kopie unter `~/.cache/varlock/bin` inklusive `XDG_CONFIG_HOME` und blockiert andernfalls mit Remediation. Bewusster Einzelfall: `WEDGE_SKIP_LEAK_SCAN=1 git commit …` überspringt den Scan mit lauter Warnung.

- **Agent-Skill:** Der Varlock-Skill für OpenCode liegt unter [`.opencode/skills/varlock/SKILL.md`](.opencode/skills/varlock/SKILL.md) und bringt Schema-Checkliste, CLI-Nutzung und `--agent`-Flags mit.

## Entwicklung

### App

```bash
cd app
npm install
npm run dev
```

Der Dev-Server läuft unter http://localhost:5173/.

Produktions-Build und Preview:

```bash
cd app
npm run build
npm run preview
```

Tests:

```bash
cd app
npm test            # Unit-Tests für Logik, Repos und State Machine
npm run test:e2e    # Playwright-E2E-Tests für kritische UI-Flows
```

### iPhone-Offline-Test

iOS Safari lädt Service-Worker nur in einem **sicheren Kontext** (HTTPS oder `localhost`). Damit die App auf dem iPhone offline funktioniert, muss sie über HTTPS erreichbar sein.

Die HTTPS-Preview lädt Zertifikat und Key aus `app/certs/` (`cert.pem`/`key.pem`, gitignored). Falls noch keine Zertifikate existieren, zuerst die lokale CA und das Server-Zertifikat erzeugen – die Befehle stehen in [AGENTS.md](AGENTS.md#zertifikats-setup-https-preview).

```bash
cd app
npm run preview:https -- --host 0.0.0.0 --port 4173
```

Damit Safari dem Zertifikat vertraut, einmalig `app/certs/ca-cert.cer` auf dem iPhone installieren (z. B. per AirDrop) und unter **Einstellungen → Allgemein → Info → Zertifikatsvertrauenseinstellungen** das volle Vertrauen für „Wedge Game Local CA“ aktivieren.

Dann im iPhone-Safari eine Adresse aus den SANs des Zertifikats öffnen, z. B. `https://wedge.local:4173/` oder `https://192.168.178.198:4173/` (siehe `app/certs/san.cnf`).

Sobald die App einmal geladen wurde, installiert der Service-Worker alle Assets. Danach funktioniert sie im Flugmodus und nach App-Neustart.

### Server

```bash
# aus dem Repo-Root
uv sync --project server
varlock run -- uv run --project server uvicorn server.api:create_app --factory --host 127.0.0.1 --port 8000
```

Der API-Server läuft unter http://localhost:8000/. Der Health-Check ist unter `/api/health` erreichbar. Host, Port und DB-Pfad lassen sich über die in `.env.schema` deklarierten Variablen (`WEDGE_HOST`, `WEDGE_PORT`, `WEDGE_DB_PATH`) überschreiben – als plain Umgebungsvariablen vor dem `varlock run`-Aufruf.

Server-Tests:

```bash
varlock run -- uv run --project server pytest
```

### Deployment (Docker Compose)

Der Stack besteht aus zwei Containern: **Caddy** liefert den Produktions-Build der PWA aus und proxyt `/api/*` same-origin an **FastAPI**. Die SQLite-Datei liegt im benannten Volume `wedge-data` (`WEDGE_DB_PATH=/data/wedge.db`). Voraussetzung ist Docker mit Compose v2.

```bash
# aus dem Repo-Root
sh scripts/docker-build.sh
docker compose up -d
curl http://localhost:8080/api/health   # {"status":"ok"}
```

- **Build-Stempel:** `sh scripts/docker-build.sh` stempelt den Web-Build mit „`<kurzer HEAD> <UTC>`“ aus dem aktuellen Checkout (funktioniert auch im detached HEAD). Nur so nennt der Footer der Einstellungen den Commit, der wirklich im Image läuft: der Build-Kontext enthält kein `.git` (`.dockerignore`), deshalb kann der Container den HEAD nicht selbst lesen. Ein direktes `docker compose build` **bricht jetzt bewusst ab** (Guard in `app/Dockerfile` via `scripts/check-build-stamp.sh`): ohne Stempel zeigt der Footer „Build: unknown“, und eine veraltete precache-Shell wäre nicht mehr vom aktuellen Build zu unterscheiden. Für ein absichtlich ungestempeltes Entwicklungs-Image: `WEDGE_ALLOW_UNSTAMPED=1 docker compose build` (bzw. `WEDGE_ALLOW_UNSTAMPED=1 sh scripts/docker-build.sh`, wenn kein git vorhanden ist). Ohne git warnt das Skript und bricht ab, außer `WEDGE_ALLOW_UNSTAMPED=1` macht den ungestempelten Build zur bewussten Entscheidung. Eine veraltete precache-Shell auf dem iPhone erkennt man, indem man den Footer-Stempel mit dem deployten Commit vergleicht. Nach einem `docker compose restart` (ohne Rebuild) läuft weiterhin das alte Image – neu bauen und `up -d` ausführen.
- **Öffentlicher Port:** nur `WEDGE_HTTP_PORT` (Default `8080`, deklariert in `.env.schema`) wird auf dem Host veröffentlicht; der Server-Container bleibt intern. TLS terminiert extern (z. B. Cloudflare Tunnel), Caddy lauscht bewusst nur auf `:80` und erzwingt keine HTTPS-Weiterleitung – so entsteht hinter dem Terminierer kein Redirect-Loop.
- **Konfiguration:** `WEDGE_HOST`, `WEDGE_PORT`, `WEDGE_DB_PATH`, `WEDGE_ENV` als plain Umgebungsvariablen (Shell oder gitignorierte `.env` neben dem Compose-File). Ohne Overrides gelten container-taugliche Defaults: `0.0.0.0`, `8000`, `/data/wedge.db`, `production`.
- **Secrets:** `WEDGE_SYNC_SECRET` in die gitignorierte `.env` schreiben (Compose reicht sie per `env_file` in den Server-Container) oder als Shell-Variable setzen. Weder Compose-Dateien noch Images enthalten einen Secret-Wert.
- **Volume:** `docker compose down` behält das Volume, `docker compose down -v` löscht es. Persistenz prüfen:

  ```bash
  docker compose exec -T server python -c '
  import sqlite3
  con = sqlite3.connect("/data/wedge.db")
  con.execute("CREATE TABLE IF NOT EXISTS probe (v TEXT)")
  con.execute("INSERT INTO probe VALUES (\"persist\")")
  con.commit()'
  docker compose up -d --force-recreate server
  docker compose exec -T server python -c '
  import sqlite3
  print(sqlite3.connect("/data/wedge.db").execute("SELECT * FROM probe").fetchall())'
  ```

- **Nach Codeänderungen:** `sh scripts/docker-build.sh && docker compose up -d`; `--force-recreate` ersetzt Container, ohne das Volume zu verlieren. `docker compose restart` startet nur den bestehenden Container neu und liefert deshalb weiter den alten Build aus – immer neu bauen und `up -d`.

**Optionaler varlock-Modus** (Schema-Validierung beim Start + Redaktion sensibler Werte in den Logs):

```bash
touch .env.local   # einmalig; unverschlüsselte Werte/Overrides eintragen (gitignored)
sh scripts/docker-build.sh -f docker-compose.yml -f docker-compose.varlock.yml
docker compose -f docker-compose.yml -f docker-compose.varlock.yml up -d
```

Das Override tauscht ausschließlich den Server-Entrypoint (`varlock run -- /usr/local/bin/wedge-server`) und mountet `.env.schema` + `.env.local` read-only. Ein ungültiger Wert verhindert den Start mit benannter Fehlermeldung; `@sensitive`-Werte erscheinen in den Logs redigiert (`▒`). Das varlock-Binary wird aus dem versionierten Image `ghcr.io/dmno-dev/varlock:1.25.0` ins Server-Image kopiert (kein curl/Node); die App-Images enthalten kein varlock. Im Plain-Modus arbeitet ein kleiner Entrypoint-Adapter (`server/src/server/container_entrypoint.py`) mit denselben Werten – der App-Code ist in beiden Modi identisch.

- **Werte im Container sind plaintext:** Der varlock-Modus bringt Schema-Validierung beim Start und Log-Redaktion – **keine Verschlüsselung at rest**. Container haben kein Verschlüsselungs-Backend; varlock weicht dort auf einen flüchtigen Datei-Key aus. Host-verschlüsselte Werte (`varlock("local:…")`) scheitern deshalb mit `Decryption failed`, und der Container startet in einer Crash-Schleife. Die Docker-gemountete `.env.local` (oder die plain `.env`) enthält die Werte daher unverschlüsselt; sie ist gitignored, read-only gemountet und verlässt den Host nicht.
- **Grenze des Secrets:** Das Sync-Secret liegt zur Laufzeit im Prozessspeicher (unvermeidbar für ein inbound Secret); varlock schützt es in Logs und in der Agent-Oberfläche. Dev und Prod nutzen unterschiedliche Secret-Werte.

**Cloudflare-ready:** Der Stack braucht genau einen HTTP-Port. Ein späterer Cloudflare Tunnel zeigt auf `http://localhost:8080`; TLS, DNS und Access-Policies bleiben außerhalb dieses Repos.

## Projektstruktur

- `.env.schema` – deklarierte Projektkonfiguration (Typen, Defaults, Sensitivität; keine Secrets)
- `app/` – Vite-PWA mit Service-Worker und Manifest
- `server/src/server/api/` – FastAPI-App-Factory und Endpunkte
- `server/src/server/env.py` – generiertes, typisiertes Env-Modul (aus `.env.schema`)
- `server/src/server/training/` – Platzhalter für die ML-Trainings-Pipeline
- `server/data/` – SQLite-Datenbank (gitignored, außer `.gitkeep`)
- `server/models/` – ML-Modelle (gitignored, außer `.gitkeep`)

## Konventionen

- In `app/` wird bewusst kein JS-Framework verwendet.
- Python-Abhängigkeiten werden ausschließlich über `uv` verwaltet.
- Commits sind klein und fokussiert.
