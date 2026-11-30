## 1. Server-Meldungskatalog (englisch-only)

- [x] 1.1 `server/src/server/messages.py` auf einen englischen Katalog vereinfachen: `MESSAGES: dict[str, str]` für die vier bestehenden Meldungen (3× Auth-401, Export-404 parametrisiert), `msg(key, **params)`; `resolve_lang`/`request_lang` und der `de`/`en`-Katalog entfallen. Verify: `varlock run -- uv run --project server python -c "from server.messages import MESSAGES; assert all(isinstance(v, str) and v for v in MESSAGES.values()); print(sorted(MESSAGES))"` läuft durch
- [x] 1.2 `auth.py` und `__init__.py` auf `msg(key)` umstellen; kein Endpunkt liest mehr `Accept-Language`, Statuscodes und Response-Header bleiben identisch. Verify: Bestehende pytest-Suite bleibt grün, neue Tests grün

## 2. Server-Tests

- [x] 2.1 pytest-Tests auf die englische Regel umstellen: für Auth-401 (fehlendes Secret, falsches Schema, falsches Secret, nicht konfiguriert) und Export-404 jeweils `Accept-Language` `de`, `en` und fehlend prüfen; Statuscode, `WWW-Authenticate` und `detail` müssen in allen Fällen identisch und englisch sein. Verify: `varlock run -- uv run --project server pytest` grün
- [x] 2.2 `test_messages.py` auf den englischen Katalog umstellen (kein `de`/`en`-Paar, kein `resolve_lang`; Session-ID bleibt im Text). Verify: `varlock run -- uv run --project server pytest` grün

## 3. Client ohne Sprachheader

- [x] 3.1 `app/src/sync/syncService.js`: `Accept-Language` aus `serverHeaders` entfernen, `acceptLanguage`/`shortLanguage` löschen; Sync-, Health-/Verbindungstest- und Export-Aufrufe bleiben sonst unverändert. Verify: `syncService.test.js` behauptet, dass kein `Accept-Language` gesendet wird; `cd app && npm test` grün
- [x] 3.2 `app/src/export/serverCsvExportService.js` und seine Tests vom Sprachheader entkoppeln (nutzt denselben `serverHeaders`). Verify: `cd app && npm test` grün

## 4. E2E-Smoke und Client-Spec

- [x] 4.1 `app/e2e/deployment.spec.js`: Smoke-Szenario „derselbe 401-Fall, mit und ohne `Accept-Language`" – gleicher Status, gleicher `WWW-Authenticate`-Header, beide Male derselbe englische Text; ohne `E2E_BASE_URL` wie bisher skip. Verify: `cd app && npm run test:e2e` grün (0 failures); der Live-Stack-Lauf bleibt für die Abnahme
- [x] 4.2 Client-Spec `app/e2e/server-csv-export.spec.js` (deutsch gepinnt): fehlgeschlagener Server-Export zeigt englischen Fehlertext ohne deutsches Fehlerfragment. Verify: `cd app && npm run test:e2e` grün

## 5. Dokumentation

- [x] 5.1 README (Server-Abschnitt) und `AGENTS.md` auf die englische Regel umstellen (keine Sprachverhandlung, kein `Accept-Language`, CSV bleibt englisch, deutsche UI zeigt englische Fehler). Verify: Die Doku nennt die Regel und das Non-Goal CSV

## 6. Abnahme

- [ ] 6.1 manueller Rundlauf: UI Deutsch, falsches Secret setzen, Sync auslösen. Verify: Die Fehlermeldung erscheint vollständig englisch, die umgebenden Einstellungstexte deutsch; mit korrektem Secret bleibt der Sync funktional unverändert
