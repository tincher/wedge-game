# Design

## Context

Heute liest `server/src/server/api/config.py` `WEDGE_DB_PATH` direkt aus `os.environ` (Default `server/data/wedge.db`); `app/vite.config.js` nutzt `process.env.HTTPS` als Dev-Flag für die HTTPS-Preview. Es existiert keine `.env`-Datei, keine Deklaration und keine Validierung. Konventionen: Python ausschließlich via `uv` (keine manuellen Abhängigkeiten), Vanilla-JS-App ohne Framework, Commits klein und fokussiert. Siehe proposal.md – Why.

## Goals / Non-Goals

**Goals:**
- Eine committete Deklaration aller Projekt-Variablen als Contract für Menschen, Tools und AI-Agents
- Validierung beim Prozessstart mit benannten Fehlern; typisierter Zugriff im Server-Code ohne neue Python-Abhängigkeit
- Repo ohne Klartext-Secrets; sensible Werte redigiert in Logs/Terminal-Ausgaben
- Volle Abwärtskompatibilität für `WEDGE_DB_PATH` (Default und Überschreibung unverändert)

**Non-Goals:**
- App-Seite (`app/`): die App hat heute keine eigenen Env-Variablen; `@varlock/vite-integration` bleibt eine spätere Option, falls App-Variablen dazukommen. Der `HTTPS`-Dev-Flag der Preview bleibt plain `process.env`
- Externe Secret-Provider (1Password, Vault): zunächst Geräteverschlüsselung in `.env.local`; ein Plugin-Resolver lässt sich später ohne Schema-Umbau ergänzen
- Credential-Proxy für Agent-Prozesse: derzeit keine externen API-Calls aus dem Agent-Kontext, deren Keys geschützt werden müssten
- Konfiguration von OpenCode/OpenChamber selbst (Modell-Keys etc.) – siehe proposal.md

## Decisions

1. **Standalone-Binary statt npm-/uv-Abhängigkeit.** varlock wird als Standalone-Binary installiert (`curl -sSfL https://varlock.dev/install.sh | sh`, alternativ Homebrew). Weder `app/package.json` noch `server/pyproject.toml` erhalten eine Abhängigkeit; die `uv`-Konvention bleibt unangetastet, und die Schema liegt repo-global statt pro Package. *Alternative:* npm-Dev-Dependency im App-Projekt – verworfen, weil das Schema Projekt- und nicht App-Konfiguration beschreibt und die Python-Seite ohnehin kein varlock-Paket bräuchte.

2. **Schema im Repo-Root, Python-Codegen für den Server.** `.env.schema` deklariert `WEDGE_DB_PATH` (`@type=filesystem-path`, Default `server/data/wedge.db`), `WEDGE_HOST` (Default `127.0.0.1`), `WEDGE_PORT` (`@type=number`, Default `8000`) und `WEDGE_ENV` (`@type=enum(development, production)`); `@generatePythonEnv(path=server/src/server/env.py)` erzeugt das typisierte, abhängigkeitsfreie Env-Modul, `config.py` liest künftig `ENV.WEDGE_DB_PATH`. *Alternative:* Pydantic-Settings – verworfen (neue Abhängigkeit, keine Doku-on-hover, keine Schema-Datei als Contract).

3. **Generierte Datei committen.** `env.py` wird bei jedem `varlock load`/`varlock run` regeneriert und committet (deterministischer Output, wenige Zeilen). So bleiben `pytest` und CI unabhängig von einem Codegen-Schritt, und der diff im Review zeigt Konfigurationsänderungen explizit. *Alternative:* gitignored generierte Datei – verworfen (CI-Mehraufwand, Agent-Transparenz schlechter).

4. **Werte via Geräteverschlüsselung in `.env.local`.** Solange echte Secrets fehlen, reicht der Default-Fall (Defaults aus der Schema, keine `.env.local` nötig). Die erste sensible Variable (z. B. ML-Provider-Key) wird per `varlock encrypt` verschlüsselt abgelegt; `.env.local` ist gitignored. *Alternative:* sofort 1Password-Plugin – verworfen (kein Bedarf, ließe sich später additive ergänzen).

5. **Alle Start-Kommandos mit `varlock run --`-Präfix.** README und AGENTS.md dokumentieren `varlock run -- uv run uvicorn …` sowie `varlock run -- uv run pytest`; ein vergessenes Präfix scheitert mit der klaren varlock-Fehlermeldung („nicht unter varlock gestartet“), nicht mit unklaren `None`-Werten. *Alternative:* Auto-Re-Exec im Python-Einstiegspunkt (von varlock dokumentiert) – verworfen (zusätzliche Komplexität, venv-Interpreter-Fallstricke auf macOS).

6. **Leak-Schutz als schlichter Git-Hook.** `varlock scan --staged` in `.git/hooks/pre-commit`; das Projekt nutzt keinen Hook-Manager, ein einfacher Hook genügt. Der Scan vergleicht aufgelöste Secret-Werte mit dem Staging-Bereich.

7. **Agent-Skill projektwelt installieren.** `npx skills add dmno-dev/varlock -a opencode` installiert die varlock-Regeln (Schema-Checkliste, `--agent`-Flags, CLI-Nutzung) für OpenCode; dokumentiert in AGENTS.md. OpenChamber braucht keinerlei varlock-Bezug – es erbt ausschließlich das Repo.

8. **`WEDGE_SYNC_SECRET` als erste `@sensitive`-Variable.** Das Shared Secret des Sync-Endpunkts (aus der `server-sync`-Revision) wird in der Schema deklariert (`@sensitive`, keine Defaults mit echtem Wert); der Server liest es über das typisierte Env-Modul. Dev und Prod nutzen unterschiedliche Secrets, damit ein Leak im Dev-Kontext die Prod-Instanz nicht öffnet. *Alternative:* Secret nur zur Laufzeit ohne Schema-Deklaration – verworfen (Agent-Kontext und Validierung fehlen).

9. **Docker: plain env als Default, optionaler varlock-Runtime-Modus.** Container werden über plain Umgebungsvariablen konfiguriert (Self-Hoster brauchen kein varlock); optional schaltet ein Compose-Override (aus `docker-deployment`) den Entrypoint auf `varlock run --` – Schema-Validierung beim Start, Redaktion sensibler Werte in Container-Logs, Agent-Debugging über die Schema ohne Secret-Werte. Das varlock-Binary wird aus versioniertem `ghcr.io/dmno-dev/varlock` in das Server-Image kopiert. *Alternativen (offizielle varlock-Docker-Pattern):* CI-only-Validation – verworfen, weil Agenten beim Container-Debugging Klartext-Secrets sähen; Deploy-time-Freeze – verworfen, weil kein varlock-Wrapper/Redaktion im Runtime läuft. Grenze: der Prozess hält das Secret im Speicher (unvermeidbar für ein inbound Secret); varlock schützt at-rest, Logs und die Agent-Oberfläche.

## Risks / Trade-offs

- [Neues Tool als Dev-Voraussetzung] → einmalige Binary-Installation; ohne Secrets funktioniert der Default-Fall sofort; AGENTS.md dokumentiert die Installation neben den Zertifikats-Schritten
- [Entwickler startet ohne `varlock run`] → `env.py` wirft beim ersten `ENV`-Zugriff eine explizite varlock-Meldung (Import ohne Seiteneffekte), die das fehlende Präfix nennt
- [Drift zwischen Schema und generiertem `env.py`] → Regeneration bei jedem `load`/`run`; ein Commit, der die Schema ändert, enthält den regenerierten Stand
- [Secret-Scan nur bei vorhandenem Secret wirksam] → akzeptiert; der Hook greift automatisch, sobald die erste `@sensitive`-Variable existiert
- [Hooks in `.git/hooks/` werden nicht synchronisiert] → bewusst einfach; dokumentierte Ein-Zeile im README statt Hook-Manager-Abhängigkeit

## Migration Plan

1. `.env.schema` mit Defaults anlegen, die exakt dem heutigen Verhalten entsprechen (kein Verhaltenssprung)
2. `env.py` generieren und committen; `config.py` umstellen; pytest grün (bestehende Tests prüfen bereits DB-Pfad-Verhalten)
3. README/AGENTS.md-Kommandos auf `varlock run --` umstellen; Hook und Skill installieren
4. Rollback: Revert von Schema + `config.py` – kein Datenbezug, keine Migration nötig

## Open Questions

- Welcher Secret-Provider (Geräteverschlüsselung vs. 1Password-Plugin) für den ersten echten Key des `training-pipeline`-Changes – kann entschieden werden, wenn der Key existiert; die Schema-Struktur ändert sich dadurch nicht
