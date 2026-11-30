# PWA Home-Screen Branding Specification

## MODIFIED Requirements

### Requirement: Icon files small enough for offline operation

The provided icon files SHALL be sized so that, together with the rest of the app, they fit into the offline precache without exceeding the existing offline budget of the app (Workbox precache with `maximumFileSizeToCacheInBytes` of 48 MB per file). Concretely, `icon-512.png` SHALL be at most 400 KB, `icon-192.png` at most 80 KB and `apple-touch-icon.png` at most 80 KB. The corridor is a regression threshold against unintended bloat of the icons, not the offline budget itself; the hard limit remains 48 MB per file.

#### Scenario: Icon is available offline

- **WHEN** the app is started from the home screen in airplane mode
- **THEN** the app starts completely and the registered icon motif is loaded without network access

#### Scenario: Icon file sizes within the corridor

- **WHEN** the icon files were created with the derivation script
- **THEN** `icon-512.png` is ≤ 400 KB, `icon-192.png` ≤ 80 KB and `apple-touch-icon.png` ≤ 80 KB, and all three files are contained in the Workbox precache manifest
