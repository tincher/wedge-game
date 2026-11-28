# Tasks

> **Status:** Planung abgeschlossen, Implementierung in einer eigenen Session.
> Gruppen in Reihenfolge abarbeiten: 1 und 2 berühren dieselben Dateien
> (`app.js`, `style.css`), Gruppe 3 ebenfalls. Nach jeder Gruppe das jeweilige
> Gate laufen lassen; Gruppe 4 ist das E2E-Netz, Gruppe 5 der Abschluss.

## Gruppe 1 — Ein Kopf-Muster und der Verlauf-Hub (Sessions)

- [ ] 1.1 `app/src/ui/viewHeader.js` anlegen: `renderViewHeader({ title, backId, actionHtml })` erzeugt exakt das heutige Einstellungs-Markup (`.view-header.settings-header`, 44×44-Chevron mit `aria-label="Zurück"`/`title="Zurück"`, `h1 tabindex="-1"`, rechte Aktionsspalte oder Spacer). `configView.js` delegiert `settingsHeader` dorthin, ohne Markup oder Klassen zu ändern; die bestehenden Header-Geometrie-Tests (`app/e2e/settings-index.spec.js`) müssen unverändert grün bleiben.
- [ ] 1.2 `app/src/logic/historyStats.js` anlegen: `computeHistoryStats(sessions, shots, displayUnit)` zählt nur Sessions mit `endedAt`, summiert deren Schläge, prüft jeden Schlag gegen die Schwelle seiner eigenen Session (`computeStats`/`isWithinTolerance`) und liefert `sessionCount`, `shotCount`, `withinThresholdPercent` (gewichtetet, `null` ohne bewertbare Schläge) sowie `unscoredShotCount` für Altdaten ohne gültige Schwelle. Keine Ø-Abweichung.
- [ ] 1.3 `app/src/ui/sessionsView.js`: Kopf über `renderViewHeader` (`#back-to-setup`, Titel „Deine Sessions“, `h1 tabindex="-1"`); oberhalb der Liste `.history-stats` mit drei `.stat-card` („Sessions“, „Schläge“, „Innerhalb Schwelle“) und, falls `unscoredShotCount > 0`, der leise Hinweis „Altdaten ohne Schwelle zählen nur bei den Schlägen.“; keine Karten ohne abgeschlossene Session; dritte Karte `–` ohne bewertbare Schläge; Fuß „Neue Session“ (primär) + „Einstellungen“ (`#open-config`, sekundär).
- [ ] 1.4 `app/src/ui/app.js` + `app/src/style.css`: `loadSessions` berechnet die Verlaufs-Kennzahlen aus den bereits geladenen Sessions/Schlägen und übergibt sie an `renderSessionsView`; `openConfig`-Handler für die Liste; `state.configBackTarget` kennt `'sessions'` als Ursprung (Rückkehr in die Liste); `focusViewHeading` fokussiert dank `tabindex="-1"` auch die neue Überschrift. Kennzahlenzeile in der bestehenden `stats-cards`-Geometrie, kein neues Token, kein Schatten.
- [ ] 1.5 Vitest: `app/src/logic/historyStats.test.js` (zwei Sessions, offene ausgeschlossen, Altdaten ohne Schwelle, keine bewertbaren Schläge → `null`, Gewichtung statt Mittel der Prozente) und `app/src/ui/sessionsView.test.js` (Karten/Hinweis/Leerzustand, Chevron-Aria, Fußaktionen, keine Karten ohne abgeschlossene Session, `h1` fokussierbar).
- [ ] 1.6 `app/src/style.css`: Setup-Kopf einfangen – `.view-header` `min-height: 57px`, `.view-header h1` `min-width: 0; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;`. Bei 390 px bleibt „Neue Session“ vollständig, bei 320 px einzeilig gekürzt; beide Kopf-Aktionen bleiben sichtbar.
- [ ] 1.7 Gate: `cd app && npm test` grün.

## Gruppe 2 — Zurück aus der Zusammenfassung und Einstellungen im Fuß

- [ ] 2.1 `app/src/ui/statsView.js`: Kopf über `renderViewHeader` (`#stats-back`, Titel „Session-Zusammenfassung“); Fuß „Neue Session“ (primär), „CSV exportieren“, „Einstellungen“ (`#open-config`); „Alle Sessions“ (`#open-sessions`) entfernen; `onOpenSessions`-Prop und Verdrahtung entfernen.
- [ ] 2.2 `app/src/ui/app.js`: `onBack` der Zusammenfassung ruft `router.back({ view: 'setup' })` (Stack führt zur Sessions-Liste, nach Session-Ende zum Setup, Deep-Link per Replace zum Setup); `openConfig` behält `configBackTarget`; toten `onOpenSessions`-Handler entfernen.
- [ ] 2.3 Vitest: `app/src/ui/statsView.test.js` (Chevron + Handler, Fuß ohne „Alle Sessions“, Einstellungen-Handler, Titel zentriert via Markup) und `app/src/ui/app.test.js` (Statistik-Zurück nutzt `router.back`, Einstellungen aus der Statistik kehren zurück).
- [ ] 2.4 Gate: `cd app && npm test` grün.

## Gruppe 3 — „Beenden“ verlässt den Daumenpfad

- [ ] 3.1 `app/src/ui/sessionView.js`: `#end-session` in den Kopf (rechts, sekundär, min. 44 px), in jedem Zustand; aus dem unteren `secondary-actions`-Block entfernen (im `announcing`-Zustand bleibt „Rückgängig“). Kopf links `Schläger · Modus` (Ellipse bei Platzmangel), Trefferzahl bleibt als zweites `.session-meta` in der Mitte/rechts.
- [ ] 3.2 `app/src/style.css`: `.session-header` als 57-px-Zeile mit drei Elementen, `#end-session` als kompakte Kopfaktion, erster Meta darf schrumpfen (`min-width: 0`, Ellipse); unterer Aktionsblock enthält nur noch die Schleife.
- [ ] 3.3 `app/src/ui/app.js`: `updateSessionViewInPlace` bleibt beim Trefferzähler-Index kompatibel (weiterhin zweites `.session-meta`); keine weiteren Renderer ändern.
- [ ] 3.4 Vitest: `app/src/ui/sessionView.test.js` (Beenden im Kopf in `awaiting-result`, `confirming-countdown`, `announcing`; nicht im unteren Block; Trefferzahl weiterhin zweites `.session-meta`; Größe/Position über Klassen).
- [ ] 3.5 Gate: `cd app && npm test` grün.

## Gruppe 4 — E2E-Regression

- [ ] 4.1 `app/e2e/navigation-hub.spec.js` neu: Szenarien aus `specs/e2e-tests/spec.md` — Kennzahlen (2 Sessions/2 Schläge/100 %, offene dritte Session zählt nicht), Kopf-Geometrie Sessions + Zusammenfassung (57 px, Chevron 44, Titelmitte ±1), Zurück aus der Zusammenfassung ohne History-Wachstum, Einstellungen-Ursprung Sessions/Statistik, Deep-Link-Zurück per Replace, Fokus auf der Überschrift, Setup-Kopf bei 320×700 einzeilig mit vollständigem zugänglichem Namen, „Beenden“ im Kopf und unterer Block nur mit „Weiter“. Helfer: `installVoiceMocks`, `startSession`, `openSettings`, `addClub`; Viewport 390×844, Setup-Kopf zusätzlich 320×700.
- [ ] 4.2 `app/e2e/session-tolerance.spec.js`: `#open-sessions` nach dem Reload der Zusammenfassung durch `#stats-back` ersetzen. `app/e2e/navigation.spec.js` und `app/e2e/sync.spec.js` prüfen, dass ihre `#open-sessions`-Klicks weiterhin auf das Setup zeigen; nur bei Bedarf anpassen.
- [ ] 4.3 `cd app && npm run build && npm run test:e2e` grün inklusive `navigation-hub.spec.js`, `navigation.spec.js`, `session-tolerance.spec.js`, `session-flow.spec.js`, `voice-input.spec.js`, `csv-export.spec.js`, `sync.spec.js`, `settings-index.spec.js`.

## Gruppe 5 — Design, Validierung, Abschluss

- [ ] 5.1 `DESIGN.md`: Navigation präzisieren (Chevron auf Sessions/Zusammenfassung, „Beenden“ im Session-Kopf, Einstellungen als Fußaktion im Verlauf), Layout um die Kennzahlenzeile ergänzen; kein neues Token, keine neue Fläche.
- [ ] 5.2 Sichtprüfung bei 390×844 und 320×700: Kopfzeilen 57 px, Titel nicht vom Chevron überdeckt, Session-Kopf nicht umbrechend, Kennzahlenzeile lesbar, Leerzustand unverändert. Screenshots als Beleg.
- [ ] 5.3 Scope-Guard prüfen: Die Einstellungen sind visuell unverändert (Header-Markup vor/nach dem Refactor vergleichen, bestehende `settings-index.spec.js`-Geometrie-Tests grün); keine Route, kein Screen und keine Abhängigkeit hinzugefügt.
- [ ] 5.4 `openspec validate navigation-history-hub --strict` erfolgreich.
- [ ] 5.5 Finales Gate: `cd app && npm run build && npm run test:e2e && npm test` — Build exit 0, E2E 0 failures, Vitest grün.
