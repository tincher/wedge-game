## 1. Server-Meldungskatalog

- [x] 1.1 `server/src/server/messages.py` anlegen: `MESSAGES` (Schlüssel → `{de, en}`) für die vier bestehenden Meldungen (3× Auth-401, Export-404 parametrisiert) und `resolve_lang(accept_language)` (`en*` → `en`, sonst `de`). Verify: `varlock run -- uv run --project server python -c "from server.messages import MESSAGES; assert all({'de','en'} <= v.keys() for v in MESSAGES.values())"` läuft durch
- [x] 1.2 `auth.py` und `__init__.py` auf `msg(key, lang)` umstellen; die Endpunkte lesen den `Accept-Language`-Header über einen gemeinsamen Helper, Statuscodes und Response-Header bleiben identisch. Verify: Bestehende pytest-Suite bleibt grün (nur deutsche Erwartungstexte passen), neue Tests grün

## 2. Server-Tests

- [x] 2.1 pytest-Tests parametrisieren: für Auth-401 (fehlendes Secret, falsches Schema, falsches Secret) und Export-404 jeweils `Accept-Language` `de`, `en`, fehlend mit gleicher Statuscode-Erwartung. Verify: `varlock run -- uv run --project server pytest` grün

## 3. Client-Header

- [x] 3.1 `app/src/sync/syncService.js`: zentralen Request-Helfer um `Accept-Language` (aktive UI-Sprache, Fallback `navigator.language`-Kurzcode) erweitern; Sync-, Health-/Verbindungstest- und Export-Aufrufe nutzen ihn. Verify: `syncService.test.js` behauptet den Header in beiden Sprachen; `cd app && npm test` grün

## 4. E2E-Smoke

- [x] 4.1 `app/e2e/deployment.spec.js` erweitern: Smoke-Szenario „gleicher 401-Fall, unterschiedliche Meldungssprache“ gegen `E2E_BASE_URL` (mit `Accept-Language: en` englischer Text, ohne Header deutscher Text); ohne `E2E_BASE_URL` wie bisher skip. Verify: `E2E_BASE_URL=http://localhost:8080 npx playwright test e2e/deployment.spec.js` grün gegen den gestarteten Stack; `cd app && npm run test:e2e` grün (0 failures)
  - Hinweis: `npm run test:e2e` lief grün (196 passed, 8 skipped, 0 failures). Das neue Szenario lief zusätzlich per `-g` gegen einen lokal gestarteten uvicorn (Playwright meldet 401 mit englischem bzw. deutschem Text). Der volle Lauf der Deployment-Spec gegen den Compose-Stack war in der Agent-Sandbox nicht möglich, weil dort kein `docker compose`-Plugin verfügbar ist; der Stack-Lauf bleibt für die Abnahme.

## 5. Dokumentation

- [x] 5.1 README (Server-Abschnitt) die Sprachregel dokumentieren (Accept-Language, Default de, CSV bleibt englisch). Verify: Die Doku nennt die Regel und das Non-Goal CSV

## 6. Abnahme

- [ ] 6.1 manueller Rundlauf: UI Englisch, falsches Secret setzen, Sync auslösen. Verify: Die Fehlermeldung erscheint vollständig englisch; mit korrektem Secret bleibt der Sync funktional unverändert
