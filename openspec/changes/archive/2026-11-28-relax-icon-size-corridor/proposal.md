# Proposal

## Why

The main spec `pwa-home-screen-branding` demands an icon size corridor of ≤ 150 KB (`icon-512.png`) and ≤ 60 KB (`icon-192.png`). The shipped icons lie above it at 371 KB and 63.6 KB, but are verified on the iPhone and fit far below the real Workbox limit of 48 MB per file. Keeping to the corridor costs visible quality (banding in clouds and gradients) without an offline benefit. The contradiction between spec and reality also keeps `openspec validate --archived --strict` red for the archived change `pwa-home-screen-icon`.

## What Changes

- The size corridor in `pwa-home-screen-branding` is raised to realistic regression thresholds: `icon-512.png` ≤ 400 KB, `icon-192.png` ≤ 80 KB, `apple-touch-icon.png` ≤ 80 KB.
- The hard budget named in the requirement is corrected to the actual value `maximumFileSizeToCacheInBytes` = 48 MB per file (previously 8 MB, outdated since the Vosk model).
- The requirement makes clear that the corridor is a regression threshold and not the offline budget.
- `app/scripts/generate_icons.py` uses the same thresholds, so that a run reports all three files as „ok".
- The icons themselves are not regenerated; bytes, look and precache remain unchanged.
- The archived tasks `app-core-game` 5.1, `pwa-home-screen-icon` 1.4 and 2.3 are completed with evidence or brought in line with the implemented check text.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `pwa-home-screen-branding`: the icon size corridor is raised and the named offline budget corrected to 48 MB; the offline requirement itself remains.

## Impact

- **Spec:** `openspec/specs/pwa-home-screen-branding/spec.md` (via delta).
- **Tooling:** `app/scripts/generate_icons.py` (constants and comment).
- **Archive:** `openspec/changes/archive/2026-10-31-app-core-game/tasks.md`, `openspec/changes/archive/2026-11-06-pwa-home-screen-icon/tasks.md`.
- **Not affected:** icon files, manifest, `index.html`, service worker precache, app UI.
- **Out of scope:** icon redesign, palette or compression optimisation, new E2E tests (no browser-visible behaviour changes).
