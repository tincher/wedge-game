# Design

## Context

Baut auf der `server-sync`-Revision auf: SQLite mit `clubs`/`sessions`/`shots` (inkl. Toleranz-Feldern der Session), Shared-Secret-Auth (`WEDGE_SYNC_SECRET`, Bearer, fail closed), Storage-Schicht. Der App-Export (`app-csv-export`) definiert das einheitliche Schema. Siehe proposal.md – Why.

## Goals / Non-Goals

**Goals:**
- Vollständiger, secret-geschützter Export des Server-Bestands (Alle + Einzel per API)
- Identisches Schema und identische Treffer-Entscheidungen wie der App-Export
- App-Button für den Alle-Export bei konfiguriertem Sync

**Non-Goals:**
- App-UI für den Server-Einzel-Export (API-only; Sessions jenseits der Aufbewahrungsfrist sind in der App nicht browsbar)
- Threshold-Query-Parameter (die Session-Schwelle ist gespeichert und wird mitgesynct – kein Bedarf)
- Multi-User-Scoping (kommt mit User-Management; heute: ein Bestand, ein Secret)

## Decisions

1. **Einheitliches Schema, serverseitig berechnet.** Dieselben Spalten wie `app-csv-export` (design.md dort, Entscheidung 4); `within_threshold` wird aus der gespeicherten Session-Toleranz berechnet (exakter Check, absolut/prozentual). *Vorgeschichte:* Ursprünglich war ein Roh-Export ohne abgeleitete Spalten geplant (Option C), weil der Server die Schwelle nicht kannte; mit den session-eigenen, mitgesyncten Toleranz-Feldern wurde diese Entscheidung zurückgenommen – der Server exportiert jetzt alles inkl. Session-Settings. `synced` ist serverseitig immer `yes`.

2. **Endpunkt-Form:** `GET /api/export` (Alle) und `GET /api/export?session=<id>` (Einzel, 404 bei unbekannter ID). CSV als `text/csv; charset=utf-8` mit `Content-Disposition`-Dateiname. In-Memory-Erzeugung (Datenmenge klein); Streaming kann später ergänzt werden, ohne den Contract zu ändern.

3. **Auth wiederverwendet:** dieselbe Bearer-Prüfung wie `POST /api/sync` (Shared Secret, fail closed bei fehlendem `WEDGE_SYNC_SECRET`). Keine separate Export-Konfiguration.

4. **App-Download über fetch + Blob.** Ein plain Link/Download kann keinen Authorization-Header senden; die App fetcht mit Bearer-Header, erzeugt einen Blob und lädt ihn herunter (wie App-Export). Fehler (Netz, 401, 404) → verständliche Meldung. Button nur bei konfiguriertem Sync sichtbar.

5. **Sortierung:** Sessions neueste zuerst, Schläge nach `createdAt`/`shot_nr` – konsistent mit App-Export und `session-history`.

## Risks / Trade-offs

- [Öffentlicher Endpunkt gibt bei Secret-Leak den Bestand preis] → Secret ist stopgap bis User-Management; dev/prod unterschiedliche Secrets; fail closed
- [Schema-Drift App/Server] → beide Changes referenzieren dieselbe Spalten-Definition; Strukturgleichheits-Test als Verifikation
- [Großer Bestand irgendwann] → In-Memory heute unkritisch; Streaming ohne Contract-Änderung nachrüstbar
- [404 vs. leere Datei bei Einzel-Export] → 404 bei unbekannter ID, Header-only bei bekannter Session ohne Schläge (konsistent mit App-Export)

## Migration Plan

1. Server: Export-Modul + Endpunkte + Auth-Tests (pytest)
2. App: Service + Button + Fehlerbehandlung (vitest)
3. End-to-End: Sync → Export → Strukturvergleich mit App-Export
4. Rollback: Endpunkte/Button entfernen; keine Datenänderung
