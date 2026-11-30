# PWA Home-Screen Branding Specification

## Purpose

Controls the branding of the Wedge Game PWA when installed on iOS: the home screen icon should show the golf wedge motif – edge to edge, without double corner rounding and in the sizes expected by iOS.

## Requirements

### Requirement: Home screen icon shows the golf wedge motif

The installed app SHALL appear on the home screen with the motif from `Polished Golf Wedge on Lush Fairway.png` as icon. The icon MUST show the motif edge to edge: the light border around the motif present in the source image must not be visible in the rendered icon.

#### Scenario: No light border in the icon

- **WHEN** the app is installed on an iPhone home screen
- **THEN** the icon shows the golf wedge motif across the entire icon area without a surrounding light frame

#### Scenario: Motif without double corner rounding

- **WHEN** the icon is clipped by the operating system icon mask
- **THEN** the motif reaches into the corners of the icon area, so that no double rounding arises and no white cutout becomes visible at the corners

### Requirement: Provide the icon in the required sizes

The app SHALL provide icon files in the sizes required by iOS: at least 192x192 pixels for the standard installation and 512x512 pixels for the fallback, each as PNG. The image contents of the different sizes MUST show visually the same motif.

#### Scenario: Standard icon for the iOS home screen

- **WHEN** the user adds the app to the home screen via Safari
- **THEN** the page uses the provided 192x192 PNG as home screen icon

#### Scenario: High-resolution icon in the manifest

- **WHEN** the operating system level requests a larger-scale icon
- **THEN** the app manifest provides a 512x512 PNG with the same motif

### Requirement: Icon files small enough for offline operation

The provided icon files SHALL be small enough that they fit into the offline precache together with the rest of the app, without exceeding the existing offline budget of the app (Workbox precache with `maximumFileSizeToCacheInBytes` of 48 MB per file). Specifically, `icon-512.png` SHALL be at most 400 KB, `icon-192.png` at most 80 KB and `apple-touch-icon.png` at most 80 KB in size. The corridor is a regression threshold against unintended bloat of the icons, not the offline budget itself; the hard limit remains 48 MB per file.

#### Scenario: Icon is available offline

- **WHEN** the app is started from the home screen in airplane mode
- **THEN** the app starts fully and the registered icon motif is loaded without network access

#### Scenario: Icon file sizes within the corridor

- **WHEN** the icon files were generated with the derivation script
- **THEN** `icon-512.png` is ≤ 400 KB, `icon-192.png` ≤ 80 KB and `apple-touch-icon.png` ≤ 80 KB, and all three files are contained in the Workbox precache manifest
