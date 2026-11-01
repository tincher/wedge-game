# Proposal

## Why

Zwei Probleme aus der Praxis nach einer Session:

1. **Bug:** In der Session-Zusammenfassung (Rückblick) zeigt die Schläger-Tabelle `undefined` statt des Schlägernamens. Ursache: `createShot` speichert den Schläger nur als `clubId`, nie als `clubName` – die Statistik liest aber `shot.clubName`.
2. **Fehlendes Feature:** Es gibt keine Möglichkeit, nachträglich auf die Zusammenfassung einer früheren Session zuzugreifen. Nach „Neue Session“ ist der Rückblick der alten Session nicht mehr erreichbar.

## What Changes

- **Bugfix:** Jeder gespeicherte Schlag enthält zusätzlich den Schlägernamen (`clubName`). Beim Anzeigen werden ältere Schläge ohne `clubName` mit dem Schläger der zugehörigen Session angereichert, sodass nie `undefined` angezeigt wird. In der Statistik-Anzeige gibt es außerdem einen Fallback („Unbekannter Schläger“).
- **Sessions-Übersicht:** Neue Ansicht mit einer Liste aller bisherigen Sessions (neueste zuerst), jeweils mit Datum, Schläger, Modus, Range und Schlaganzahl. Erreichbar über einen „Sessions“-Button im Setup und „Alle Sessions“ in der Zusammenfassung. Ein Tippen auf einen Eintrag öffnet den Rückblick (Statistik + Schläge) genau dieser Session.

## Capabilities

### New Capabilities

- `session-history`: Übersicht aller bisherigen Sessions mit Zugriff auf deren Rückblick.

### Modified Capabilities

- `local-shot-log`: Schlagdatensatz enthält zusätzlich den Schlägernamen (`clubName`).
- `session-stats`: Schlägername in der Statistik wird korrekt angezeigt (Fallback statt `undefined`); die Statistik-Ansicht ist auch für vergangene Sessions aus der Historie erreichbar.

## Impact

- `app/src/repos/shotsRepo.js`: `createShot` speichert `clubName`.
- `app/src/ui/app.js`: `clubName` beim Shot-Speichern durchreichen; Anreicherung alter Shots; neue View „sessions“, Laden der Session-Liste mit Schlaganzahl, Öffnen vergangener Sessions im Rückblick.
- `app/src/ui/sessionsView.js` (neu): Liste der Sessions.
- `app/src/ui/setupView.js`, `app/src/ui/statsView.js`: Navigations-Buttons.
- `app/src/ui/statsView.js`: Fallback für fehlenden Schlägernamen.
- `app/src/style.css`: Styles für die Sessions-Liste.
- Unit-Tests für alle betroffenen Stellen.
