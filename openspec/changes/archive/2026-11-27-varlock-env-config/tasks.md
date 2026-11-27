# Tasks

## 1. Schema und Codegen

- [x] 1.1 `.env.schema` im Repo-Root anlegen gemäß design.md (Entscheidung 2): `WEDGE_DB_PATH` (`@type=filesystem-path`, Default `server/data/wedge.db`), `WEDGE_HOST` (Default `127.0.0.1`), `WEDGE_PORT` (`@type=number`, Default `8000`), `WEDGE_ENV` (`@type=enum(development, production)`), jeweils mit Beschreibung; `@generatePythonEnv(path=server/src/server/env.py)` als Root-Dekorator. Verify: `varlock load` läuft ohne Fehler und listet alle vier Variablen mit Defaults
- [x] 1.2 `server/src/server/env.py` generieren (`varlock load`) und committen; `.gitignore` um `!.env.schema` ergänzen sowie `.env.local` explizit ignorieren. Verify: `env.py` existiert und ist committet; `git check-ignore .env.local` meldet ignoriert, `git check-ignore .env.schema` meldet nicht ignoriert

## 2. Server: typisierter Env-Zugriff

- [x] 2.1 `server/src/server/api/config.py` auf `ENV.WEDGE_DB_PATH` aus `server.env` umstellen; Default-Pflege (PROJEKT_ROOT/Fallback) entfällt, da die Schema den Default deklariert. Verify: `varlock run -- uv run python -c "from server.api.config import get_db_path; print(get_db_path())"` gibt `server/data/wedge.db` aus
- [x] 2.2 Kompatibilität sicherstellen: Überschreiben von `WEDGE_DB_PATH` über die plain Umgebungsvariable bleibt wirksam (Anforderung „Kompatible Umgebungsvariablen-Injektion“). Verify: `WEDGE_DB_PATH=/tmp/x.db varlock run -- uv run python -c "…get_db_path()…"` gibt `/tmp/x.db` aus; bestehende pytest-Suite via `varlock run -- uv run pytest` grün
- [x] 2.3 Validierungs-Fehlerbild prüfen (Anforderung „Validierung scheitert früh beim Start“): temporär eine `@required`-Variable ohne Wert bzw. `WEDGE_PORT` mit nicht-numerischem Inhalt deklarieren. Verify: `varlock load` bricht ab und nennt Variable und erwarteten Typ; danach Schema wiederherstellen

## 3. Dev-Workflow und Schutz

- [x] 3.1 README.md und AGENTS.md: varlock-Installation (Standalone-Binary) dokumentieren und alle Server-/Test-Kommandos auf das `varlock run --`-Präfix umstellen (App-Kommandos `npm run dev`/`build`/`test` unverändert; nur Serve-/pytest-Kommandos). Verify: Dokumentations-Kommandos sind copy-pastefähig und entsprechen design.md Entscheidung 5
- [x] 3.2 Pre-Commit-Hook anlegen: `varlock scan --staged` in `.git/hooks/pre-commit` plus Ein-Zeilen-Installationshinweis im README (Hooks synchronisieren sich nicht über Git). Verify: temporär eine `@sensitive`-Testvariable mit Klartext-Wert auflösen, den Wert in eine Datei stagen und committen – Hook blockiert; danach Aufräumen
- [x] 3.3 Varlock-Agent-Skill für OpenCode installieren (`npx skills add dmno-dev/varlock -a opencode`) und in AGENTS.md erwähnen (Schema-Checkliste, `--agent`-Flags). Verify: Skill-Datei liegt im OpenCode-Skills-Verzeichnis; AGENTS.md verweist darauf
- [x] 3.4 Redaktion prüfen (Anforderung „Redaktion sensibler Werte in Ausgaben“): temporär `@sensitive`-Variable deklarieren, per `varlock run` einen Prozess starten, der den Wert stdout-ausgibt. Verify: Ausgabe zeigt den redigierten Wert; danach Aufräumen

## 4. End-to-End-Verifikation

- [x] 4.1 Gesamtdurchlauf: `varlock run -- uv run uvicorn server.api:create_app --factory --host 127.0.0.1 --port 8000` startet, `GET /api/health` antwortet `{"status": "ok"}`. Verify: Health-Check grün; Server-Nutzung mit Sync aus dem laufenden `server-sync`-Change unverändert möglich
- [x] 4.2 Komplette Suite grün: `varlock run -- uv run pytest` (Server) und `npm test` im App-Verzeichnis (App unverändert). Verify: beide Läufe ohne Fehler; ein Start des Servers ohne `varlock run`-Präfix scheitert mit klarer varlock-Fehlermeldung statt stiller Defaults
- [x] 4.3 E2E-/CI-Smoke gemäß e2e-tests-Spec-DELTA: Server über `varlock run --` starten, `npm run test:e2e` (App-Suite) grün; Start mit ungültigem `WEDGE_PORT` bricht mit benannter Fehlermeldung ab; `WEDGE_SYNC_SECRET` erscheint redigiert in Logs. Verify: CI-Schritte bzw. `npm run test:e2e` grün

## 5. Sync-Secret und Docker-Koordination

- [x] 5.1 `WEDGE_SYNC_SECRET` (`@sensitive`, mit Beschreibung, kein Klartext-Default) in `.env.schema` ergänzen und `env.py` regenerieren/committen. Verify: `varlock load` listet die Variable; `env.py` enthält den typisierten Zugriff; kein Wert im Repo
- [x] 5.2 Dev-Secret per `varlock encrypt` in `.env.local` ablegen; dokumentieren, dass Prod einen anderen Wert nutzt (Server-seitig als Umgebungsvariable, z. B. im Compose-Override). Verify: `varlock run -- uv run python -c "from server.env import ENV; print(ENV.WEDGE_SYNC_SECRET)"` zeigt den redigierten Wert; Scan-Hook blockiert einen Klartext-Commit des Werts
- [x] 5.3 Docker-Pattern dokumentieren (README/AGENTS.md): plain-env-Default für Container, optionaler varlock-Override (`docker-compose.varlock.yml` aus `docker-deployment`), varlock-Binary aus versioniertem GHCR-Image. Verify: Doku konsistent mit `docker-deployment` design.md Entscheidung 6; Override startet mit Validierung + Redaktion (gemeinsamer Test mit docker-deployment Task 3.2)
