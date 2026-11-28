# Proposal

## Why

Die Main-Spec `pwa-home-screen-branding` verlangt einen Icon-Größenkorridor von ≤ 150 KB (`icon-512.png`) und ≤ 60 KB (`icon-192.png`). Die ausgelieferten Icons liegen mit 371 KB und 63,6 KB darüber, sind aber auf dem iPhone verifiziert und passen weit unter das echte Workbox-Limit von 48 MB pro Datei. Den Korridor einzuhalten kostet sichtbare Qualität (Banding in Wolken und Verlauf), ohne Offline-Vorteil. Der Widerspruch zwischen Spec und Realität hält außerdem `openspec validate --archived --strict` für den archivierten Change `pwa-home-screen-icon` rot.

## What Changes

- Der Größenkorridor in `pwa-home-screen-branding` wird auf realistische Regressionsschwellen angehoben: `icon-512.png` ≤ 400 KB, `icon-192.png` ≤ 80 KB, `apple-touch-icon.png` ≤ 80 KB.
- Das im Requirement genannte harte Budget wird auf den tatsächlichen Wert `maximumFileSizeToCacheInBytes` = 48 MB pro Datei korrigiert (vorher 8 MB, veraltet seit dem Vosk-Modell).
- Das Requirement stellt klar, dass der Korridor eine Regressionsschwelle ist und nicht das Offline-Budget.
- `app/scripts/generate_icons.py` verwendet dieselben Schwellen, damit ein Lauf alle drei Dateien als „ok" meldet.
- Die Icons selbst werden nicht neu erzeugt; Bytes, Optik und Precache bleiben unverändert.
- Die archivierten Tasks `app-core-game` 5.1, `pwa-home-screen-icon` 1.4 und 2.3 werden mit Nachweis bzw. an den implementierten Prüftext angeglichen abgeschlossen.

## Capabilities

### New Capabilities

Keine.

### Modified Capabilities

- `pwa-home-screen-branding`: Der Icon-Größenkorridor wird angehoben und das genannte Offline-Budget auf 48 MB korrigiert; die Offline-Anforderung selbst bleibt.

## Impact

- **Spec:** `openspec/specs/pwa-home-screen-branding/spec.md` (über Delta).
- **Tooling:** `app/scripts/generate_icons.py` (Konstanten und Kommentar).
- **Archiv:** `openspec/changes/archive/2026-10-31-app-core-game/tasks.md`, `openspec/changes/archive/2026-11-06-pwa-home-screen-icon/tasks.md`.
- **Nicht betroffen:** Icon-Dateien, Manifest, `index.html`, Service-Worker-Precache, App-UI.
- **Out of scope:** Icon-Redesign, Paletten- oder Kompressionsoptimierung, neue E2E-Tests (kein browser-sichtbares Verhalten ändert sich).
