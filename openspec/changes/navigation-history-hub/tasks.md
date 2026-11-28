# Tasks

> **Status:** Planung abgeschlossen, Implementierung in einer eigenen Session.
> Gruppen in Reihenfolge abarbeiten: 1–4 berühren dieselben Dateien
> (`app.js`, `style.css`, Views). Nach jeder Gruppe das jeweilige Gate laufen
> lassen; Gruppe 5 ist das E2E-Netz, Gruppe 6 der Abschluss.

## Gruppe 1 — Ein Kopf-Muster und der Verlauf-Hub (Sessions)

- [x] 1.1 `app/src/ui/viewHeader.js` anlegen: `renderViewHeader({ title, backId, actionHtml })` erzeugt exakt das heutige Einstellungs-Markup (`.view-header.settings-header`, 44×44-Chevron mit `aria-label="Zurück"`/`title="Zurück"`, `h1 tabindex="-1"`, rechte Aktionsspalte oder Spacer). `configView.js` delegiert `settingsHeader` dorthin, ohne Markup oder Klassen zu ändern; die bestehenden Header-Geometrie-Tests (`app/e2e/settings-index.spec.js`) müssen unverändert grün bleiben.
- [x] 1.2 `app/src/logic/historyStats.js` anlegen: `computeHistoryStats(sessions, shots, displayUnit)` zählt nur Sessions mit `endedAt`, summiert deren Schläge, prüft jeden Schlag gegen die Schwelle seiner eigenen Session (`computeStats`/`isWithinTolerance`) und liefert `sessionCount`, `shotCount`, `withinThresholdPercent` (gewichtet, `null` ohne bewertbare Schläge) sowie `unscoredShotCount` für Altdaten ohne gültige Schwelle. Keine Ø-Abweichung.
- [x] 1.3 `app/src/ui/sessionsView.js`: Kopf über `renderViewHeader` (`#back-to-setup`, Titel „Deine Sessions“); oberhalb der Liste `.history-stats` mit drei `.stat-card` („Sessions“, „Schläge“, „Innerhalb Schwelle“) und, falls `unscoredShotCount > 0`, der leise Hinweis „Altdaten ohne Schwelle zählen nur bei den Schlägen.“; keine Karten ohne abgeschlossene Session; dritte Karte `–` ohne bewertbare Schläge; Fuß „Neue Session“ (primär) + „Einstellungen“ (`#open-config`, sekundär).
- [x] 1.4 `app/src/ui/app.js` + `app/src/style.css`: `loadSessions` berechnet die Verlaufs-Kennzahlen aus den bereits geladenen Sessions/Schlägen und übergibt sie an `renderSessionsView`; `openConfig`-Handler für die Liste; `state.configBackTarget` kennt `'sessions'` als Ursprung (Rückkehr in die Liste); `focusViewHeading` fokussiert dank `tabindex="-1"` auch die neue Überschrift. Kennzahlenzeile in der bestehenden `stats-cards`-Geometrie, kein neues Token, kein Schatten.
- [x] 1.5 Vitest: `app/src/logic/historyStats.test.js` (zwei Sessions, offene ausgeschlossen, Altdaten ohne Schwelle, keine bewertbaren Schläge → `null`, Gewichtung statt Mittel der Prozente) und `app/src/ui/sessionsView.test.js` (Karten/Hinweis/Leerzustand, Chevron-Aria, Fußaktionen, keine Karten ohne abgeschlossene Session, `h1` fokussierbar).
- [x] 1.6 `app/src/style.css`: Setup-Kopf einfangen – `.view-header` `min-height: 57px`, `.view-header h1` `min-width: 0; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;`. Bei 390 px bleibt „Neue Session“ vollständig, bei 320 px einzeilig gekürzt; beide Kopf-Aktionen bleiben sichtbar.
- [x] 1.7 Gate: `cd app && npm test` grün.

## Gruppe 2 — Zurück aus der Zusammenfassung und Einstellungen im Fuß

- [x] 2.1 `app/src/ui/statsView.js`: Kopf über `renderViewHeader` (`#stats-back`, Titel „Session-Zusammenfassung“); Fuß „Neue Session“ (primär), „CSV exportieren“, „Einstellungen“ (`#open-config`); „Alle Sessions“ (`#open-sessions`) entfernen; `onOpenSessions`-Prop und Verdrahtung entfernen.
- [x] 2.2 `app/src/ui/app.js`: `onBack` der Zusammenfassung ruft `router.back({ view: 'setup' })` (Stack führt zur Sessions-Liste, nach Session-Ende zum Setup, Deep-Link per Replace zum Setup); `openConfig` behält `configBackTarget`; toten `onOpenSessions`-Handler entfernen.
- [x] 2.3 Vitest: `app/src/ui/statsView.test.js` (Chevron + Handler, Fuß ohne „Alle Sessions“, Einstellungen-Handler, Titel zentriert via Markup) und `app/src/ui/app.test.js` (Statistik-Zurück nutzt `router.back`, Einstellungen aus der Statistik kehren zurück).
- [x] 2.4 Gate: `cd app && npm test` grün.

## Gruppe 3 — „Beenden“ in den Kopf, totes Undo entfernen

- [x] 3.1 `app/src/ui/sessionView.js`: `#end-session` in den Kopf (rechts, sekundär, min. 44 px), in jedem Zustand; aus dem unteren `secondary-actions`-Block entfernen. Den `announcing`-Zweig ohne „↩ Rückgängig“ rendern (Button und Listener entfernen); `onUndoShot`-Prop entfernen. Kopf links `Schläger · Modus` (Ellipse bei Platzmangel), Trefferzahl bleibt als zweites `.session-meta`.
- [x] 3.2 `app/src/style.css`: `.session-header` als 57-px-Zeile mit drei Elementen, `#end-session` als kompakte Kopfaktion, erster Meta darf schrumpfen (`min-width: 0`, Ellipse); unterer Aktionsblock enthält nur noch die Schleife.
- [x] 3.3 `app/src/ui/app.js`: `onUndoShot` aus den `renderSessionView`-Props und `handleUndoShot` entfernen; `updateSessionViewInPlace` bleibt beim Trefferzähler-Index kompatibel (weiterhin zweites `.session-meta`).
- [x] 3.4 `app/src/state/sessionMachine.js`: `undoShot`-Event und `lastShot` aus dem Kontext entfernen (keine anderen Leser); `sessionMachine.test.js` entsprechend anpassen (kein Undo-Test, kein `lastShot`).
- [x] 3.5 Vitest: `sessionView.test.js` (Beenden im Kopf in `awaiting-result`, `confirming-countdown`, `announcing`; kein `#undo-shot`; Trefferzahl weiterhin zweites `.session-meta`), `sessionMachine.test.js` und `app.test.js` aktualisieren.
- [x] 3.6 Gate: `cd app && npm test` grün.

## Gruppe 4 — Verwaiste Sessions nach 24 Stunden schließen

- [x] 4.1 `app/src/logic/staleSessions.js`: `STALE_SESSION_MAX_AGE_MS = 24 * 60 * 60 * 1000` und `findStaleOpenSessions(sessions, shots, { now, maxAgeMs })`. Nur Sessions ohne `endedAt`; letzte Aktivität = spätester gültiger `shot.createdAt`, sonst gültige `startedAt`; schließen nur bei `now - last > maxAgeMs`; `endedAt` = letzte Aktivität als ISO; Sessions ohne verwertbaren Zeitstempel unangetastet. Vitest: Grenzfall 23/24/25 h, Schläge über `startedAt`, mehrere Schläge, ungültige Zeitstempel, fremde Shots.
- [x] 4.2 `app/src/repos/sessionsRepo.js`: `closeStaleSessions({ now, maxAgeMs })` liest Sessions + Schläge, schließt die Treffer über `updateSession` (setzt `syncStatus: 'pending'`) und gibt die Anzahl zurück. Repo-Test mit fake-indexeddb: `endedAt`, `syncStatus` und Idempotenz (zweiter Aufruf ändert nichts).
- [x] 4.3 `server/src/server/db.py`: Sessions beim Batch-Store upserten statt `INSERT OR IGNORE` – `ON CONFLICT(id) DO UPDATE SET ended_at = COALESCE(excluded.ended_at, sessions.ended_at)`; andere Felder unverändert. `server/tests/test_db.py`: nachgereichtes `endedAt` wird gesetzt, andere Felder bleiben, ein späteres `null` löscht das Ende nicht.
- [x] 4.4 `app/src/ui/app.js`: `await closeStaleSessions()` beim Start nach `loadData()` und vor `router.start()` sowie am Anfang von `loadSessions()` (idempotent). Kein UI-Hinweis, kein zusätzlicher Screen; Fehler dürfen den Start nicht blockieren (behandeln wie einen Ladefehler).
- [x] 4.5 Gate: `cd app && npm test` grün und `varlock run -- uv run --project server pytest` grün (aus dem Repo-Root).

## Gruppe 5 — E2E-Regression

- [x] 5.1 `app/e2e/navigation-hub.spec.js` neu: Szenarien aus `specs/e2e-tests/spec.md` — Kennzahlen (2 Sessions/2 Schläge/100 %, frische offene dritte Session zählt nicht), Kopf-Geometrie Sessions + Zusammenfassung (57 px, Chevron 44, Titelmitte ±1), Zurück aus der Zusammenfassung ohne History-Wachstum, Einstellungen-Ursprung Sessions/Statistik, Deep-Link-Zurück per Replace, Fokus auf der Überschrift, Setup-Kopf bei 320×700 einzeilig mit vollständigem zugänglichem Namen, „Beenden“ im Kopf und unterer Block nur mit „Weiter“, kein `#undo-shot`, 25-h-Session wird beim Reload geschlossen und `#/session/<id>` leitet auf die Zusammenfassung um. Helfer: `installVoiceMocks`, `startSession`, `openSettings`, `addClub`, `readStore`; Viewport 390×844, Setup-Kopf zusätzlich 320×700.
- [x] 5.2 `app/e2e/session-tolerance.spec.js`: `#open-sessions` nach dem Reload der Zusammenfassung durch `#stats-back` ersetzen. `app/e2e/session-flow.spec.js`: Hinweis auf das nie erreichbare Undo entfernen. `app/e2e/navigation.spec.js` und `app/e2e/sync.spec.js` prüfen, dass ihre `#open-sessions`-Klicks weiterhin auf das Setup zeigen; nur bei Bedarf anpassen.
- [x] 5.3 `cd app && npm run build && npm run test:e2e` grün inklusive `navigation-hub.spec.js`, `navigation.spec.js`, `session-tolerance.spec.js`, `session-flow.spec.js`, `voice-input.spec.js`, `csv-export.spec.js`, `sync.spec.js`, `settings-index.spec.js`.

## Gruppe 6 — Design, Validierung, Abschluss

- [x] 6.1 `DESIGN.md`: Navigation präzisieren (Chevron auf Sessions/Zusammenfassung, „Beenden“ im Session-Kopf, Einstellungen als Fußaktion im Verlauf), Layout um die Kennzahlenzeile ergänzen, Undo aus der Session-Beschreibung entfernen (falls dort erwähnt); kein neues Token, keine neue Fläche.
- [x] 6.2 Sichtprüfung bei 390×844 und 320×700: Kopfzeilen 57 px, Titel nicht vom Chevron überdeckt, Session-Kopf nicht umbrechend, Kennzahlenzeile lesbar, Leerzustand unverändert. Screenshots als Beleg. Nachbefund: der lange Titel „Session-Zusammenfassung“ lief bei 375/320 px unter den Chevron; behoben mit einer 52-px-Spaltenreservierung unter 390 px (`app/src/style.css`), belegt bei 390/375/320 px in `/home/joel/.cache/opencode/tmp/opencode/navigation-hub/fix/` und durch den neuen 375/320-Fall in `app/e2e/navigation-hub.spec.js`.
- [x] 6.3 Scope-Guard prüfen: Die Einstellungen sind visuell unverändert (Header-Markup vor/nach dem Refactor vergleichen, bestehende `settings-index.spec.js`-Geometrie-Tests grün); keine Route, kein Screen und keine Abhängigkeit hinzugefügt.
- [x] 6.4 `openspec validate navigation-history-hub --strict` erfolgreich.
- [x] 6.5 Finales Gate: `cd app && npm run build && npm run test:e2e && npm test` — Build exit 0, E2E 0 failures, Vitest grün.
