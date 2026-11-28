# PWA Home-Screen Branding Specification

## MODIFIED Requirements

### Requirement: Icon-Dateien für den Offline-Betrieb ausreichend klein

Die bereitgestellten Icon-Dateien SHALL so groß sein, dass sie gemeinsam mit der restlichen App im Offline-Precache untergebracht werden, ohne das bestehende Offline-Budget der App (Workbox-Precache mit `maximumFileSizeToCacheInBytes` von 48 MB pro Datei) zu überschreiten. Konkret SHALL `icon-512.png` höchstens 400 KB, `icon-192.png` höchstens 80 KB und `apple-touch-icon.png` höchstens 80 KB gross sein. Der Korridor ist eine Regressionsschwelle gegen unbeabsichtigtes Aufblähen der Icons, nicht das Offline-Budget selbst; das harte Limit bleibt 48 MB pro Datei.

#### Scenario: Icon ist offline verfügbar

- **WHEN** die App im Flugmodus aus dem Home-Screen gestartet wird
- **THEN** startet die App vollständig und das registrierte Icon-Motiv wird ohne Netzwerkzugriff geladen

#### Scenario: Icon-Dateigrössen im Korridor

- **WHEN** die Icon-Dateien mit dem Ableitungsskript erzeugt wurden
- **THEN** ist `icon-512.png` ≤ 400 KB, `icon-192.png` ≤ 80 KB und `apple-touch-icon.png` ≤ 80 KB, und alle drei Dateien sind im Workbox-Precache-Manifest enthalten
