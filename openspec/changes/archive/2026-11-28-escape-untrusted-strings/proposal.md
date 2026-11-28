# Proposal

## Why

Ein Schlägername aus IndexedDB wird im Setup unescaped in `innerHTML` eingesetzt (`app/src/ui/setupView.js:28`). Ein Name wie `<img src=x onerror="window.__xss=1">` führt beim Laden der ersten Seite Code aus – reproduziert in Chromium, inklusive Varianten, die das `<option>` verlassen. Schlägernamen kommen nicht nur von der Tastatur: der optionale Server-Sync schreibt Clubs, und eine öffentliche Version ist geplant. Damit ist die erste Seite der App ein Codeausführungspunkt für alles, was in die lokale Datenbank schreibt – ein Blocker für jede Weitergabe.

## What Changes

- **Ein einheitlicher Escape-Punkt.** Der bereits private Helfer `escapeHtml` aus `configView.js` wird ein geteiltes Modul (`app/src/ui/escapeHtml.js`) und ersetzt jede ungeschützte Interpolation von Datenwerten in Markup: Schlägernamen im Setup, `clubName` in Session-Kopf, Sessions-Liste und Statistik-Tabelle, Attributwerte (`value`, `aria-label`, `data-id`) sowie die Fehlermeldung in `main.js`. Wo Markup nicht nötig ist (Option-Elemente, Fehlerabsatz), wird das Element per DOM gebaut bzw. `textContent` gesetzt.
- **Content-Security-Policy.** `app/index.html` erhält eine Meta-CSP, die Inline-Skripte und Inline-Handler verbietet (`script-src 'self' 'wasm-unsafe-eval'`, `object-src 'none'`, `base-uri 'self'`), mit den für Vosk/WASM und den lokalen Dev-Server nötigen Ausnahmen (`worker-src 'self' blob:`, `connect-src` für konfigurierbare Server-URLs). Ein injiziertes `onerror=` fällt damit zusätzlich zur Escaping-Schicht aus.
- **Startfehler als Text.** `app/src/main.js:24` schreibt `err.message` in `innerHTML`; die Meldung wird als Textknoten eingesetzt, damit ein fehlerhafter Fehlertext nicht selbst ausgeführt wird.
- **Regression, die den Angriff beweist.** Unit-Tests für `escapeHtml` und die vier Render-Stellen; ein Playwright-Spec legt einen Schläger mit Payload direkt in IndexedDB an, lädt die App und prüft, dass kein `onerror` läuft, das Literal sichtbar bleibt und auch Session-/Verlaufs-/Statistik-Ansichten sauber rendern.

## Capabilities

### New Capabilities

- `untrusted-content-rendering`: Wie die App Datenwerte aus IndexedDB und vom Sync-Server rendert (nie als Markup), welche CSP gilt und wie Startfehler ausgegeben werden.

### Modified Capabilities

- `e2e-tests`: neue Browser-Regression `app/e2e/security.spec.js`, die gespeicherte Markup-Payloads in Schlägernamen auf Setup, Session, Verlauf und Statistik prüft.

## Impact

- **App:** neu `app/src/ui/escapeHtml.js`; angepasst `app/src/ui/setupView.js`, `app/src/ui/sessionView.js`, `app/src/ui/sessionsView.js`, `app/src/ui/statsView.js`, `app/src/ui/configView.js` (Import statt lokaler Helfer), `app/src/main.js`, `app/index.html` (Meta-CSP).
- **Tests:** neu `app/e2e/security.spec.js`, `app/src/ui/escapeHtml.test.js`; Ergänzungen in `app/src/ui/setupView.test.js`, `sessionView.test.js`, `sessionsView.test.js`, `statsView.test.js`.
- **Betrieb:** Die CSP muss in Dev (`vite`) und im gebauten Preview laufen; Vosk/Spracheingabe und Sync bleiben funktionsfähig. Keine Serveränderung, keine Migration.
- **Out of scope:** Auth/Rollen, Verschlüsselung, CSP als HTTP-Header in Caddy (Meta-CSP genügt für dieses Risiko), Sanitizer-Bibliothek, Rich-Text-Eingaben.
