# Proposal

## Why

Greenfield-Projekt: Für die Wedge-Game-PWA (offline-first Golf-Distanztraining auf dem iPhone, Sprachinteraktion, Sync auf Heimserver, später ML-gestützte Ziel-Ansagen) fehlt jegliches Fundament – kein Git-Repository, keine App-/Server-Struktur, kein Build-Setup. Dieses Paket schafft die gemeinsame Basis, auf der alle Folgepakete (`app-core-game`, `voice-input-whisper`, `server-sync`, `training-pipeline`, `model-inference-app`) aufsetzen.

## What Changes

- Git-Repository initialisieren inklusive `.gitignore` (node_modules, dist, .venv, `__pycache__`, DB-Dateien, Modelle, OS-Artefakte)
- Monorepo-Layout festlegen: `app/` (PWA) und `server/` (FastAPI + Trainings-Pipeline)
- `app/`: Vite-Projekt (Vanilla-JS-Template, kein Framework) mit `vite-plugin-pwa`, PWA-Manifest und Service-Worker-Setup (Precaching der App-Shell)
- `server/`: uv-Projekt (Python ≥ 3.11) mit FastAPI + uvicorn, Paketstruktur für `api/` und `training/`, Health-Endpoint, SQLite-Ablageort vorbereiten
- `README.md` (Projektüberblick, Voraussetzungen, Dev-Kommandos) und `AGENTS.md` (Struktur, Konventionen, Kommandos für Coding-Agenten)

## Capabilities

### New Capabilities

Keine – reines Projekt-Setup/Tooling ohne spec-level Verhalten des Systems. Der Change setzt daher `skip_specs: true` in `.openspec.yaml`.

### Modified Capabilities

Keine.

## Impact

- Legt die komplette Repo-Struktur fest; alle Folge-Changes bauen darauf auf
- Neue externe Abhängigkeiten: Node.js ≥ 20 (für `app/`), uv (für `server/`), Vite, vite-plugin-pwa, FastAPI, uvicorn
- Kein bestehender Code betroffen (Greenfield)
