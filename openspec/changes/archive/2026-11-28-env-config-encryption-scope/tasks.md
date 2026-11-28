# Tasks

## 1. Schema-Kommentare und generiertes Modul

- [x] 1.1 `.env.schema` präzisieren: Header-Regeln trennen Host-Workflow (verschlüsselt via `varlock encrypt`) und Container-Deployment (plaintext, gitignored, read-only); `WEDGE_SYNC_SECRET`-Kommentar entsprechend formulieren. Verify: `grep -n "plaintext\|verschlüssel" .env.schema` zeigt beide Workflows, und `varlock load` validiert die Schema weiterhin fehlerfrei
- [x] 1.2 `server/src/server/env.py` mit `varlock load` aus dem Repo-Root regenerieren und committen. Verify: `git diff` zeigt ausschließlich geänderte Doku-Strings (keine Logikänderung), und `varlock run -- uv run --project server pytest -q` bleibt grün

## 2. Verifikation

- [x] 2.1 Change strikt validieren. Verify: `openspec validate env-config-encryption-scope --strict` meldet 0 Fehler
- [x] 2.2 Server-Suite unter aufgelöster Konfiguration prüfen. Verify: `varlock run -- uv run --project server pytest -q` grün; das generierte Env-Modul lädt ohne Fehler
- [x] 2.3 App-Suite unverändert prüfen. Verify: `cd app && npm test` grün (Tail zeigt 0 failures)
- [x] 2.4 E2E-/CI-Smoke gemäß e2e-tests-Delta: keine neue Playwright-Spec nötig, `app/e2e/env-config.spec.js` und die Helfer `app/e2e/helpers/voiceMocks.js` bleiben unverändert. Verify: `cd app && npm run test:e2e` grün; `git diff --exit-code scripts/git-hooks/pre-commit` bestätigt den unveränderten Pre-Commit-Scan, und der abschließende Commit läuft durch den Hook

## 3. Archivierung

- [x] 3.1 Change archivieren (`openspec archive env-config-encryption-scope`) und Gesamtstand prüfen. Verify: `openspec validate --all --strict` meldet 0 failed, der Change liegt unter `openspec/changes/archive/2026-11-28-env-config-encryption-scope`, und `git status --short` ist clean
