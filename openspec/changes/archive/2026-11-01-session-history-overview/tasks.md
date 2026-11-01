# Tasks

## 1. Bugfix: Schlägername am Schlag

- [x] 1.1 `createShot` in `app/src/repos/shotsRepo.js` um `clubName` erweitern und im Datensatz speichern. Verify: `repos.test.js` erwartet `shot.clubName`.
- [x] 1.2 `handleConfirmTimeout` in `app/src/ui/app.js` übergibt `clubName` der Session an `createShot`. Verify: `app.test.js` prüft `mockShots[0].clubName === 'SW'`.
- [x] 1.3 `refreshSessionShots` in `app/src/ui/app.js` reichert Shots ohne `clubName` mit Schläger-ID/-Name der Session an. Verify: `app.test.js`.
- [x] 1.4 Fallback in `app/src/ui/statsView.js`: `c.clubName ?? 'Unbekannter Schläger'`. Verify: `statsView.test.js` rendert nie „undefined".

## 2. Sessions-Übersicht

- [x] 2.1 Neue View `app/src/ui/sessionsView.js`: Liste aller Sessions (neueste zuerst) mit Datum, Schläger, Modus, Range, Schlaganzahl; Empty-State; Buttons „Neue Session" und „← Zurück“. Verify: `sessionsView.test.js`.
- [x] 2.2 `loadSessions()` in `app/src/ui/app.js`: lädt `getAllSessions()` + `getAllShots()`, zählt Schläge pro Session, sortiert absteigend nach `startedAt`. Verify: `app.test.js`.
- [x] 2.3 View-Zweig `state.view === 'sessions'` in `render()` einbauen. Verify: `app.test.js`.
- [x] 2.4 Navigation: „Sessions“-Button in `setupView.js`, „Alle Sessions“-Button in `statsView.js`, initiales Laden beim App-Start. Verify: `app.test.js`.
- [x] 2.5 CSS für `.sessions-list`, `.session-item`, `.header-actions` in `app/src/style.css`.

## 3. Rückblick vergangener Sessions

- [x] 3.1 `openSessionReview(session)` in `app/src/ui/app.js`: Machine auf `session-ended` mit der Session setzen, Shots laden und mit Schläger angereichert an `statsView` übergeben. Verify: `app.test.js` (inkl. Altdaten ohne `clubName`).
- [x] 3.2 Klick-Handler in `sessionsView.js` ruft `onOpenSession(session)` auf. Verify: `sessionsView.test.js`.

## 4. Verifikation

- [x] 4.1 `cd app && npm test` – alle Unit-Tests grün (117 Tests). Verify: Testlauf.
- [x] 4.2 `cd app && npm run build` – JS-Build erfolgreich; der Service-Worker-Schreibfehler (EPERM außerhalb der Sandbox) ist umgebungsbedingt, nicht codebedingt.
- [x] 4.3 `openspec validate --changes` – Change validiert (5/5 passed).
- [x] 4.4 `openspec validate --specs` – Main Specs nach dem Sync validiert (6/6 passed).

## Workflow follow-up

- Delta-Specs in die Main Specs syncen (`/opsx-sync session-history-overview`) und Change danach archivieren.
