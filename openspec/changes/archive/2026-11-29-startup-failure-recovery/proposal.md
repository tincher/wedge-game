# Proposal

## Why

Die Impeccable-Kritik des App-Shell-Starts (`docs/critiques/2026-11-28-app-shell-startup.md`, 20/40) bestätigt den ruhigen Normalfall – Offline ist als normal gerahmt, die Boot-Zeile springt nicht, alle Aktionen sind mindestens 44 px – und nennt drei P1-Vertrauensfehler genau dort, wo die Offline-Zusage entschieden wird:

- **P1:** Der Startfehler zeigt `Cannot read properties of undefined (reading 'open')` in einer deutschen Oberfläche (`main.js:46`, `error.message`). Das ist die Fläche für „IndexedDB nicht verfügbar“ (Privatmodus, Speicherdruck) – der Moment, in dem eine Ursache und ein nächster Schritt nötig sind, nicht eine Engine-Zeile.
- **P1:** Der Boot-Watchdog ist eine 12-px-Statuszeile mit „Erneut laden“ bei y=28,8 auf 568 px (obere 13 %), 495 px leer darunter. Ohne Ursache, ohne Alternative, und ein zweiter Versuch wiederholt unverändert dieselben 10 s und dieselbe Meldung (`boot.js:17`).
- **P1:** „Wird vorbereitet …“ kann nie scheitern. `getStatusInfo()` (`app.js:554-563`) kennt nur `pending`; bei fehlgeschlagener Service-Worker-Registrierung bleibt die Zeile für die Lebensdauer der Seite stehen und behauptet eine Offline-Fähigkeit, die nicht existiert.

Dazu kommen zwei P2s, die dasselbe Thema betreffen: der globale Fehlerbanner ist randlos, rot und nicht schließbar für einen Sync-Fehler, der die Daten ausdrücklich schützt; und die Startfehler-Wiederholung liegt im 34-px-Home-Indikator-Bereich. Der Change macht aus drei unabhängigen Reflexen eine ehrliche, deutsche, handlungsfähige Fehler- und Erholungsgrammatik – ohne Redesign des Normalzustands.

## What Changes

- **Startfehler spricht Deutsch und nennt den nächsten Schritt.** `renderStartError` klassifiziert den Fehler in drei Fälle: Speicher nicht verfügbar, Gerätespeicher voll, unerwarteter Fehler. Jeder Fall hat eine deutsche Ursachenzeile, einen konkreten nächsten Schritt und dieselbe Aktion „Erneut laden“. Der rohe `error.message` wandert hinter „Technische Details“ und wird nie Primärtext.
- **Der Boot-Watchdog wird eine echte Fehlerfläche.** Statt einer Statuszeile: Überschrift, eine Zeile Ursache plus nächster Schritt, Details und die Aktion unten auf der Fläche (mindestens 16 px über dem Home-Indikator). Nach einem fehlgeschlagenen Neuladen eskaliert die Erklärung (Zähler in `sessionStorage`, gelöscht beim erfolgreichen Start), statt denselben Reload unverändert anzubieten.
- **„Wird vorbereitet …“ bekommt ein Ende.** Eine abgelehnte Registrierung oder 15 s ohne aktive/installierende Registrierung wechseln in „Offline-Modus konnte nicht eingerichtet werden.“ mit dem ehrlichen Hinweis, dass die App weiter funktioniert, aber nicht offline verfügbar ist, und „Erneut versuchen“. Eine laufende Installation bleibt „Wird vorbereitet …“.
- **Wiederholen bleibt erreichbar.** Die primäre Aktion beider Startfehler-Flächen liegt im unteren Drittel und respektiert `env(safe-area-inset-bottom)` über das Token `--safe-bottom`; bei 320×568 und 390×844 ist sie ohne Umgreifen erreichbar.
- **Der Sync-Fehler wird ein ruhiger Hinweis.** Der Banner sitzt im 16-px-Raster statt randlos, nutzt für reine Sync-Fehler die neutrale Fläche mit Amber-Akzent (Gefahr-Rot bleibt Datenrisiken vorbehalten), ist `role="alert"`, hat „Erneut synchronisieren“ und „Schließen“, und die Meldung führt mit der Handlung statt mit `(401)`.
- **Live-Regionen melden nur echte Änderungen.** Statuszeile und Fehlerbanner werden einmal erzeugt und in-place gepatcht; ein Screen-Wechsel ohne Zustandsänderung baut die Statuszeile nicht neu auf und löst keine erneute Ansage aus. Ein neuer Fehler wird angesagt, derselbe Fehler bei einem unrelated Render nicht erneut.

## Capabilities

### New Capabilities

- keine

### Modified Capabilities

- `app-startup`: klassifizierte deutsche Startfehler mit Details, handlungsfähige Boot-Fehlerfläche mit Eskalation und Safe-Area-Aktion, zeitlich begrenzter Vorbereitungsstatus mit Wiederholung, stabil bleibende Live-Regionen.
- `e2e-tests`: Browser-Regression für Startfehler-Klassen, Watchdog-Eskalation bei 320 px, Status-Timeout/Wiederholung, Sync-Banner (Raster, Rolle, Schließen, erneut synchronisieren) und die stabile Statuszeile; Anpassung der bestehenden Watchdog-, Status- und Sync-Copy-Assertions ohne Abschwächung.

`shot-sync`, `session-export`, `server-export` und `session-tolerance` bleiben semantisch unberührt (nur die sichtbare 401-Copy des Sync-Fehlers wird deutscher).

## Impact

- **App:** `app/public/boot.js` (Fehlerfläche, Eskalationszähler, Details), `app/index.html` (statisches Boot-Markup für den Fehlerfall), `app/src/main.js` (Fehlerklassifikation, deutsche Copy, Details), `app/src/ui/app.js` (Status-Timeout/Wiederholung, stabile Live-Regionen, Banner-Zustand/Dismiss), `app/src/sync/syncService.js` (Sync-Copy ohne Code im Lead), `app/src/style.css` (`--safe-bottom`, Fehlerflächen-Layout, Banner-Raster/-Tonalität, Status-Fehlerzustand).
- **Tests:** `app/src/boot.test.js`, `app/src/main.test.js`, `app/src/ui/app.test.js`; neu `app/e2e/startup-recovery.spec.js`; angepasst `app/e2e/startup.spec.js` und die 401-Copy-Assertion in `app/e2e/sync.spec.js`.
- **Out of scope:** kein Redesign des Setup-Screens oder der Statuszeilen-Typografie (12 px bleibt), kein Hilfe-/Diagnose-Screen, keine In-App-Anleitung für Service-Worker-Registrierung, keine Klassifikation der übrigen `state.error`-Bannertexte (Daten-/Ladefehler behalten ihre rohe Meldung), keine Änderung an Sync-/Export-/Löschsemantik, kein Fortschrittsindikator in der Boot-Zeile, kein Wortmarken-/Icon-Umbau des Boot-Shells, keine 480-px-Spalten-Änderung.
