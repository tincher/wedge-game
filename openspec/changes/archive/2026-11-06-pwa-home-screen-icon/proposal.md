## Why

The Wedge Game PWA appears on the iPhone home screen with a generic placeholder icon (dark background, green circle, white "W" letter). The existing motif `Polished Golf Wedge on Lush Fairway.png` in the project root shows a golf wedge on a green fairway and is composed as an icon motif (sharp on the wedge, blurred background). It should replace the app's home-screen icon so that the app is recognizable when started from the home screen.

The motif exists as a square 1254x1254 PNG with a light border (left/right/top 54-61 px each, bottom 63 px) and already rounded corners. This border and the double corner rounding (motif rounding plus iOS squircle mask) would become visible as a white frame or as cut-off corners in the icon and must be removed when generating the icon files.

## What Changes

- Generate a new home-screen icon from the existing motif `Polished Golf Wedge on Lush Fairway.png`:
  - Remove the light border (crop to the motif bounding box x 55..1199, y 61..1190, then resample to square 1145x1145).
  - Do not adopt the corner rounding contained in the motif: the motif is stretched edge-to-edge up to the icon edge so that the icon mask applied by iOS fits cleanly over the corners.
  - Derivation as a reproducible script `app/scripts/generate_icons.py` (Pillow) that contains the measured crop coordinates as constants and references the source motif in the project root (versioned with this change).
  - Output as `app/public/icon-192.png` and `app/public/icon-512.png`.
- Switch `apple-touch-icon` in `app/index.html` to the new 192 image (this tag determines the home-screen icon on iOS Safari).
- Declare the manifest icons in `app/vite.config.js` with `purpose: 'any'`.
- Dimension and compress the icon files so that they can be precached without unnecessarily burdening the app's offline size.

**Out of Scope:** Android launcher icon, `maskable` icon variant and optimization for adaptive icon masks. The app is used exclusively on iOS as a home-screen PWA.

**Non-BREAKING**: The app start, the core functionality and the existing specs for training session, voice input, statistics and configuration remain unchanged. This concerns branding/metadata of the PWA installation, not runtime behavior.

## Capabilities

### New Capabilities
- `pwa-home-screen-branding`: The PWA must appear on the iOS home screen with the golf wedge motif as icon – without a light border, without double corner rounding, in the sizes expected by iOS.

### Modified Capabilities
<!-- None. Existing capabilities describe runtime behavior of the app
     (sessions, shots, voice, stats, configuration); this change touches
     only installation metadata. -->

## Impact

- **New:** `app/public/icon-192.png`, `app/public/icon-512.png` (replace the previous placeholder files with identical names), `app/scripts/generate_icons.py`.
- **Changed:** `app/vite.config.js` (add `purpose: 'any'` to `manifest.icons`). `app/index.html` remains unchanged — the existing `apple-touch-icon` tag already points to `/icon-192.png`.
- **Source file:** `Polished Golf Wedge on Lush Fairway.png` (1,8 MB, 1254x1254) in the project root is committed to the repo with this change (previously untracked) so that the derivation script runs on a fresh clone; the image itself remains unchanged in content.
- **Affected by offline/build:** The icon PNGs fall under the Workbox `globPatterns` (`**/*.png`) and are precached. The Vosk model under `app/public/models/` is a `.zip` and does not fall under it (runtimeCaching). The 8-MB limit (`maximumFileSizeToCacheInBytes`) applies per file — the icon corridors (512 ≤ 150 KB, 192 ≤ 60 KB) are far below it.
- **Not affected:** All UI views, the styling (`app/src/style.css`), database and sync logic, E2E tests of the training flows.
