# Tasks

## 1. Adjust spec and thresholds

- [x] 1.1 Write the delta spec `specs/pwa-home-screen-branding/spec.md` with the new thresholds (512 ≤ 400 KB, 192 ≤ 80 KB, 180 ≤ 80 KB) and the corrected offline budget (48 MB). — Verify: `openspec validate relax-icon-size-corridor --strict` reports 0 errors.
- [x] 1.2 Set `SIZE_CORRIDOR` and the associated comment in `app/scripts/generate_icons.py` to the same thresholds. — Verify: `python3 app/scripts/generate_icons.py --out-dir <tmp>` reports `ok` for `icon-512.png`, `icon-192.png` and `apple-touch-icon.png` each.
- [x] 1.3 Catch up the archived tasks: tick off `app-core-game` 5.1 (existing device evidence), `pwa-home-screen-icon` 1.4 (bring the text in line with the implemented check) and 2.3 (reference to the new corridor). — Verify: `openspec validate --archived --strict` reports 0 failed.
- [x] 1.4 Leave the icons unchanged and re-check. — Verify: `git status --short` shows no PNG change and `ls -l app/public/icon*.png app/public/apple-touch-icon.png` lies within the new corridors.

## 2. Wrap-up

- [x] 2.1 Archive the change (`openspec archive relax-icon-size-corridor`) and check the overall state. — Verify: `openspec validate --archived --strict` reports 0 failed, the change lies under `openspec/changes/archive/2026-11-28-relax-icon-size-corridor`, and the main spec `pwa-home-screen-branding` contains the new thresholds.
