## Why

Die App ist vollständig auf Deutsch hartkodiert: UI-Strings liegen inline in den Views unter `app/src/ui` (rund 11.000 Zeilen), Datums-/Zahlenformate sind fest auf `de-DE` gesetzt, und auch die statische Boot-Shell (`index.html`, `boot.js`, `noscript`) ist deutsch. Nutzer mit englischer Systemsprache sollen die App vollständig in ihrer Sprache bedienen können – offline und ohne Neuladen, mit einem Sprachschalter in den Einstellungen. Gleichzeitig hat der Nutzer entschieden: Fehler- und Diagnosemeldungen bleiben immer englisch, auch in der deutschen Oberfläche – nur die umgebenden Screen-Texte sind lokalisiert. Die bisherige Annahme „alles Sichtbare wird übersetzt" gilt für Fehlertexte daher nicht.

## What Changes

- **i18n-Grundlage:** Einführung eines i18n-Moduls auf Basis von `i18next` (nutzerexpresslich als Bibliothek gewählt; die No-Framework-Konvention gilt weiter für die Views selbst). Die Sprachkataloge (Deutsch, Englisch) werden vollständig ins Bundle aufgenommen – kein Netzwerkabruf von Texten, Offline-Verhalten der App bleibt unverändert. Fehlende Schlüssel fallen auf Englisch zurück.
- **Lokalisierte UI-Texte:** Screens, Buttons, Hinweise, Statusmeldungen, Erfolgsbestätigungen, Dialoge, Aria-Labels und `noscript` werden aus den Katalogen gerendert. Nutzerdaten (Clubnamen, Sessionnamen, erfasste Werte) werden nie übersetzt.
- **Fehler- und Diagnosemeldungen sind immer englisch:** Fehlschläge, Warnungen, Timeouts, Offline-/Nicht-erreichbar-Hinweise, Formular-Validierungen, nicht unterstützte Zustände, Boot-/Watchdog-Diagnosen und Voice-Laufzeitfehler kommen aus einer eigenen englischen Quelle (`app/src/i18n/locales/errors.json`, `errors`-Namespace), die in beide Sprachkataloge eingebunden wird. So zeigt die deutsche Oberfläche deutsche Beschriftungen und englische Fehlertexte; ein Struktur-Test erzwingt gleichen englischen Text in `de` und `en` und schließt deutschen Text im Fehlerkatalog aus.
- **Sprachauswahl:** Erster Start folgt der Browsersprache (`de*` → Deutsch, sonst Englisch); die Einstellungen erhalten einen Sprachschalter („Deutsch / English"), der dauerhaft gespeichert wird und die Ermittlung außer Kraft setzt. Bestandsinstallationen bekommen die Browserermittlung genau einmal. Die Sprache wird wie die übrigen Einstellungen mit dem Settings-Payload zum Server gesendet (Push-Sync überschreibt die Geräteauswahl nie).
- **Formate:** Datums-, Zahlen- und Sortierformat folgen der aktiven Sprache (Intl statt festem `de-DE`); Einheiten (yd/m) und gespeicherte Werte bleiben unverändert.
- **Sofortige Umschaltung:** Ein Sprachwechsel wirkt ohne Neuladen auf den aktuellen und alle folgenden Screens; das `lang`-Attribut des Dokuments zieht mit.
- **Boot-Shell:** `boot.js` erhält ein kleines eingebettetes Wörterbuch (CSP-bedingt weiterhin ein klassisches, dependency-free Skript): Ladezeile und Aktionen folgen der Browsersprache, die Fehlerfläche des Watchdogs ist immer englisch. Statischer Boot-Text, `noscript`-Erklärung und `lang`-Attribut richten sich nach der Browsersprache.

Explizit **nicht** Teil dieses Changes: CSV-Export (bleibt englisch), Sprachfunktion/Vosk-Modelle (Change `voice-multilingual-models`), serverseitige Fehlermeldungen (Change `server-message-localization`, ebenfalls englisch-only), Manifest-/Markenname („Wedge Game" bleibt).

## Capabilities

### New Capabilities

- `internationalization`: Sprachkataloge, Sprachermittlung/-umschaltung, lokalisierte Formate, der Grundsatz „alle sichtbaren Texte sind übersetzt" und die Ausnahme „Fehler und Diagnosen sind immer englisch".

### Modified Capabilities

- `settings-screen`: Die Einstellungen erhalten einen Sprachschalter mit Autosave; die Index-Zusammenfassung zeigt die aktive Sprache.
- `app-startup`: Statische Boot-Texte und `noscript` erscheinen je nach Browsersprache in Deutsch oder Englisch; die Watchdog-Fehlerfläche ist immer englisch.
- `e2e-tests`: Neue i18n-Spec (Umschaltung, Formate, Sprach-Pinning der bestehenden Suite auf Deutsch) und Beleg, dass die deutsche Oberfläche englische Fehler zeigt.

## Impact

- **`app/`**: neue Dateiengruppe `src/i18n/` (i18next-Init, `locales/de.json`, `locales/en.json`, `locales/errors.json`), Extraktion der Strings aus `src/ui/*.js`, `src/main.js`, `src/export/*` und `src/voice/*` (nur Fehlertexte, keine Voice-Logik) sowie `src/logic/units.js`/Formatstellen; `src/repos/settingsRepo.js` erhält `language`; `public/boot.js` und `index.html` werden bilingual mit englischer Fehlerfläche; `package.json` erhält `i18next`.
- **Tests**: Vitest-Tests der Views auf Schlüssel-Parität, Fehlerkatalog-Struktur und Umschalten erweitert; Playwright-Suite um `app/e2e/i18n.spec.js`, englische Fehler-Assertions in der deutschen Oberfläche und deterministisches Sprach-Pinning erweitert.
- **Nicht betroffen**: Sync-Payload-Struktur (nur ein zusätzliches Settings-Feld), Server-Code, `.env.schema`, Docker-Stack, CSV-Export, Voice-Pipeline (nur Fehlertexte werden englisch, keine funktionale Umstellung).
- **Reihenfolge**: Dieser Change ist Grundlage für `voice-multilingual-models` (Kataloge, Umschaltmechanik) und für `server-message-localization` (englische Fehlerregel).
