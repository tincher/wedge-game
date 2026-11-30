## Purpose

Controls the branding of the Wedge Game PWA when installed on iOS: the home-screen icon should show the golf wedge motif – edge-to-edge, without double corner rounding and in the sizes expected by iOS.

## ADDED Requirements

### Requirement: Home-screen icon shows the golf wedge motif

The installed app SHALL appear on the home screen with the motif from `Polished Golf Wedge on Lush Fairway.png` as icon. The icon MUST show the motif edge-to-edge: the light border around the motif present in the source image must not be visible in the rendered icon.

#### Scenario: No light border in the icon

- **WHEN** the app is installed on an iPhone's home screen
- **THEN** the icon shows the golf wedge motif across the entire icon area without a surrounding light frame

#### Scenario: Motif without double corner rounding

- **WHEN** the icon is trimmed by the operating system's icon mask
- **THEN** the motif extends into the corners of the icon area so that no double rounding arises and no white cut-out becomes visible at the corners

### Requirement: Provide the icon in the required sizes

The app SHALL provide icon files in the sizes required by iOS: at least 192x192 pixels for the standard installation and 512x512 pixels for the fallback, each as PNG. The image contents of the different sizes MUST show visually the same motif.

#### Scenario: Standard icon for the iOS home screen

- **WHEN** the user adds the app to the home screen via Safari
- **THEN** the page uses the provided 192x192 PNG as home-screen icon

#### Scenario: High-resolution icon in the manifest

- **WHEN** the operating system level requests a larger-scale icon
- **THEN** the app manifest provides a 512x512 PNG with the same motif

### Requirement: Icon files small enough for offline operation

The provided icon files SHALL be small enough to be accommodated together with the rest of the app in the offline precache without exceeding the app's existing offline budget (Workbox precache with `maximumFileSizeToCacheInBytes` of 8 MB per file). Concretely, `icon-512.png` SHALL be at most 150 KB and `icon-192.png` at most 60 KB.

#### Scenario: Icon is available offline

- **WHEN** the app is started from the home screen in airplane mode
- **THEN** the app starts completely and the registered icon motif is loaded without network access

#### Scenario: Icon file sizes within the corridor

- **WHEN** the icon files have been generated with the derivation script
- **THEN** `icon-512.png` is ≤ 150 KB and `icon-192.png` is ≤ 60 KB, and both files are contained in the Workbox precache manifest
