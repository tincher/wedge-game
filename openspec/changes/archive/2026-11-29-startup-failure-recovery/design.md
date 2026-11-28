# Design

## Context

Die Boot-Shell (`app/index.html` mit `#boot`, `app/public/boot.js`) ist bewusst ein klassisches, importfreies Skript, das auch dann reagiert, wenn das App-Modul nie lädt. Der Startfehler (`app/src/main.js`) und die Statuszeile (`app/src/ui/app.js`, `getStatusInfo`/`renderStatus`) liegen dagegen im Modul. Alle drei Flächen beschreiben heute denselben Sachverhalt – „etwas ist beim Start schiefgegangen“ – mit drei unabhängigen Mitteln: einer 12-px-Zeile, einer englischen Engine-Zeichenkette und einem satten roten Band. Die Kritik vom 2026-11-28 (20/40) nennt zusätzlich die Home-Indikator-Kollision der Startfehler-Aktion und die Re-Ansage der Statuszeile bei jedem Render.

## Goals / Non-Goals

**Goals:**
- Jede Fehlerfläche nennt in einer deutschen Zeile, was passiert ist, und in einer zweiten, was der Nutzer tun kann.
- Der technische Fehlertext bleibt verfügbar (Details), ist aber nie die Primärinformation.
- Jede Fehlerfläche hat genau eine primäre Aktion, die auf 320×568 und 390×844 im unteren Drittel und außerhalb des Home-Indikator-Bereichs liegt.
- Ein zweiter Watchdog-Fehlschlag bietet nicht unverändert denselben Reload an.
- Die Statuszeile kann nicht dauerhaft „Wird vorbereitet …“ behaupten.
- Sync-Fehler sehen nicht wie Datenverlust aus und lassen sich schließen bzw. wiederholen.
- Live-Regionen sagen Zustandsänderungen an, nicht Render-Zyklen.

**Non-Goals:**
- Kein gemeinsames UI-Framework oder eine neue Fehlerkomponente über die Modulgrenze hinweg (das Boot-Skript bleibt klassisch und importfrei).
- Kein Diagnose-Screen, keine Support-Verlinkung, keine automatische Fehlerberichterstattung.
- Keine Änderung an der Semantik von Sync, Export, Löschung oder Schwelle.
- Keine neue Typografie für die Statuszeile (12 px bleibt) und kein Umbau des Normalzustands.

## Decisions

1. **Drei Startfehler-Klassen, nicht ein generischer Text.** Klassifikation in `main.js`: (a) `indexedDB` fehlt oder der Fehler trägt `InvalidStateError`/`UnknownError`/`NotAllowedError` bzw. nennt `indexedDB`/`IDB` → „Der Speicher der App ist nicht verfügbar.“; (b) `QuotaExceededError` → „Der Gerätespeicher ist voll.“; (c) alles andere → „Ein unerwarteter Fehler ist aufgetreten.“. Grund: Das sind die drei Fälle, die auf dem iPhone tatsächlich vorkommen (Privatmodus, voller Speicher, kaputter Precache/Modul) und jeweils einen anderen nächsten Schritt haben. *Alternative:* eine Zeile „Start fehlgeschlagen“ plus roher Text – verworfen, weil genau das den P1 auslöst. Die Erkennung ist eine reine Funktion und unit-testbar; sie verspricht keine perfekte Diagnose, sondern die beste verfügbare Einordnung.

2. **Ein Muster, drei Flächen – gemeinsame Anatomie statt gemeinsamer Komponente.** Jede Fläche hat: Überschrift (was), eine Ursachenzeile (warum), eine Handlungszeile (was jetzt), genau eine primäre Aktion und optional „Technische Details“ als `<details>`. Die Umsetzung bleibt getrennt (`boot.js`, `main.js`, `app.js`), weil das Watchdog-Skript nicht importieren kann und ein geteilter Renderer die Boot-Fähigkeit an das Modul binden würde. *Alternative:* eine Web-Component für alle drei – verworfen (Modulabhängigkeit im Watchdog, mehr Code als Nutzen).

3. **Der Watchdog eskaliert über einen Versuchszähler in `sessionStorage`.** `boot.js` liest `wedge.bootReloads`, erhöht ihn beim Klick auf „Erneut laden“ und löscht ihn bei `wedge:booted`. Ab dem zweiten Fehlschlag ändert sich die Ursachenzeile zu „Auch nach dem Neuladen wurde die App nicht geladen. Öffne sie mit Internetverbindung, damit sie sich speichern kann, und lade danach neu.“ Grund: Der Zähler muss einen Reload überleben, aber nicht länger als die Sitzung gelten; `sessionStorage` ist pro Tab, ohne Aufräumlogik. *Alternative:* URL-Parameter – verworfen (verändert die Adresse, die der Nutzer teilen/speichern kann); `localStorage` – verworfen (würde nach Wochen fälschlich eskalieren). Ist `sessionStorage` gesperrt (Privatmodus), bleibt es beim ersten Text – kein Fehler, nur keine Eskalation.

4. **Ein CSS-Token `--safe-bottom` macht die Safe-Area testbar.** `:root { --safe-bottom: env(safe-area-inset-bottom, 0px); }`; die Fehlerflächen nutzen `padding-bottom: calc(16px + var(--safe-bottom))`. Playwright kann `--safe-bottom: 34px` setzen und die Aktion messen, ohne ein iOS-Gerät zu emulieren. *Alternative:* `env()` direkt in der Regel – verworfen, weil es in Desktop-Chromium immer 0 px ist und die Zusicherung damit nicht prüfbar wäre.

5. **Zeitgrenze 15 s für „Wird vorbereitet …“, aber nur ohne laufende Installation.** Eine abgelehnte `register()`-Zusage oder `ready`-Ablehnung führt sofort zum Fehlerzustand. Nach 15 s ohne `active`/`installing`/`waiting`-Worker ebenfalls. Existiert eine installierende oder wartende Registrierung, bleibt „Wird vorbereitet …“ stehen und die Prüfung wird erneut angesetzt. Grund: Der erste Install precacht das Vosk-Modell; eine feste kurze Frist würde einen gesunden Erststart fälschlich als kaputt melden, während eine hängende Registrierung nie endet. Die 15 s liegen über der Boot-Wartezeit und sind auf dem Platz trotzdem terminal erlebbar. *Alternative:* 8 s fest – verworfen (falsche Negative beim Erstinstall); gar keine Frist – verworfen (der P1 selbst).

6. **Severity folgt der Fehlerart, nicht der Farbe.** `state.syncError` (Sync abgelehnt, Server nicht erreichbar) rendert den Banner auf der neutralen `--surface`-Fläche mit `--warning`-Akzent; `state.error` (Daten-/Ladefehler) behält die Gefahr-Fläche. Grund: Ein Sync-Fehler lässt die Daten lokal, ein Ladefehler kann den Zugriff auf Daten bedeuten; dieselbe rote Fläche für beides lehrt den Nutzer, Rot zu ignorieren. Die Sync-Meldung wird zu „Sync abgelehnt: Server-URL und Secret prüfen. Daten bleiben lokal.“ – der HTTP-Code ist keine Handlung.

7. **Banner und Statuszeile werden nur bei echter Änderung angesagt.** `renderStatus` erzeugt den Knoten einmal (`ensureStatusBar`) und patcht nur den Text; der Banner bleibt bei gleicher Meldung im DOM und wird nicht ersetzt. Ein Dismiss merkt sich die konkret geschlossene Meldung (`state.dismissedError`), nicht „Banner aus“ – ein neuer Fehler erscheint wieder. Grund: `aria-live`-Regionen sagen jede DOM-Ersetzung an; die Kritik misst genau das (`app.js:714`). *Alternative:* `aria-live="off"` – verworfen, dann gingen echte Zustandswechsel verloren.

## Risks / Trade-offs

- **Klassifikation ist Heuristik:** Ein unbekannter IndexedDB-Fehler landet bei „unerwarteter Fehler“. Das ist ehrlicher als eine falsche Ursache, aber weniger konkret als ein echter Diagnose-Code (der hinter Details steht).
- **Sofortiger Fehler bei abgelehnter Registrierung:** Auf einem langsamen Erststart kann `register()` kurzzeitig scheitern und beim Retry gelingen; der Fehlerzustand ist deshalb mit „Erneut versuchen“ versehen und nicht endgültig.
- **SessionStorage-Zähler:** Im Privatmodus ohne Storage eskaliert der Watchdog nicht; die Basiserklärung bleibt korrekt.
- **Amber-Banner auf `--surface`:** Kontrast muss mit dem vorhandenen `--warning` (≥4.5:1 auf `#1f2937`) geprüft werden; die E2E-Spec misst ihn, statt sich auf das Token zu verlassen.
- **`role="alert"` für den Banner:** Ein neu eingefügter Alert unterbricht VoiceOver; deshalb nur bei neuer Meldung einfügen, nicht bei jedem Render.
