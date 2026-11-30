## Context

Starting point of the icon pipeline:

- `app/public/icon-192.png` (192x192, 4,3 KB) and `app/public/icon-512.png` (512x512, 12 KB) are currently placeholders: dark background `#1a1a1a` with green circle and white "W".
- `app/index.html` references `<link rel="apple-touch-icon" href="/icon-192.png" />`. This tag is the path through which iOS Safari determines the home-screen icon.
- `app/vite.config.js` declares the two icons under `icons` in the `manifest` block, without a `purpose` specification. `theme_color` and `background_color` are set to `#1a1a1a`.
- The source motif `Polished Golf Wedge on Lush Fairway.png` lies in the project root: 1254x1254 px, 1,8 MB, RGB (no alpha). It is currently not versioned (untracked) and is committed to the repo with this change so that the derivation script runs on a fresh clone.

Measurement of the source image (tolerance: a pixel with minimum channel < 240 counts as content; re-measured with Pillow 12.3.0):

```
Source image 1254x1254
+--------------------------------------------------+
|  light border, noisy (253-254), NOT exactly 255  |
|    +--------------------------------------------+  |
|    |  motif bounding box                        |  |
|    |  x: 55..1199   (width  1145)               |  |
|    |  y: 61..1190   (height 1130)               |  |
|    |  center (627.0, 625.5) ≈ image center      |  |
|    |  corners squircle-rounded                  |  |
|    +--------------------------------------------+  |
|  light border (bottom 63 px, otherwise 54-61 px) |
+--------------------------------------------------+
```

Important: row y=1191 is 100 % light border (noise), row y=1190 still ~38 % motif — the bottom edge of the box lies at **y=1190**, not y=1192. The corners of the motif are clearly rounded: in row y=61 the content occupies only 633 px of the 1145 px width, in y=191 already 1060 px.

**Additional finding for the border check:** At the edges of the bounding box itself, 25-99 % of the pixels are "light" (minimum channel >= 240) — that is the motif's own corner rounding and light clouds, not a white frame. A check "share of light pixels at the edges < 1 %" would fail on the correct result. The check must instead test for a **solid white border** (see D1/Risks).

## Goals / Non-Goals

**Goals:**
- The motif appears edge-to-edge as home-screen icon, without light frame and without double corner rounding.
- Icon files in the sizes required by iOS, generated verifiably and reproducibly.
- The derivation is documented comprehensibly so that the icon can be regenerated when the source image changes.

**Non-Goals:**
- No change to the app UI, no background image in the views (the motif is exclusively icon, not screen background).
- No change of the color scheme (`theme_color`, `background_color` remain `#1a1a1a`).
- No new build dependency: the derivation uses the project's existing tools (ImageMagick / Pillow in the environment), no new npm packages.
- No Android launcher icon and no `maskable` icon variant: the app is used exclusively on iOS.
- No adjustment of the font/logo assets (`favicon.svg`, `icon.svg` remain unchanged).

## Decisions

### D1: Border removal via bounding-box crop instead of background keying

**Decision:** The motif is trimmed via a geometric crop to the measured bounding box (x 55..1199, y 61..1190). The coordinates are stored in the script as constants, and the script additionally verifies the box dynamically (see Risks).

**Justification:** The border is a flat, almost white field with only compression noise (253-254 instead of 255). Keying via color distance would be error-prone because the light clouds in the upper image area have similar brightness values and parts of the motif would be removed as well. The geometric crop is deterministic and exactly reproducible.

**Alternatives rejected:**
- *Color keying (threshold/remove white):* would drag clouds and light grass areas along and produce soft, frayed edges.
- *Manual cropping with rounded corners (variant B):* would have left the white frame visible in the icon – explicitly rejected by the user.

### D2: Do not round the corners, motif edge-to-edge up to the icon edge

**Decision:** The corner rounding contained in the motif is not reproduced. The crop delivers a rectangular motif; the corners remain square and are rounded only by the operating system's icon mask.

**Justification:** iOS places its own squircle mask over the icon. A second rounding already contained in the image creates double roundings in the corners – there the motif would be masked away and the white area of the source image visible. Without the built-in rounding the system mask fits cleanly up to the motif edge.

**Concretely:** The crop area (1145 x 1130 px) is minimally not square. So that the motif fills the icon area completely, it is resampled to 1145 x 1145 (vertical stretch by 15 px = 1,3 %, visually imperceptible — the same trade-off as in the Risks chapter). **Do not include padding from the white border:** a crop over y 61..1206 would pull ~14 px of light border at the bottom into the icon (~1,2 % of the edge length) and violate the border check. Then resampling to the target size (192 or 512).

**Alternatives rejected:**
- *Center the motif squarely, leave the white remainder at the bottom:* produces a white stripe at the icon's bottom edge.
- *Round the corners themselves:* double rounding, see above.

### D3: Two icon files – standard and large

**Decision:**

| File | Size | Use |
|---|---|---|
| `app/public/icon-192.png` | 192x192 | `apple-touch-icon` (iOS) + manifest (`any`) |
| `app/public/icon-512.png` | 512x512 | manifest (`any`) + splash/fallback |

**Justification:** For the home-screen icon iOS Safari reads the `apple-touch-icon` tag; the manifest delivers the icon entries for installation and the splash screen. Two sizes cover both paths: the 192 file is the source preferred by iOS for the home-screen icon (iOS scales 180/192 internally), the 512 file ensures sharp display on larger displays and as a fallback.

**Explicitly no `maskable` variant:** The app is used exclusively on iOS. A maskable variant would place the motif shrunk to ~72 % inside a filled frame – on the home screen this would create a black ring around the photo that looks more like an error. For iOS the edge-to-edge motif is wanted.

**Alternatives rejected:**
- *Only one file for all purposes:* either too small for sharp large display or unnecessarily large for the precache.
- *`maskable` variant additionally:* see above; the filled frame worsens the home-screen icon, the benefit is limited to Android launcher and Spotlight edge cases.

### D4: Derivation as a documented, executable script

**Decision:** The derivation is stored as a script (`app/scripts/generate-icons.sh` or `.py`) in the repo that contains the measured crop coordinates as constants and reproducibly generates both PNGs.

**Justification:** The source image lies outside `app/` in the project root and is not a build input. Without a script it is not comprehensible how the icon files came about, and on a change to the motif the coordinates would have to be re-measured. The script documents the measurement from D1 and makes the derivation reproducible. So that the script runs on a fresh clone, the source motif is committed to the repo with this change (1,8 MB binary, not gitignored) and the script references it via a relative path with correct quoting of the space in the file name.

**Note:** The script is deliberately NOT hooked into the Vite build. The build should not depend on ImageMagick/Pillow; the icons are versioned artifacts in the repo. The build therefore also does not abort on a machine without image tools.

### D5: Compression with a quality target instead of a fixed size

**Decision:** The PNGs are generated with `pngquant`/`optipng`-like loss limitation or via Pillow with `optimize=True` and a reduced palette, with the target corridor:

- `icon-512.png` ≤ 150 KB
- `icon-192.png` ≤ 60 KB

**Justification:** Workbox precaches all `**/*.png` (via `globPatterns` in `app/vite.config.js`, including `app/src/assets/hero.png`) — the icons therefore land in the offline precache and must not exceed `maximumFileSizeToCacheInBytes` (8 MB **per file**). The Vosk model under `app/public/models/` is a 46-MB `.zip`, does not fall under `globPatterns` and is served exclusively via `runtimeCaching` (`/models/.*`, CacheFirst) — it burdens neither the precache nor the 8-MB limit. The unoptimized 1254 source image (1,8 MB) must not pass as an icon. The corridor stays well below the limit and is verifiable by measurement.

**Alternatives rejected:**
- *Lossless PNG without optimization:* 512 from the photo is at ~400-600 KB – unnecessary ballast for an icon.
- *JPEG instead of PNG:* PNG is the established standard for icons and supports alpha in case the motif is later used in an overlay context.

## Risks / Trade-offs

- **[Measurement of the border is tolerance-dependent]** → The crop coordinates are stored as fixed, documented constants in the script (x 55..1199, y 61..1190). In addition, the script verifies the box dynamically against the source image (every edge of the box must contain at least 50 % "content" at tolerance 240, every edge 10 px outside the box at most 5 %) and aborts on deviation > 5 px. After the crop the script checks that no **solid white border** is still contained: a pixel counts as solid white if all channels >= 252 AND the channel spread (max-min) <= 3. Only the share of solid-white pixels is decisive — "light" motif pixels (clouds, corner rounding, min channel >= 240) are allowed and account for 25-99 % at the edges. Threshold: share of solid-white pixels at every edge < 1 %, otherwise abort.
- **[Slight vertical stretching of the motif (1130 → 1145 px height)]** → 15 px on 1130 corresponds to ~1,3 % and is visually imperceptible. The alternative would be a non-square motif with transparent edges, which creates visible edges at the icon border.
- **[Icon files are versioned binary artifacts]** → No automatic rebuild when the source image changes. This is intended (no build input), but means that the script must be run manually on a motif change. Documented in the task plan. The source motif itself is committed with this change so that the script remains runnable on a fresh clone.
- **[iOS only adopts the icon after reinstallation]** → iOS caches the home-screen icon at the URL. After deployment the app must be removed from the device and added again, otherwise the old icon remains visible. Is included in the task plan as a manual verification step.
- **[PWA icon cache in the browser]** → Some browsers cache `manifest.webmanifest` longer than the icon files. A hard reload or removing the app from the home screen and adding it again is provided for in the verification step.
- **[No `maskable` icon for iOS 16+ Spotlight]** → In Spotlight search the motif can be overlaid by the round Spotlight icon motif. Deliberately accepted: the goal is the home-screen icon, and the maskable variant would look worse there because of its filled frame.
