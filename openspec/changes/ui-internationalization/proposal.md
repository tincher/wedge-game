## Why

Die App ist vollständig auf Deutsch hartkodiert: UI-Strings liegen inline in den Views unter `app/src/ui` (rund 11.000 Zeilen), Datums-/Zahlenformate sind fest auf `de-DE` gesetzt, und auch die statische Boot-Shell (`index.html`, `boot.js`, `noscript`) ist deutsch. Nutzer mit englischer Systemsprache sollen die App vollständig in ihrer Sprache bedienen können – offline und ohne Neuladen, mit einem Sprachschalter in den Einstellungen.

## What Changes

- **i18n-Grundlage:** Einführung eines i18n-Moduls auf Basis von `i18next` (nutzerexpresslich als Bibliothek gewählt; die No-Framework-Konvention gilt weiter für die Views selbst). Die Sprachkataloge (Deutsch, Englisch) werden vollständig ins Bundle aufgenommen – kein Netzwerkabruf von Texten, Offline-Verhalten der App bleibt unverändert. Fehlende Schlüssel fallen auf Englisch zurück.
- **Alle sichtbaren UI-Texte** (Screens, Buttons, Hinweise, Status- und Fehlermeldungen, Aria-Labels, `noscript`) werden aus den Katalogen gerendert. Nutzerdaten (Clubnamen, Sessionnamen, erfasste Werte) werden nie übersetzt.
- **Sprachauswahl:** Erster Start folgt der Browsersprache (`de*` → Deutsch, sonst Englisch); die Einstellungen erhalten einen Sprachschalter („Deutsch / English"), der dauerhaft gespeichert wird und die Ermittlung außer Kraft setzt. Bestandsinstallationen bekommen die Browserermittlung genau einmal. Die Sprache wird wie die übrigen Einstellungen mit dem Settings-Payload zum Server gesendet (Push-Sync überschreibt die Geräteauswahl nie).
- **Formate:** Datums-, Zahlen- und Sortierformat folgen der aktiven Sprache (Intl statt festem `de-DE`); Einheiten (yd/m) und gespeicherte Werte bleiben unverändert.
- **Sofortige Umschaltung:** Ein Sprachwechsel wirkt ohne Neuladen auf den aktuellen und alle folgenden Screens; das `lang`-Attribut des Dokuments zieht mit.
- **Boot-Shell:** `boot.js` erhält ein kleines eingebettetes de/en-Wörterbuch (CSP-bedingt weiterhin ein klassisches, dependency-free Skript), statischer Boot-Text, `noscript`-Erklärung und `lang`-Attribut richten sich nach der Browsersprache.

Explizit **nicht** Teil dieses Changes: CSV-Export (bleibt englisch), Sprachfunktion/Vosk-Modelle (Change `voice-multilingual-models`), serverseitige Fehlermeldungen (Change `server-message-localization`), Manifest-/Markenname („Wedge Game" bleibt).

## Capabilities

### New Capabilities

- `internationalization`: Sprachkataloge, Sprachermittlung/-umschaltung, lokalisierte Formate und der Grundsatz „alle sichtbaren Texte sind übersetzt".

### Modified Capabilities

- `settings-screen`: Die Einstellungen erhalten einen Sprachschalter mit Autosave; die Index-Zusammenfassung zeigt die aktive Sprache.
- `app-startup`: Statische Boot-Texte, Watchdog-Fehlerflächen und `noscript` erscheinen je nach Browsersprache in Deutsch oder Englisch.
- `e2e-tests`: Neue i18n-Spec (Umschaltung, Formate, Sprach-Pinning der bestehenden Suite auf Deutsch).

## Impact

- **`app/`**: neue Dateiengruppe `src/i18n/` (i18next-Init, `locales/de.json`, `locales/en.json`), Extraktion der Strings aus `src/ui/*.js`, `src/main.js` und `src/logic/units.js`/Formatstellen; `src/repos/settingsRepo.js` erhält `language`; `public/boot.js` und `index.html` werden bilingual; `package.json` erhält `i18next`.
- **Tests**: Vitest-Tests der Views auf Schlüssel-Parität und Umschalten erweitert; Playwright-Suite um `app/e2e/i18n.spec.js` und deterministisches Sprach-Pinning erweitert.
- **Nicht betroffen**: Sync-Payload-Struktur (nur ein zusätzliches Settings-Feld), Server-Code, `.env.schema`, Docker-Stack, CSV-Export, Voice-Pipeline (bis auf deutsche Strings, die hier nur katalogisiert, aber nicht funktional umgestellt werden).
- **Reihenfolge**: Dieser Change ist Grundlage für `voice-multilingual-models` (Kataloge, Umschaltmechanik) und für das Senden von `Accept-Language` in `server-message-localization`.
