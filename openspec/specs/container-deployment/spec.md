# container-deployment Specification

## Purpose
Stellt App und Server als reproduzierbares Zwei-Container-Deployment bereit: ein öffentlicher Hostname mit same-origin-API-Routing, persistente Datenhaltung und Konfiguration über Umgebungsvariablen – optional mit varlock abgesichert.

## Requirements

### Requirement: Deployment als Zwei-Container-Stack

Das Deployment SHALL aus zwei Containern bestehen: einem Static-Container, der den Produktions-Build der PWA ausliefert, und einem Server-Container mit der FastAPI-Anwendung. Ein einziger Compose-Befehl SHALL beide Container starten. Der Dev-Workflow (`npm run dev`, `uv run uvicorn`) bleibt davon unberührt.

#### Scenario: Stack startet mit einem Befehl

- **WHEN** `docker compose up -d` im Repo-Root ausgeführt wird
- **THEN** laufen beide Container, und die App ist über den konfigurierten Port im Browser erreichbar

### Requirement: Same-Origin-API-Routing

Der Static-Container SHALL die PWA (inkl. Service Worker und Sprachmodelle) ausliefern und Anfragen unter `/api/*` an den Server-Container weiterleiten. App und API SHALL damit unter derselben Origin erreichbar sein; CORS-Konfiguration ist nicht erforderlich.

#### Scenario: Health-Check über die App-Origin

- **WHEN** `GET /api/health` auf dem Port des Static-Containers aufgerufen wird
- **THEN** antwortet der Server mit HTTP 200 und `{"status": "ok"}`, ohne dass eine zweite Origin oder ein CORS-Header nötig ist

#### Scenario: PWA-Auslieferung inklusive Offline-Assets

- **WHEN** die App über den Static-Container geladen wird
- **THEN** werden App-Shell, Service Worker und die geprecachten Sprachmodelle ausgeliefert, sodass die PWA offlinefähig bleibt

### Requirement: Persistente Datenhaltung

Die SQLite-Datenbank SHALL in einem Docker-Volume liegen, auf das `WEDGE_DB_PATH` zeigt. Daten MUST Container-Neustarts und Container-Neuerstellung überstehen. Der Datenbankpfad bleibt über die Umgebungsvariable konfigurierbar.

#### Scenario: Daten überleben Container-Neuerstellung

- **WHEN** Daten in der Datenbank gespeichert werden und der Server-Container danach neu erstellt wird (`docker compose up -d --force-recreate`)
- **THEN** sind die gespeicherten Daten weiterhin vorhanden

### Requirement: Konfiguration über Umgebungsvariablen ohne Secrets im Image

Der Stack SHALL über plain Umgebungsvariablen konfigurierbar sein (u. a. `WEDGE_DB_PATH`, `WEDGE_HOST`, `WEDGE_PORT`). Im Image und in den Compose-Dateien MUST keine geheimen Werte enthalten sein; Self-Hoster SHALL den Stack ohne varlock betreiben können.

#### Scenario: Self-Hosting ohne varlock

- **WHEN** ein Self-Hoster die Umgebungsvariablen über die Compose-Umgebung setzt und `docker compose up -d` ausführt
- **THEN** startet der Stack ohne varlock-Installation und nutzt die gesetzten Werte

#### Scenario: Kein Secret im Image

- **WHEN** die gebauten Images inspiziert werden (Layers, Historie, Dateisystem)
- **THEN** ist kein aufgelöster Secret-Wert enthalten

### Requirement: Optionaler varlock-Modus

Ein Compose-Override SHALL den Server-Container optional über `varlock run --` starten, sodass die Konfiguration beim Start gegen die `.env.schema` validiert und als sensitiv deklarierte Werte in Logs redigiert werden. Ohne Override SHALL der Stack im plain-env-Modus laufen. Das varlock-Binary wird aus einem versionierten offiziellen Image in das Server-Image kopiert; die App-Images enthalten kein varlock.

#### Scenario: Varlock-Modus validiert beim Start

- **WHEN** der Stack mit dem varlock-Override und einer ungültigen Konfiguration gestartet wird
- **THEN** scheitert der Start des Server-Containers mit einer benannten Fehlermeldung, statt mit ungültigen Werten zu laufen

#### Scenario: Redaktion im Varlock-Modus

- **WHEN** der Server im varlock-Modus läuft und einen als sensitiv deklarierten Wert in seine Standardausgabe schreibt
- **THEN** erscheint der Wert redigiert in den Container-Logs

### Requirement: Cloudflare-ready ohne eigene TLS-Konfiguration

Der Stack SHALL genau einen öffentlichen HTTP-Port bereitstellen, hinter dem ein externer TLS-Terminierer (z. B. Cloudflare Tunnel) betrieben werden kann. Der Static-Container SHALL plain HTTP ausliefern und keine automatischen HTTPS-Weiterleitungen erzwingen, damit hinter einem TLS-Terminierer keine Redirect-Loops entstehen. Die TLS-/Tunnel-Konfiguration selbst ist nicht Teil dieses Changes.

#### Scenario: Betrieb hinter einem TLS-Terminierer

- **WHEN** ein externer Proxy TLS terminiert und Anfragen per HTTP an den Static-Container weiterleitet
- **THEN** wird die App ohne HTTPS-Weiterleitung des Containers ausgeliefert, und es entsteht kein Redirect-Loop
