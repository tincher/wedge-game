# Tasks

## 1. Git & Basis

- [x] 1.1 `git init` ausführen und `.gitignore` mit Einträgen für `node_modules/`, `dist/`, `.venv/`, `__pycache__/`, `*.pyc`, `server/data/`, `server/models/`, `.DS_Store` anlegen. Verify: `git status` läuft fehlerfrei, `git check-ignore node_modules server/data` greift
- [x] 1.2 Ersten Commit `chore: initial project setup` erstellen. Verify: `git log --oneline` zeigt genau diesen Commit

## 2. App-Scaffold (app/)

- [x] 2.1 Vite-Projekt mit Vanilla-Template in `app/` anlegen (`npm create vite@latest app -- --template vanilla`). Verify: `npm install && npm run dev` startet und ist im Browser erreichbar
- [x] 2.2 `vite-plugin-pwa` installieren und in `vite.config.js` konfigurieren: `generateSW`-Strategie, Manifest (Name "Wedge Game", `display: standalone`, Theme-Farbe, Icon-Platzhalter 192/512). Verify: `npm run build` erzeugt `dist/` mit `sw.js` und `manifest.webmanifest`
- [x] 2.3 `index.html` als App-Shell aufräumen: Container-Element für Views, `lang="de"`, Viewport-Meta, noscript-Hinweis. Verify: `npm run build && npm run preview` zeigt die Shell
- [x] 2.4 App in Safari auf dem iPhone per "Zum Home-Bildschirm" installieren und einmal offline (Flugmodus) öffnen. Verify: App-Shell lädt ohne Netzwerk

## 3. Server-Scaffold (server/)

- [x] 3.1 uv-Projekt in `server/` anlegen (`uv init --package`), Python ≥ 3.11 pinnen (`.python-version`). Verify: `uv sync` läuft fehlerfrei
- [x] 3.2 Dependencies hinzufügen: `uv add fastapi "uvicorn[standard]"`. Verify: `uv lock` aktualisiert, `uv sync` ok
- [x] 3.3 Paketstruktur anlegen: `src/<package>/api/` (FastAPI App-Factory) und `src/<package>/training/` (leeres Paket mit kurzer README-Datei als Platzhalter). Verify: `uv run python -c "from <package>.api import create_app"` ohne Fehler
- [x] 3.4 Health-Endpoint `GET /api/health` → `{"status": "ok"}` implementieren. Verify: Server via `uv run uvicorn ... --factory` starten, `curl http://localhost:8000/api/health` liefert 200 mit dem JSON
- [x] 3.5 Verzeichnisse `server/data/` und `server/models/` anlegen (mit `.gitkeep`), Datenbankpfad-Konvention `WEDGE_DB_PATH` (Default `server/data/wedge.db`) in der API-Konfiguration verdrahten. Verify: Env-Override per kleinem Python-Aufruf lesbar

## 4. Dokumentation

- [x] 4.1 `README.md` im Root: Projektüberblick (Wedge-Game, Offline-PWA + Heimserver), Voraussetzungen (Node ≥ 20, uv), Dev-Kommandos für `app/` und `server/`. Verify: jedes dokumentierte Kommando einmal ausgeführt
- [x] 4.2 `AGENTS.md` im Root: Repo-Layout, Konventionen (kein Framework in app/, Python ausschließlich via uv, Commits klein), OpenSpec-Workflow-Hinweis. Verify: Datei liegt im Root und beschreibt die tatsächliche Struktur

## Workflow follow-up

- Nach Abschluss aller Tasks: Change archivieren (`/opsx-archive`) und Ergebnis verifizieren.
