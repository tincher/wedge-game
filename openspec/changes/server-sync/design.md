# Design

## Context

Baut auf `setup-project` (FastAPI-Grundgerüst) und `app-core-game` (IndexedDB mit `syncStatus: "pending"`, `serverUrl` in den Einstellungen) auf. Revision des ursprünglichen Heimnetz-Proposals: Die App wird öffentlich (Cloudflare, siehe `docker-deployment`), Multi-User ist die Richtung, User-Management kommt später. `session-tolerance` liefert Toleranz-Felder pro Session. Siehe proposal.md – Why.

## Goals / Non-Goals

**Goals:**
- Verlustfreier Sync in jedem Pfad: ACK-first-Markierung, keine Sync-Löschung, Cleanup nur nach Server-Kontakt
- Auto-Sync (App-Öffnen, Session-Ende) bei aktiviertem Sync; Default aus
- Öffentlicher Betrieb mit Shared Secret (fail closed); Self-Hosting mit eigener URL
- Lokale Historie bleibt offline-first; Aufbewahrung ist explizites Opt-in

**Non-Goals:**
- User-Management/Per-User-Auth (späterer Change; ersetzt das Shared Secret)
- Download-/Delta-Sync (Server → App), mehrere Geräte
- Verschlüsselung der Nutzdaten (TLS terminiert Cloudflare; Secret schützt den Zugang)

## Decisions

1. **Keep-and-Mark statt Delete-after-ACK.** Nach ACK werden Datensätze als `synced` markiert, nie durch den Sync gelöscht. *Grund:* (a) `session-history` verlangt Offline-Zugriff auf die Historie – Delete-after-ACK verletzt das; (b) App-CSV-Export soll vollständig bleiben; (c) Datenmenge klein. *Alternative:* Delete-after-ACK (Originalproposal) – verworfen.

2. **Aufbewahrung als Einstellung: "local first" (Default) vs. "minimal local".** Frist Default 30 Tage, konfigurierbar, ab Session-Startdatum. Cleanup läuft nur nach erfolgreichem Server-Kontakt (Sync/Verbindungstest) und entfernt nur synced Sessions (+ ihre Schläge) jenseits der Frist. Sync aus → nie Cleanup; unsynced → nie Cleanup. *Grund:* Nutzerwahl zwischen voller Offline-Historie und schlankem Gerät; Sicherheitsinvariante "kein Datenverlust" in jedem Pfad. *Alternative:* feste 30 Tage nicht konfigurierbar – verworfen (Nutzerentscheidung).

3. **Auto-Sync-Trigger: App-Öffnen + Session-Ende, jeweils nur online + konfiguriert.** Snapshot der pending-IDs vor dem Senden; Inflight-Guard; manueller Button bleibt. *Alternative:* nur manuell (Original) – verworfen (Nutzerentscheidung); Hintergrund-Intervalle – nicht gewünscht.

4. **Shared Secret als Auth-Stopgap.** `WEDGE_SYNC_SECRET` als Umgebungsvariable (`@sensitive` in `.env.schema`, siehe `varlock-env-config`); App sendet `Authorization: Bearer`; fail closed ohne konfiguriertes Secret; 401 lässt alle Daten lokal. Dev/Prod unterschiedliche Secrets. *Alternativen:* kein Auth (Original, Heimnetz) – verworfen (öffentlich); sofort User-Management – vertagt (Nutzerentscheidung).

5. **Server-URL immer explizit, Sync Default aus.** Die URL wird mit der öffentlichen Cloudflare-Produktions-URL vorbefüllt (Self-Hoster tragen ihre eigene URL ein, Entwicklung nutzt `tincher.de`, https, Cloudflare-TLS); eine leere URL gilt als "nicht konfiguriert". Es gibt keinen same-origin-Fallback auf `/api` in der App – die Docker/Cloudflare-Instanz wird über ihre volle öffentliche URL angesprochen. Verbindungstest über `GET /api/health`. *Alternative:* leerer Default mit same-origin-`/api`-Fallback – verworfen (Nutzerentscheidung: immer explizite URL, vorgefüllt mit der Cloudflare-URL).

6. **Ein Batch-Endpunkt, Client-IDs als Primärschlüssel** (wie Original): `POST /api/sync` mit `{ clubs, sessions, shots }`, `INSERT OR IGNORE` für sessions/shots, Upsert für clubs; ganzer Batch = eine Transaktion; 422 mit Fehlerliste bei Validierungsfehlern; ACK-Listen aller gespeicherten IDs. Sessions tragen zusätzlich `tolerance_mode`, `tolerance`, `tolerance_unit` (aus `session-tolerance`).

7. **SQLite-Zugriffsschicht als austauschbares Modul** (`sqlite3`-Standardbibliothek, kein ORM; `CREATE TABLE IF NOT EXISTS` beim Start). Schema:
   - `clubs(id TEXT PK, name TEXT, min_distance REAL, max_distance REAL, unit TEXT, updated_at TEXT)`
   - `sessions(id TEXT PK, club_id TEXT, club_name TEXT, mode TEXT, range_min REAL, range_max REAL, unit TEXT, tolerance_mode TEXT, tolerance REAL, tolerance_unit TEXT, started_at TEXT, ended_at TEXT, received_at TEXT)`
   - `shots(id TEXT PK, session_id TEXT, club_id TEXT, club_name TEXT, target_distance REAL, actual_distance REAL, unit TEXT, mode TEXT, created_at TEXT, received_at TEXT)`
   *Alternative:* SQLAlchemy – verworfen (Overhead); Postgres sofort – vertagt (siehe `docker-deployment`, Storage bleibt austauschbar).

8. **App: Sync-Service als reines Modul + dünne UI.** Ablauf: Snapshot pending (clubs → sessions → shots) → fetch mit Bearer + 15-s-Timeout → bei 200: ACKs markieren (`synced`), `lastSync` speichern, danach Cleanup falls "minimal local" → bei allem anderen: Fehlermeldung, nichts ändern. Einstellungen: Toggle, URL, Secret, Speichermodus, Frist, Verbindungstest, Statusanzeige.

## Risks / Trade-offs

- [Öffentlicher Endpunkt, Secret als Stopgap] → fail closed, dev/prod-Trennung, Rate-Limiting später mit User-Management; bis zur öffentlichen Exposition nur lokal/LAN betrieben
- [Race Condition: neuer Schlag während Upload] → Snapshot der pending-IDs; neue Schläge bleiben pending
- [Cleanup trotz ACK theoretisch riskant (Server-Datenverlust nach ACK)] → Cleanup nur bei erfolgreichem Kontakt; "local first" als Default; Server-Persistenz über Volume (`docker-deployment`)
- [Uhrzeiten Client/Server] → fachliche Zeitpunkte vom Client; `received_at` nur technisch; Frist bemessen ab Client-`startedAt`
- [401-Schleife bei falschem Secret] → klare Fehlermeldung mit Hinweis auf URL/Secret; kein Auto-Retry-Loop (nächster Trigger versucht erneut)

## Migration Plan

1. Server: Storage-Schicht + Schema (inkl. Toleranz), Sync-Endpunkt mit Secret-Prüfung
2. App: Sync-Einstellungen (Sync Default aus, URL Default vorgefüllt mit der Cloudflare-URL), Service mit Markierung + Cleanup, Auto-Trigger
3. Tests: pytest (Auth, ACK, Idempotenz), vitest (Markierung, Cleanup-Invarianten, Trigger)
4. End-to-End gegen `tincher.de` (Dev) bzw. lokalen Stack; danach öffentlich via Cloudflare
5. Rollback: Sync ausschalten; lokale Daten bleiben vollständig (keine Migration nötig, da Keep-and-Mark)

## Open Questions

- Konkrete Cloudflare-Infrastruktur (Tunnel, Domain, Access) – vertagt wie in `docker-deployment`; der Sync-Contract (URL + Bearer) ist unabhängig davon
