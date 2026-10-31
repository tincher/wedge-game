# Wedge Game

Offline-first Golf-Distanztraining für das iPhone, mit Spracheingabe, Synchronisation auf einen Heimserver und später ML-gestützten Ziel-Ansagen.

Das Projekt ist als Monorepo aufgebaut:

- `app/` – Progressive Web App (PWA) mit Vite (Vanilla-JS)
- `server/` – FastAPI-Backend und Trainings-Pipeline (Python via uv)

## Voraussetzungen

- Node.js ≥ 20
- [uv](https://docs.astral.sh/uv/) (Python-Package-Manager)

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

Für einen lokalen Test mit selbstsigniertem Zertifikat:

```bash
cd app
npm run preview:https -- --host 0.0.0.0 --port 4173
```

Dann im iPhone-Safari die HTTPS-Netzwerkadresse öffnen (z. B. `https://192.168.178.116:4173/`). Vor dem ersten Laden erscheint ein Zertifikats-Warnhinweis – für einen vollständig reibungslosen Offline-Betrieb empfiehlt sich ein vertrauenswürdiges Zertifikat, z. B. mit [mkcert](https://github.com/FiloSottile/mkcert).

Sobald die App einmal geladen wurde, installiert der Service-Worker alle Assets. Danach funktioniert sie im Flugmodus und nach App-Neustart.

### Server

```bash
cd server
uv sync
uv run uvicorn server.api:create_app --factory --host 127.0.0.1 --port 8000
```

Der API-Server läuft unter http://localhost:8000/. Der Health-Check ist unter `/api/health` erreichbar.

## Projektstruktur

- `app/` – Vite-PWA mit Service-Worker und Manifest
- `server/src/server/api/` – FastAPI-App-Factory und Endpunkte
- `server/src/server/training/` – Platzhalter für die ML-Trainings-Pipeline
- `server/data/` – SQLite-Datenbank (gitignored, außer `.gitkeep`)
- `server/models/` – ML-Modelle (gitignored, außer `.gitkeep`)

## Konventionen

- In `app/` wird bewusst kein JS-Framework verwendet.
- Python-Abhängigkeiten werden ausschließlich über `uv` verwaltet.
- Commits sind klein und fokussiert.
