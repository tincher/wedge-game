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
