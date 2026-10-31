# Design

## Context

Baut auf `setup-project` (FastAPI-Grundgerüst) und `app-core-game` (IndexedDB mit `syncStatus: "pending"`, `serverUrl` in den Einstellungen) auf. Server läuft im Heimnetz unter `http://wedge.internal`, ohne Auth. Siehe proposal.md – Why.

## Goals / Non-Goals

**Goals:**
- Verlustsicherer Upload: ACK-first, dann lokale Löschung – bei jedem Fehler bleibt alles erhalten
- Idempotenter Server (Wiederholungen sind harmlos), damit Retries und Doppel-Uploads nie schaden
- Einfacher Contract, den ein kleines Modell auf beiden Seiten implementieren kann

**Non-Goals:**
- Authentifizierung/Verschlüsselung (Heimnetz; HTTPS überlässt man dem Reverse-Proxy)
- Delta-/Konflikt-Synchronisation (Upload ist Append-Only; es gibt kein Server-zu-App-Update von Schlägen)
- Mehrere Geräte/Nutzer

## Decisions

1. **Ein Batch-Endpunkt, Client-IDs als Primärschlüssel.** `POST /api/sync` mit `{ clubs: [...], sessions: [...], shots: [...] }`. Die App erzeugt IDs bereits lokal (UUID v4, `app-core-game`); der Server nutzt `INSERT OR IGNORE` für sessions/shots und `INSERT OR REPLACE` (Upsert) für clubs. Alternative servergenerierte IDs mit Mapping: verworfen (komplexeres ACK-Protokoll, schlechtere Offline-Erzeugung).

2. **Ganzer Batch = eine Transaktion.** Validierung aller Datensätze vorab; bei Fehler HTTP 422 mit Fehlerliste, nichts gespeichert. Nach erfolgreichem Commit antwortet der Server mit den ACK-Listen aller enthaltenen IDs. Teil-ACKs kommen so serverseitig nicht vor – die App ist trotzdem defensiv und löscht nur IDs, die im ACK stehen.

3. **Clubs werden mitgesynct (denormalisiert + Upsert).** Das Training (Change `training-pipeline`) und spätere Auswertungen brauchen Schläger-Namen/Ranges serverseitig, ohne die App-DB zu kennen. `shots`/`sessions` tragen zusätzlich `clubName` als Momentaufnahme (bleibt historisch korrekt bei Umbenennung).

4. **SQLite-Zugriffsschicht minimal:** `sqlite3` aus der Standardbibliothek (kein ORM), Schema-Migration lite per `CREATE TABLE IF NOT EXISTS` beim Start. Alternative SQLAlchemy: verworfen (überdimensioniert für drei Tabellen).
   Schema:
   - `clubs(id TEXT PK, name TEXT, min_distance REAL, max_distance REAL, unit TEXT, updated_at TEXT)`
   - `sessions(id TEXT PK, club_id TEXT, club_name TEXT, mode TEXT, range_min REAL, range_max REAL, unit TEXT, started_at TEXT, ended_at TEXT, received_at TEXT)`
   - `shots(id TEXT PK, session_id TEXT, club_id TEXT, club_name TEXT, target_distance REAL, actual_distance REAL, unit TEXT, mode TEXT, created_at TEXT, received_at TEXT)`

5. **App: Sync-Service als reines Modul + dünne UI.** Ablauf: pending sammeln (Reihenfolge clubs → sessions → shots) → `fetch` mit 15-s-Timeout (`AbortController`) → bei 200: JSON-ACK auswerten, `shots`/`sessions`/`clubs` nur mit geackten IDs löschen, `lastSync` (Zeitpunkt + Anzahl) in `settings` speichern → bei allem anderen: Fehlermeldung, keine Löschung. Inflight-Guard verhindert Doppel-Uploads; Button währenddessen deaktiviert.

6. **Verbindungstest:** `GET /api/health` mit kurzem Timeout, Ergebnis (erreichbar/Fehler) in den Einstellungen anzeigen. Kein automatischer Hintergrund-Sync – Upload bleibt bewusst manuell ("auf Knopfdruck").

## Risks / Trade-offs

- Race Condition: Upload läuft, während ein neuer Schlag gespeichert wird → Snapshot der pending-IDs vor dem Senden; nur dieser Snapshot wird gesendet und gelöscht, neue Schläge bleiben automatisch `pending`.
- Server gerade nicht erreichbar (Handy außerhalb Heimnetz) → klarer Fehlerhinweis mit Server-URL; Verbindungstest hilft bei der Diagnose.
- HTTP ohne TLS im Heimnetz → akzeptiert (kein Auth, keine sensiblen Inhalte); Reverse-Proxy kann später TLS ergänzen, ohne die App zu ändern.
- Uhrzeiten: Client- und Server-Zeit können auseinanderlaufen → fachliche Zeitpunkte kommen vom Client (`createdAt`, `startedAt`), der Server speichert zusätzlich `received_at` nur als technische Metainformation.
