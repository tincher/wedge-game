# Design

## Context

Die App speichert Sessions und Shots in IndexedDB (`sessions`, `shots`). Die Session-Zusammenfassung (`statsView.js`) berechnet pro Schläger Statistiken via `computeStats(shots, …)` und liest dafür `shot.clubName`. `createShot` speicherte bisher jedoch nur `clubId` – daher erschien in der Schläger-Tabelle `undefined`. Außerdem gab es keine Ansicht, die alle gespeicherten Sessions listet.

## Goals / Non-Goals

**Goals:**
- Jeder neu gespeicherte Schlag enthält den Schlägernamen; ältere Shots werden zur Anzeige mit dem Schläger der Session angereichert, sodass nie `undefined` gerendert wird.
- Neue Sessions-Übersicht (Liste aller Sessions, neueste zuerst) mit Zugriff auf den Rückblick jeder Session.
- Alles lokal/offline, konsistent mit dem bestehenden App-State-Muster in `app.js`.

**Non-Goals:**
- Keine serverseitige Historie oder Sync-Änderungen (kommt mit `server-sync`).
- Keine Löschung von Sessions aus der Übersicht.
- Kein ML/adaptive Ziele.

## Decisions

### 1. `clubName` direkt am Schlag speichern

`createShot({ …, clubName })` speichert den Namen denormalisiert am Schlag. Grund: Die Statistik gruppiert Shots pro Schläger und braucht den Namen pro Schlag, ohne pro Schlag die Session nachschlagen zu müssen. Redundanz ist hier gewollt (Schlägername ändert sich selten; Umbenennung betriff historische Shots nicht – analog zur bestehenden Speicherung von `clubName` an der Session).

**Alternative:** Nur `clubId` speichern und Namen per Join über `clubs` auflösen. Abgelehnt: gelöschte/umbenannte Schläger würden historische Statistiken verfälschen.

### 2. Rückwärtskompatibilität für Altdaten

Shots ohne `clubName` (vor diesem Change gespeichert) werden beim Laden zur Anzeige mit `clubId`/`clubName` aus der zugehörigen Session angereichert (`refreshSessionShots` und `openSessionReview` in `app.js`). Zusätzlich Fallback im Rendern (`?? 'Unbekannter Schläger'`). Damit ist auch ohne DB-Migration kein `undefined` mehr sichtbar.

### 3. Sessions-Übersicht als eigene View

Neue View `sessionsView.js`, gesteuert über `state.view === 'sessions'` in `app.js` – konsistent mit den bestehenden Views (`setup`, `config`, `stats`). Die Liste wird aus `getAllSessions()` plus `getAllShots()` (Schlaganzahl pro Session) lokal berechnet und nach `startedAt` absteigend sortiert.

### 4. Rückblick vergangener Sessions wiederverwenden

`openSessionReview(session)` setzt die Machine in den Zustand `session-ended` mit der gewählten Session im Context, lädt deren Shots und rendert die bestehende `statsView` – inkl. Bearbeiten/Löschen der Schläge. So gibt es genau eine Rückblick-Implementierung für laufende und vergangene Sessions.

### 5. Navigation

- Setup: Button „Sessions“ im Header (neben „Einstellungen“).
- Zusammenfassung: Button „Alle Sessions“ zwischen „Neue Session“ und „Einstellungen“.
- Übersicht: „← Zurück“ ins Setup, „Neue Session“ startet ein neues Setup.

## Impact

- `app/src/repos/shotsRepo.js`: `createShot` um `clubName` erweitern.
- `app/src/ui/app.js`: `clubName` durchreichen, Anreicherung, `loadSessions`, `openSessionReview`, neuer View-Zweig.
- `app/src/ui/sessionsView.js`: neue View.
- `app/src/ui/setupView.js`, `app/src/ui/statsView.js`: Buttons + Fallback.
- `app/src/style.css`: Styles für Header-Aktionen und Sessions-Liste.
- Tests: `repos.test.js`, `statsView.test.js`, `sessionsView.test.js` (neu), `app.test.js`.
