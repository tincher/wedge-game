# Agent Guidance: Wedge Game

## Projektübersicht

Wedge Game ist eine offline-first Progressive Web App (PWA) für Golf-Distanztraining auf dem iPhone. Ein Heimserver (macOS/Linux) unter `http://wedge.internal` dient als Sync- und Trainings-Backend. ML-gestützte Ziel-Ansagen sind für spätere Phasen vorgesehen.

## Repo-Layout

```
.
├── app/                    # Vite-PWA (Vanilla-JS, kein Framework)
│   ├── index.html          # App-Shell (lang=de, Viewport, noscript)
│   ├── vite.config.js      # vite-plugin-pwa (generateSW)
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

- **App:** Kein JS-Framework in `app/`. Vanilla-JS mit Vite.
- **Server:** Python ausschließlich via `uv`. Kein manuelles `pip install` oder systemweite Python-Pakete.
- **Datenbank:** Pfad über `WEDGE_DB_PATH` überschreibbar; Default ist `server/data/wedge.db`.
- **Commits:** Klein und fokussiert. Ein Commit pro inhaltlichem Schritt.
- **PWA:** App-Shell wird via `vite-plugin-pwa` geprecached; Offline-Fähigkeit ist Kernanforderung.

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

# Server
cd server && uv sync
cd server && uv run uvicorn server.api:create_app --factory --host 127.0.0.1 --port 8000
cd server && uv run python -c "from server.api import create_app; print(create_app().title)"
```

## OpenSpec-Workflow

Planungsartefakte liegen unter `openspec/changes/<change-name>/`. Änderungen werden über OpenSpec-Changes getrackt. Nach Fertigstellung eines Changes wird dieser archiviert (`/opsx-archive`).
