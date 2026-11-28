# Tasks

## 1. CSV-Logik

- [x] 1.1 Modul `logic/csv.js`: RFC-4180-Quoting, Header + Zeilen, Komma/Punkt/ISO/UTF-8. Verify: vitest – Quoting von Komma/Quote/Newline, leere Felder, Dezimalzahlen
- [x] 1.2 Export-Zeilen-Aufbau gemäß Schema (design.md Entscheidung 4): Session-Metadaten, Toleranz-Spalten (immer gefüllt), `deviation` exakt in Schlag-Einheit, `within_threshold` aus session-eigener Schwelle (exakter Check, wiederverwendet aus `session-tolerance`), `synced` yes/no, `shot_nr` nach createdAt. Verify: vitest – Schema-Reihenfolge, Rohwerttreue bei gemischten Einheiten, percent/absolute-Entscheidung (Ziel 80/Ist 74: 10 % yes, 5 yd no)

## 2. Export-Service

- [x] 2.1 `exportSessionCsv(sessionId)`: liest Session + Schläge aus den Repos, erzeugt Datei-Inhalt; Session ohne Schläge → Header-only. Verify: vitest mit fake-indexeddb – korrekte Zeilenanzahl und Inhalte
- [x] 2.2 `exportAllSessionsCsv()`: alle lokalen Sessions (neueste zuerst), kombinierte Datei; keine Sessions → Hinweis statt Datei. Verify: vitest – 3 Sessions/25 Schläge → 25 Zeilen; Leerfall korrekt
- [x] 2.3 Download-Helfer: Blob + Anchor-Click mit Dateinamen `wedge-session-<datum>.csv` / `wedge-all-sessions-<datum>.csv`. Verify: vitest (jsdom) – Blob-Typ text/csv, Download-Attribut gesetzt

## 3. UI

- [x] 3.1 `statsView`: Button "CSV exportieren" (Einzel-Export der angezeigten Session), verdrahtet in `app.js`. Verify: vitest – Button vorhanden, Klick löst Export mit der richtigen Session-ID aus
- [x] 3.2 `configView`: Button "Alle exportieren" im Einstellungs-Bereich, verdrahtet in `app.js`; Hinweis bei keinen Sessions. Verify: vitest – Klick löst Alle-Export aus, Leerfall zeigt Hinweis

## 4. Verifikation

- [x] 4.1 App-Suite grün (`npm test`); Export-Datei in Tabellenkalkulation öffnen (Spalten, Header, Umlaute). Verify: Suite grün; Datei valide
- [x] 4.2 E2E: `app/e2e/csv-export.spec.js` (Playwright) gemäß e2e-tests-Spec-DELTA – Einzel-Export in der Zusammenfassung und Alle-Export in den Einstellungen als Download-Events mit Dateinamen-Muster und CSV-Inhalt (Header + eine Zeile pro Schlag), Offline-Betrieb, Leerfall. Verify: `npm run test:e2e` grün, inkl. neuer Spec
- [x] 4.3 Manueller iPhone-Test: Einzel- und Alle-Export im Flugmodus, Download/Share-Verhalten prüfen. Verify: Dateien kommen vollständig an, Offline-Betrieb funktioniert — User-iPhone-Test 2026-11-28 bestanden
