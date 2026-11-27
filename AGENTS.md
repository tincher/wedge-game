# Agent Guidance: Wedge Game

## Projektübersicht

Wedge Game ist eine offline-first Progressive Web App (PWA) für Golf-Distanztraining auf dem iPhone. Ein Heimserver (macOS/Linux) unter `http://wedge.internal` dient als Sync- und Trainings-Backend. ML-gestützte Ziel-Ansagen sind für spätere Phasen vorgesehen.

## Repo-Layout

```
.
├── app/                    # Vite-PWA (Vanilla-JS, kein Framework)
│   ├── index.html          # App-Shell (lang=de, Viewport, noscript)
│   ├── vite.config.js      # vite-plugin-pwa (generateSW), HTTPS via certs/
│   ├── certs/              # Lokale TLS-Zertifikate (gitignored)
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
- **PWA:** App-Shell wird via `vite-plugin-pwa` geprecached; Offline-Fähigkeit ist Kernanforderung. Das Vosk-Sprachmodell (`app/public/models/*.zip`) wird ebenfalls geprecached, damit Spracheingabe auch außerhalb des Heimnetzes funktioniert (Server nicht erreichbar → Modell aus dem Cache, wie im Flugmodus).
- **E2E-Pflicht bei UI-/App-Changes:** Jeder OpenSpec-Change, der App-UI oder browser-sichtbares Verhalten ändert, MUSS eine `e2e-tests`-Capability deklarieren: Delta-Spec unter `openspec/changes/<change>/specs/e2e-tests/spec.md` (WHEN/THEN-Szenarien im Stil von `openspec/specs/e2e-tests/spec.md`, konkrete Spec-Datei z. B. `app/e2e/sync.spec.js`, Verweis auf `app/e2e/helpers/voiceMocks.js`), Eintrag in `proposal.md` unter New Capabilities und ein Task in `tasks.md`, der die Playwright-Spec schreibt und `cd app && npm run test:e2e` grün verifiziert. Reine Server-/Config-Changes decken E2E als CI-/Smoke-Schritte in derselben Delta-Spec ab. Regeln siehe auch `openspec/config.yaml` (rules).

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

## Zertifikats-Setup (HTTPS-Preview)

Für iPhone-Offline-Tests läuft die Preview über HTTPS (`npm run preview:https`). Vite lädt dabei `app/certs/key.pem` und `app/certs/cert.pem` (siehe `app/vite.config.js`, aktiviert via `HTTPS=true`). Der Ordner `app/certs/` ist gitignored.

Aufbau: Eine eigene lokale CA (`ca-cert.pem`/`ca-key.pem`, CN=Wedge Game Local CA, 10 Jahre gültig) signiert das Server-Zertifikat (`cert.pem`/`key.pem`, CN=wedge.local, 365 Tage gültig). Die SANs stehen in `san.cnf`.

### Zertifikate erzeugen

```bash
cd app/certs

# 1. Lokale CA (einmalig)
openssl genrsa -out ca-key.pem 2048
openssl req -x509 -new -nodes -key ca-key.pem -sha256 -days 3650 \
  -out ca-cert.pem -subj "/CN=Wedge Game Local CA"

# 2. Server-Key und CSR
openssl genrsa -out key.pem 2048
openssl req -new -key key.pem -out csr.pem -subj "/CN=wedge.local"

# 3. san.cnf anpassen (Hostname/LAN-IP des Dev-Rechners!)
#    subjectAltName=DNS:localhost,DNS:wedge.local,DNS:fedora,IP:127.0.0.1,IP:192.168.178.198
#    extendedKeyUsage=serverAuth

# 4. Server-Zertifikat mit der CA signieren
openssl x509 -req -in csr.pem -CA ca-cert.pem -CAkey ca-key.pem -CAcreateserial \
  -out cert.pem -days 365 -sha256 -extfile san.cnf

# 5. CA-Zertifikat für iOS als .cer exportieren
openssl x509 -in ca-cert.pem -outform DER -out ca-cert.cer
```

### CA auf dem iPhone vertrauen

1. `ca-cert.cer` aufs iPhone übertragen (z. B. per AirDrop) und das Profil installieren.
2. **Einstellungen → Allgemein → Info → Zertifikatsvertrauenseinstellungen** → volles Vertrauen für „Wedge Game Local CA“ aktivieren.

Ohne Schritt 2 zeigt Safari trotz installiertem Profil eine Warnung, die den Service-Worker-Betrieb stört.

### Hinweise

- Bei Wechsel der LAN-IP oder des Hostnamens: `san.cnf` anpassen und Schritte 4–5 wiederholen (CA bleibt bestehen).
- Das Server-Zertifikat läuft nach 365 Tagen ab → Schritt 4 wiederholen.

## OpenSpec-Workflow

Planungsartefakte liegen unter `openspec/changes/<change-name>/`. Änderungen werden über OpenSpec-Changes getrackt. Nach Fertigstellung eines Changes wird dieser archiviert (`/opsx-archive`).
