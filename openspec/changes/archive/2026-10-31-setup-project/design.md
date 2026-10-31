# Design

## Context

Leeres Projektverzeichnis, nur `openspec/` existiert. Zielumgebungen: iPhone (Safari, PWA) für die App; Heimserver (macOS/Linux) unter `http://wedge.internal` ohne Auth für API + Training. Siehe proposal.md – Why.

## Goals / Non-Goals

**Goals:**
- Reproduzierbares Setup mit zwei klar getrennten Teilprojekten (`app/`, `server/`)
- Jeweils ein Kommando zum Starten: App-Dev-Server (`npm run dev`), API-Server (`uv run uvicorn ...`)
- PWA-Grundlage: installierbar, App-Shell offline verfügbar (Precaching)
- Git-Historie ab dem ersten Scaffolding-Schritt

**Non-Goals:**
- Spiellogik, Spracherkennung, Sync-Endpunkte, Trainingslogik (alles Folgepakete)
- CI/CD, Deployment-Automation, Reverse-Proxy-Konfiguration (manuell durch Nutzer)
- Auth jeglicher Art (Heimnetz)

## Decisions

1. **Monorepo (`app/` + `server/`) statt zwei Repos.** Folgepakete greifen übergreifend (Sync-Contract App ↔ Server, Modell-Distribution), gemeinsame Historie vereinfacht das Abarbeiten durch ein kleineres Modell. Alternative getrennte Repos: verworfen (Overhead für Ein-Nutzer-Projekt).

2. **Vite (Vanilla-Template) + vite-plugin-pwa mit generateSW.** Minimaler Bundle ohne Framework; Workbox-Precaching ohne eigenen Service-Worker-Code. Alternative "ganz ohne Build-Tool": verworfen – Manifest/Service-Worker per Hand ist fehleranfällig, und die spätere Whisper-Integration (transformers.js) braucht ohnehin einen Bundler.

3. **Ein uv-Projekt in `server/` mit Paketen `api/` und `training/`.** Das Training braucht DB-Zugriff und kennt die Export-Pfade der API – eine geteilte venv vermeidet Duplikation und hält den Modell-Contract an einem Ort. Alternative uv-Workspace mit zwei Membern: verworfen (zu komplex für diese Projektgröße).

4. **SQLite-Datei unter `server/data/` (gitignored), Pfad per Env `WEDGE_DB_PATH` überschreibbar.** Modelle später unter `server/models/` (ebenfalls gitignored).

5. **Versionen:** Python ≥ 3.11 (`.python-version` im server/-Projekt), Node ≥ 20 LTS (in README dokumentiert).

## Risks / Trade-offs

- iOS-Safari-PWA-Eigenheiten (kein automatischer Install-Prompt, mögliche IndexedDB-Eviction bei langem Nicht-Nutzen) → in README/AGENTS.md dokumentieren; Mitigation (regelmäßiger Sync) ist Inhalt der Folgepakete.
- `generateSW` deckt nicht jedes Caching-Detail ab (z. B. große Whisper-Modell-Dateien später) → bei Bedarf in Folgepaketen auf `injectManifest` wechseln; Setup blockiert das nicht.
- Zwei Toolchains (Node + uv) im Repo → klare Trennung der Verzeichnisse und Kommandos in AGENTS.md, um Verwechslungen zu vermeiden.
