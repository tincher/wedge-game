# Tasks

## 1. Server: Export-Modul

- [x] 1.1 CSV-Serialisierung im einheitlichen Schema (Spalten/Reihenfolge wie `app-csv-export` design.md Entscheidung 4): Session-Metadaten, Toleranz-Spalten immer gefüllt, `deviation` exakt in Schlag-Einheit, `within_threshold` aus gespeicherter Session-Schwelle (exakter Check, absolut/prozentual), `synced`=yes, Sortierung neueste zuerst. Verify: pytest – Schema, Rohwerttreue, percent/absolute-Entscheidung (Ziel 80/Ist 74: 10 % yes, 5 yd no), RFC-4180-Quoting
- [x] 1.2 Abfragen über die Storage-Schicht: alle Schläge mit Session-Kontext; Einzel-Export per Session-ID. Verify: pytest mit temporärer DB – korrekte Zeilenmengen, unbekannte ID leer

## 2. Server: Endpunkte und Auth

- [x] 2.1 `GET /api/export` und `GET /api/export?session=<id>` in der API-Factory; `text/csv; charset=utf-8`, Content-Disposition-Dateiname; 404 bei unbekannter Session-ID; Header-only bei Session ohne Schläge. Verify: pytest (TestClient) – 200 + CSV, 404, Leerfall
- [x] 2.2 Bearer-Prüfung (wiederverwendet aus sync): ohne/falsches Secret → 401 ohne Daten; fail closed ohne konfiguriertes `WEDGE_SYNC_SECRET`. Verify: pytest – 401-Fälle und fail-closed grün

## 3. App: Server-Export

- [x] 3.1 Export-Service: fetch des Alle-Exports mit Bearer-Secret (15-s-Timeout), Blob-Download mit Dateiname; Fehlerbehandlung (Netz/401/404) mit verständlichen Meldungen. Verify: vitest mit gemocktem fetch – Header korrekt, Download ausgelöst, Fehlerfälle zeigen Meldung
- [x] 3.2 `configView`: Button "Vom Server exportieren", nur sichtbar bei konfiguriertem Sync; verdrahtet in `app.js`. Verify: vitest – Sichtbarkeit an Sync-Konfiguration gekoppelt, Klick löst Export aus

## 4. Verifikation

- [x] 4.1 Server-Suite (`uv run pytest`) und App-Suite (`npm test`) grün. Verify: beide Läufe ohne Fehler
- [x] 4.2 E2E: `app/e2e/server-csv-export.spec.js` (Playwright, `/api/export` via `page.route`-Mocks) gemäß e2e-tests-Spec-DELTA – Button nur bei konfiguriertem Sync sichtbar, Alle-Export mit Bearer-Header als Download, 401- und Offline-Fehlermeldungen. Verify: `npm run test:e2e` grün, inkl. neuer Spec
- [x] 4.3 End-to-End: Session aufzeichnen → syncen → Server-Export laden → mit App-Export derselben Session struktur- und wertvergleichen. Verify: Spalten und Werte identisch; Einzel-Export per API liefert nur diese Session; 401 ohne Secret
