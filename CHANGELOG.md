# Changelog

Alle nennenswerten Änderungen an Wedge Game. Das Format orientiert sich an [Keep a Changelog](https://keepachangelog.com/de/1.1.0/); die Abschnitte folgen den ausgelieferten OpenSpec-Changes mit Archivdatum und Kurz-Hash des Archiv-Commits.

## settings-redesign – 2026-11-28 (`5380fca`)

### Geändert

- Einstellungen als Index mit fünf Gruppenzeilen (Schläger, Einheit und Schwelle, Spracheingabe, Daten, Sync): jede Zeile zeigt ihren gespeicherten Zustand und führt zur Unterseite, Zurück führt zum Index.
- Einheit, Fehlschlag-Schwelle und Spracheingabe speichern per Autosave mit Validierungstor – ein ungültiger Wert bleibt stehen, ohne zu speichern; Sync speichert weiterhin nur explizit und bestätigt in einer Live-Region.
- Schläger: `+ Hinzufügen` und sichtbarer Bearbeiten-Modus („Abbrechen“/„Änderungen speichern“); Löschen ist eine ruhige Zeilenaktion mit Bestätigung, Escape und Rückgängig-Snackbar.
- Bearbeiten eines Schlägers erhält die gespeicherte Einheit und die Rohwerte, statt sie in die Anzeige-Einheit umzuschreiben.

### Behoben

- Schalter sind echte `role="switch"`-Elemente mit `aria-checked`; Kopfzeile, Trefferflächen, Fokus nach Navigation/Speichern und der Löschdialog folgen der Spec.
- Entwürfe überleben Reload und iOS-Tab-Restore auf allen Unterseiten, ohne Entwürfe anderer Screens zu überschreiben; das Sync-Secret wird nie persistiert.

### Build & Deployment

- Build-Stempel (`#build-stamp`) im Einstellungs-Footer und in der Konsole; `scripts/docker-build.sh` stempelt das Web-Image mit `<HEAD> <UTC>`, `app/Dockerfile` verweigert ungestempelte Images (`WEDGE_ALLOW_UNSTAMPED=1` als bewusste Ausnahme).

## Fixes – 2026-11-28

### Behoben

- Einstellungen bleiben während des Sprachmodell-Downloads bedienbar: Der Fortschritt aktualisiert nur die Statuszeile statt das ganze Formular neu aufzubauen (`8681494`).
- Der Anlegen-Button im Schläger-Formular heißt korrekt „Hinzufügen“ (`f04cebc`).
- „Bestätigen“ und „Korrigieren“ flackern auf iOS nicht mehr: Die laufende Session aktualisiert Werte, Countdown und Zähler in place, und die Bestätigungsfarbe bleibt während des Countdowns stabil (`00c2a9e`, `756ea9d`).
- Der Server-URL-Entwurf bleibt bei einem fehlgeschlagenen Verbindungstest und bei jedem Re-Render erhalten (Werte, Fokus, Cursorposition); er überlebt außerdem Reload und iOS-Tab-Restore (`6766c83`, `cfb3d73`).
- Ein Build-Stempel im Einstellungs-Footer und in der Konsole zeigt Git-HEAD und UTC-Build-Zeit, damit ein veralteter PWA-Build sofort auffällt (`63c7575`).

## env-config-encryption-scope – 2026-11-28 (`69fea55`)

### Geändert

- Die Verschlüsselungspflicht der `env-config`-Spec gilt nur noch für den Host-Workflow; für Container-Deployment ist eine plaintext `.env.local` ausdrücklich erlaubt, sofern sie gitignored, read-only gemountet und nie committet wird.
- `.env.schema`-Kommentare trennen Host-Verschlüsselung und Container-Plaintext; `server/src/server/env.py` wurde daraus regeneriert (nur Doku-Strings).
- Keine Laufzeit- oder Deployment-Änderung; Pre-Commit-Scan und Klartextverbot im Repo bleiben unverändert.

## server-csv-export – 2026-11-28 (`642968f`)

### Hinzugefügt

- `GET /api/export` exportiert den gesamten Serverbestand als CSV, `GET /api/export?session=<id>` nur eine Session (unbekannte ID → 404).
- Beide Endpunkte sind per `Authorization: Bearer <WEDGE_SYNC_SECRET>` geschützt und lehnen ohne konfiguriertes Secret jeden Export ab (fail closed).
- Einheitliches 16-Spalten-Schema wie im App-Export; `within_threshold` wird serverseitig aus der gespeicherten Session-Schwelle berechnet.
- Button „Vom Server exportieren“ in den Einstellungen bei konfiguriertem Sync; der Einzel-Export bleibt API-only.

## app-csv-export – 2026-11-28 (`a7d01af`)

### Hinzugefügt

- „CSV exportieren“ in der Session-Zusammenfassung und „Alle exportieren“ in den Einstellungen.
- Eine Zeile pro Schlag, Session-Metadaten pro Zeile wiederholt, self-describing inklusive Toleranzfeldern und `within_threshold`; Rohwerte ohne Umrechnung oder Rundung.
- Vollständig offline aus IndexedDB; Dateinamen `wedge-session-<datum>.csv` bzw. `wedge-all-sessions-<datum>.csv`.

## server-sync – 2026-11-28 (`d7bd4a0`)

### Hinzugefügt

- `POST /api/sync` nimmt Clubs, Sessions und Schläge transaktional an; client-generierte IDs machen Wiederholungen idempotent, ACK-Listen bestätigen die gespeicherten Datensätze.
- Shared Secret `WEDGE_SYNC_SECRET` per Bearer-Prüfung, fail closed; `/api/health` bleibt offen.
- App: Sync standardmäßig aus, Server-URL mit `https://tincher.de` vorbelegt, Verbindungstest, Auto-Sync beim App-Öffnen und Session-Ende.
- Keep-and-Mark nach ACK, Speichermodi `local-first`/`minimal-local` mit 30-Tage-Default; jeder Fehler lässt alle lokalen Daten unverändert.

## docker-deployment – 2026-11-27 (`08910f5`)

### Hinzugefügt

- Zwei-Container-Stack aus Caddy (PWA-Build, `/api/*` same-origin) und FastAPI; SQLite liegt im benannten Volume `wedge-data`.
- Multi-Stage-Images, Konfiguration über plain Umgebungsvariablen, keine Secrets im Image.
- Optionaler varlock-Override mit Validierung beim Start und Log-Redaktion; Cloudflare-ready ohne eigene TLS-Konfiguration.

## session-tolerance – 2026-11-27 (`976763e`)

### Geändert

- Fehlschlag-Schwelle in den Einstellungen konfigurierbar: `absolut` (ganzzahlig) oder `prozentual` (Dezimalwerte, z. B. 7,5 %).
- Das Session-Setup übernimmt den Default und erlaubt eine Abweichung pro Session; die Session speichert Modus, Wert und Einheit unveränderlich.
- Die Statistik prüft die session-eigene Schwelle exakt und ungerundet, inklusive Umrechnung des absoluten Werts in die Session-Einheit.

## varlock-env-config – 2026-11-27 (`6c18dda`)

### Hinzugefügt

- `.env.schema` als einzige Konfigurations-Oberfläche mit Typ, Default, Beschreibung und `@sensitive`, ohne geheime Werte.
- Typisiertes `server/src/server/env.py`; Server, Tests und Skripte starten über `varlock run --`, ungültige Konfiguration scheitert beim Start.
- Verschlüsselte `.env.local` im Host-Workflow, `varlock scan --staged` als Pre-Commit-Leak-Schutz und ein Varlock-Agent-Skill für OpenCode.
