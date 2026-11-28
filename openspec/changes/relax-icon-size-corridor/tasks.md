# Tasks

## 1. Spec und Schwellen anpassen

- [x] 1.1 Delta-Spec `specs/pwa-home-screen-branding/spec.md` mit den neuen Schwellen (512 ≤ 400 KB, 192 ≤ 80 KB, 180 ≤ 80 KB) und dem korrigierten Offline-Budget (48 MB) schreiben. — Verify: `openspec validate relax-icon-size-corridor --strict` meldet 0 Fehler.
- [x] 1.2 `SIZE_CORRIDOR` und den zugehörigen Kommentar in `app/scripts/generate_icons.py` auf dieselben Schwellen setzen. — Verify: `python3 app/scripts/generate_icons.py --out-dir <tmp>` meldet für `icon-512.png`, `icon-192.png` und `apple-touch-icon.png` jeweils `ok`.
- [x] 1.3 Archivierte Tasks nachziehen: `app-core-game` 5.1 (bestehende Geräte-Evidenz), `pwa-home-screen-icon` 1.4 (Text an implementierte Prüfung angleichen) und 2.3 (Verweis auf den neuen Korridor) abhaken. — Verify: `openspec validate --archived --strict` meldet 0 failed.
- [x] 1.4 Icons unverändert lassen und nachprüfen. — Verify: `git status --short` zeigt keine PNG-Änderung und `ls -l app/public/icon*.png app/public/apple-touch-icon.png` liegt innerhalb der neuen Korridore.

## 2. Abschluss

- [ ] 2.1 Change archivieren (`openspec archive relax-icon-size-corridor`) und Gesamtstand prüfen. — Verify: `openspec validate --archived --strict` meldet 0 failed, der Change liegt unter `openspec/changes/archive/2026-11-28-relax-icon-size-corridor`, und die Main-Spec `pwa-home-screen-branding` enthält die neuen Schwellen.
