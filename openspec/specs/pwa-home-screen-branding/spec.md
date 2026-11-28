# PWA Home-Screen Branding Specification

## Purpose

Steuert das Branding der Wedge Game PWA bei der Installation auf iOS: Das Home-Screen-Icon soll das Golf-Wedge-Motiv zeigen – randlos, ohne doppelte Eckenrundung und in den von iOS erwarteten Größen.

## Requirements

### Requirement: Home-Screen-Icon zeigt das Golf-Wedge-Motiv

Die installierte App SHALL auf dem Home-Screen mit dem Motiv aus `Polished Golf Wedge on Lush Fairway.png` als Icon erscheinen. Das Icon MUST das Motiv randlos zeigen: Der im Quellbild vorhandene helle Rand um das Motiv darf im gerenderten Icon nicht sichtbar sein.

#### Scenario: Kein heller Rand im Icon

- **WHEN** die App auf dem Home-Screen eines iPhones installiert ist
- **THEN** zeigt das Icon das Golf-Wedge-Motiv über die gesamte Icon-Fläche ohne umgebenden hellen Rahmen

#### Scenario: Motiv ohne doppelte Eckenrundung

- **WHEN** das Icon von der Betriebssystem-Icon-Maske zugeschnitten wird
- **THEN** reicht das Motiv bis in die Ecken der Icon-Fläche, sodass keine doppelte Abrundung entsteht und an den Ecken kein weißer Ausschnitt sichtbar wird

### Requirement: Icon in den geforderten Größen bereitstellen

Die App SHALL Icon-Dateien in den von iOS geforderten Größen bereitstellen: mindestens 192x192 Pixel für die Standard-Installation und 512x512 Pixel für den Fallback, jeweils als PNG. Die Bildinhalte der unterschiedlichen Größen MUSS visuell dasselbe Motiv zeigen.

#### Scenario: Standard-Icon für iOS-Home-Screen

- **WHEN** der Nutzer die App über Safari zum Home-Screen hinzufügt
- **THEN** verwendet die Seite das bereitgestellte 192x192-PNG als Home-Screen-Icon

#### Scenario: Hochauflösendes Icon im Manifest

- **WHEN** die Betriebssystem-Ebene ein Larger-Scale-Icon anfordert
- **THEN** liefert das App-Manifest ein 512x512-PNG mit demselben Motiv bereit

### Requirement: Icon-Dateien für den Offline-Betrieb ausreichend klein

Die bereitgestellten Icon-Dateien SHALL so groß sein, dass sie gemeinsam mit der restlichen App im Offline-Precache untergebracht werden, ohne das bestehende Offline-Budget der App (Workbox-Precache mit `maximumFileSizeToCacheInBytes` von 48 MB pro Datei) zu überschreiten. Konkret SHALL `icon-512.png` höchstens 400 KB, `icon-192.png` höchstens 80 KB und `apple-touch-icon.png` höchstens 80 KB gross sein. Der Korridor ist eine Regressionsschwelle gegen unbeabsichtigtes Aufblähen der Icons, nicht das Offline-Budget selbst; das harte Limit bleibt 48 MB pro Datei.

#### Scenario: Icon ist offline verfügbar

- **WHEN** die App im Flugmodus aus dem Home-Screen gestartet wird
- **THEN** startet die App vollständig und das registrierte Icon-Motiv wird ohne Netzwerkzugriff geladen

#### Scenario: Icon-Dateigrössen im Korridor

- **WHEN** die Icon-Dateien mit dem Ableitungsskript erzeugt wurden
- **THEN** ist `icon-512.png` ≤ 400 KB, `icon-192.png` ≤ 80 KB und `apple-touch-icon.png` ≤ 80 KB, und alle drei Dateien sind im Workbox-Precache-Manifest enthalten
