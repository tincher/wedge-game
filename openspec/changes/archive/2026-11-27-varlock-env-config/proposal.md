# Proposal

## Why

Die Projektkonfiguration (DB-Pfad, Host/Port, künftige Keys für ML-Training und externe Dienste) ist heute implizit über `os.environ` verstreut: `WEDGE_DB_PATH` wird in `server/src/server/api/config.py` direkt gelesen, der HTTPS-Flag in `app/vite.config.js` aus `process.env` – ohne Deklaration, Validierung oder Doku. Sobald Secrets dazukommen (Trainings-Pipeline, Modell-Provider), drohen Klartext-`.env`-Dateien, die ungewollt in Logs, Agent-Transkripte (OpenCode/OpenChamber spiegeln Terminal-Output auf Handy und Browser) oder Commits landen.

## What Changes

- **`.env.schema` im Repo-Root (committet)** – deklariert alle Projekt-Variablen mit Typ, Default, Validierung und Doku (`@type`, `@sensitive`, `@generatePythonEnv`). Sie ist die maschinenlesbare Konfigurations-Oberfläche: OpenCode-Agents erhalten vollen Kontext (Namen, Typen, Beschreibungen), ohne je einen geheimen Wert zu sehen.
- **Werte verschlüsselt statt Klartext** – lokale Overrides liegen in der gitignored `.env.local` via varlock-Geräteverschlüsselung (`varlock encrypt`); es existiert zu keinem Zeitpunkt eine Klartext-Secret-Datei im Repo.
- **Typisiertes Env-Modul für den Server** – `@generatePythonEnv` erzeugt `server/src/server/env.py` (typisiertes `ENV`, keine Abhängigkeiten); `config.py` liest `ENV.WEDGE_DB_PATH` statt `os.environ`.
- **Alle Start-Kommandos über `varlock run`** – Server, Tests und Skripte werden mit aufgelöster, validierter Konfiguration gestartet; ungültige/fehlende Werte scheitern beim Start mit klarer Fehlermeldung statt zur Laufzeit.
- **Leak-Schutz als Pre-Commit-Hook** – `varlock scan --staged` erkennt versehentlich committete Secret-Werte (klassisches AI-Agent-Fehlermuster).
- **Varlock-Agent-Skill für OpenCode** – installiert Regeln (Schema-Checkliste, CLI-Nutzung, `--agent`-Flags), damit der Agent Konfigurationsarbeit schema-konform erledigt.
- **`WEDGE_SYNC_SECRET` als erste echte sensible Variable** – das Shared Secret des Sync-Endpunkts (aus der `server-sync`-Revision) wird `@sensitive` in der Schema deklariert; Dev und Prod nutzen unterschiedliche Werte.
- **Optionales varlock-Docker-Pattern** – Container bekommen plain Umgebungsvariablen (Self-Hoster-Default); optional startet der Server-Container über `varlock run --` (Compose-Override aus `docker-deployment`) mit Schema-Validierung und Log-Redaktion. varlock bleibt Dev-/Optional-Werkzeug, keine Python-Abhängigkeit.
- **`.gitignore`** – `!.env.schema` (Lesbarkeit für Agent/Tools sicherstellen), `.env.local` ignorieren.

Keine **BREAKING**-Änderungen: `WEDGE_DB_PATH` bleibt als Umgebungsvariable wirksam (varlock injiziert sie unverändert), Default-Pfade und -Verhalten bleiben gleich.

## Capabilities

### New Capabilities

- `e2e-tests`: Playwright-E2E-Abdeckung des Changes (siehe `specs/e2e-tests/spec.md`)

- `env-config`: Deklarierte, validierte und typisierte Projektkonfiguration über eine committete `.env.schema`; Werte niemals im Klartext im Repo, Validierung scheitert früh beim Prozessstart, Redaktion sensibler Werte in Log-Ausgaben

### Modified Capabilities

Keine. (Die `shot-store`-Anforderung zur `WEDGE_DB_PATH`-Konfigurierbarkeit bleibt unberührt, da varlock die Variable weiterhin als plain Umgebungsvariable injiziert.)

## Impact

- **Repo-Root:** `.env.schema` (neu, committet), `.env.local` (neu, gitignored), `.gitignore`, `README.md`, `AGENTS.md` (Kommandos mit `varlock run --`-Präfix, Zertifikats-/Dev-Kommandos unverändert)
- **`server/`:** `src/server/api/config.py` liest aus generiertem `env.py` (committet, deterministisch generiert); `pyproject.toml` unverändert – varlock läuft als Standalone-Binary, wird **nicht** Python-Abhängigkeit (Konvention: Python ausschließlich via `uv`)
- **`app/`:** keine Änderung – Non-Goal (siehe design.md): die App hat heute keine eigenen Env-Variablen; `@varlock/vite-integration` bleibt eine spätere Option
- **Dev-Workflow:** varlock-Standalone-Binary als Voraussetzung (Install via `curl -sSfL https://varlock.dev/install.sh | sh`); alle `uv run`/Serve-Kommandos erhalten das `varlock run --`-Präfix
- **OpenCode/OpenChamber:** keine Konfiguration an den Tools selbst; sie erben ein Repo, dessen Konfigurations-Oberfläche agent-sicher ist (Skill installiert, Scan-Hook, Redaktion)
- **Koordination:** `server-sync` (liest `WEDGE_SYNC_SECRET`, fail closed) und `docker-deployment` (plain-env-Default + optionaler varlock-Override; varlock-Binary aus versioniertem GHCR-Image im Server-Image)
