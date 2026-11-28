# Testabdeckung: navigation-history-hub

Stand: Audit nach Gruppe 6. Jede `#### Scenario`-Zeile der Delta-Specs ist unten
einer ausführenden Prüfung zugeordnet. „Playwright“ heißt: das Szenario wird im
Browser bei 390×844 (oder der genannten Breite) durchgespielt. Reine Logik und
Server-Persistenz bleiben bewusst bei Vitest bzw. pytest.

Die Verlaufsdaten entstehen in den Browser-Tests über die echte UI
(`startSession`, vorbefülltes Ziel bestätigen, beenden). Nur die Zeitstempel
(`ageSession`) und die Altdatenform (`stripSessionTolerance`) werden in
`app/e2e/helpers/sessionData.js` direkt in IndexedDB geschrieben – beides ist
Teil des jeweiligen Szenarios und nicht anders erreichbar.

## `specs/e2e-tests/spec.md` — 12 Szenarien

| Szenario | Test | Art | Status |
| --- | --- | --- | --- |
| Kennzahlenzeile zählt abgeschlossene Sessions | `app/e2e/navigation-hub.spec.js` › the KPI row counts the two completed sessions | Playwright | abgedeckt |
| Offene Session verändert die Kennzahlen nicht | `app/e2e/navigation-hub.spec.js` › a fresh open session stays out of the KPI row but in the list | Playwright | abgedeckt |
| 25 Stunden alte Session wird beim Reload geschlossen | `app/e2e/navigation-hub.spec.js` › a 25 hour old open session is closed on reload and redirects to its summary | Playwright | abgedeckt |
| Undo ist aus der Session-Ansicht entfernt | `app/e2e/navigation-hub.spec.js` › undo is gone from every reachable session state | Playwright | abgedeckt |
| Kopf-Geometrie auf Sessions und Zusammenfassung | `app/e2e/navigation-hub.spec.js` › sessions and summary share the 57 px header geometry | Playwright | abgedeckt |
| Setup-Kopf bleibt bei 320 px einzeilig | `app/e2e/navigation-hub.spec.js` › the setup header stays on one line at 390 and 320 px | Playwright | abgedeckt |
| Zurück aus der Zusammenfassung ohne neuen Eintrag | `app/e2e/navigation-hub.spec.js` › back from the summary returns to the list without a new history entry | Playwright | abgedeckt |
| Einstellungen kennen ihren Ursprung | `app/e2e/navigation-hub.spec.js` › the settings index knows whether the list or the summary opened it | Playwright | abgedeckt |
| Deep-Link auf die Zusammenfassung fällt auf Setup zurück | `app/e2e/navigation-hub.spec.js` › a deep link to the summary falls back to the setup without stacking | Playwright | abgedeckt |
| Beenden liegt im Session-Kopf | `app/e2e/navigation-hub.spec.js` › end session lives in the session header, the lower block only continues the loop | Playwright | abgedeckt |
| Fokus nach Navigation | `app/e2e/navigation-hub.spec.js` › navigation moves the focus onto the visible heading | Playwright | abgedeckt |
| Alle E2E-Tests laufen grün | `cd app && npm run test:e2e` | Playwright (Gate) | abgedeckt |

## `specs/practice-session/spec.md` — 13 Szenarien

| Szenario | Test | Art | Status |
| --- | --- | --- | --- |
| Alte Session wird zum Zeitpunkt der letzten Aktivität geschlossen | `app/src/logic/staleSessions.test.js` › uses the latest shot instead of startedAt when a shot is newer; `app/e2e/navigation-hub.spec.js` › a 25 hour old open session is closed on reload and redirects to its summary (asserts `endedAt === past`) | Vitest + Playwright | abgedeckt |
| Alte Session ohne Schläge nutzt den Startzeitpunkt | `app/src/logic/staleSessions.test.js` › keeps a session at 23 hours and closes one at 25 hours (no shots, `endedAt` = `startedAt`) | Vitest | abgedeckt (reine Logik) |
| Junge offene Session bleibt offen | `app/src/logic/staleSessions.test.js` › keeps a session at 23 hours and closes one at 25 hours; `app/e2e/navigation-hub.spec.js` › a fresh open session stays out of the KPI row but in the list; `app/e2e/navigation.spec.js` › a running session survives a reload and its stats survive another | Vitest + Playwright | abgedeckt |
| Ungültige Zeitstempel bleiben unangetastet | `app/src/logic/staleSessions.test.js` › leaves sessions without a usable timestamp untouched | Vitest | abgedeckt (reine Logik) |
| Schließen funktioniert offline | `app/e2e/offline.spec.js` › a stale session closes offline and a full session still works in flight mode (endedAt = last activity, `syncStatus` = pending); `server/tests/test_db.py` › test_session_upsert_fills_late_ended_at_and_never_erases_it (Übertragung des Endes) | Playwright + pytest | abgedeckt |
| Geschlossene Session ist nicht mehr fortsetzbar | `app/e2e/navigation-hub.spec.js` › a 25 hour old open session is closed on reload and redirects to its summary (Redirect + kein Numpad) | Playwright | abgedeckt |
| Beenden während Spracherkennung | `app/src/ui/app.test.js` › ends the session and stops voice capture; `app/src/ui/app.test.js` › discards the pending draft when the session ends before it is confirmed; `app/e2e/navigation-hub.spec.js` › the primary action opens the countdown and does not end the session (Beenden im Countdown) | Vitest + Playwright | abgedeckt |
| Beenden im Eingabemodus | `app/e2e/navigation-hub.spec.js` › end session lives in the session header, the lower block only continues the loop (Kopf oben rechts, „Weiter“ unten, Beenden nicht im unteren Block, Klick beendet) | Playwright | abgedeckt |
| Fehlgriff auf der primären Aktion beendet nichts | `app/e2e/navigation-hub.spec.js` › the primary action opens the countdown and does not end the session; `app/src/state/sessionMachine.test.js` › transitions awaiting-result -> confirming-countdown on inputValue | Playwright + Vitest | abgedeckt |
| Beenden im Countdown | `app/e2e/navigation-hub.spec.js` › the primary action opens the countdown and does not end the session (zweite Hälfte: `#end-session` → Zusammenfassung) | Playwright | abgedeckt |
| Kopf-Aktion ist ausreichend groß | `app/e2e/navigation-hub.spec.js` › end session lives in the session header, the lower block only continues the loop (≥ 44 px, vollständig im Kopf) | Playwright | abgedeckt |
| Spielen im Flugmodus | `app/e2e/offline.spec.js` › a stale session closes offline and a full session still works in flight mode (zweite Hälfte: Session starten, Schlag erfassen, beenden) | Playwright | abgedeckt |
| iOS erfordert HTTPS für Service-Worker | — | — | **nicht abgedeckt (Plattform):** Safari registriert den Worker außerhalb eines sicheren Kontexts nicht; Chromium unter Playwright kann diesen Safari-Pfad nicht ausführen. Die Anforderung ist im README/AGENTS.md dokumentiert und wird vom HTTPS-Preview-Workflow getragen. |

## `specs/screen-routing/spec.md` — 12 Szenarien

| Szenario | Test | Art | Status |
| --- | --- | --- | --- |
| Setup-Kopf bei 390 px | `app/e2e/navigation-hub.spec.js` › the setup header stays on one line at 390 and 320 px | Playwright | abgedeckt (neu) |
| Setup-Kopf bleibt bei 320 px einzeilig | `app/e2e/navigation-hub.spec.js` › the setup header stays on one line at 390 and 320 px | Playwright | abgedeckt |
| Unterseiten bleiben einzeilig | `app/e2e/navigation-hub.spec.js` › sessions and summary share the 57 px header geometry; `app/e2e/settings-index.spec.js` › the header keeps one height and a centred title on every settings screen | Playwright | abgedeckt |
| Zurück aus einer Unterseite | `app/e2e/navigation.spec.js` › in-app back updates the URL without stacking an entry; `app/e2e/navigation.spec.js` › a settings sub-screen is its own history entry (Wachstum beim Öffnen) | Playwright | abgedeckt |
| Zurück aus dem Index zum Ursprung | `app/e2e/settings-index.spec.js` › back from the index returns to the stats view it was opened from; `app/e2e/navigation-hub.spec.js` › the settings index knows whether the list or the summary opened it | Playwright | abgedeckt |
| Zurück aus dem Index in die Sessions-Liste | `app/e2e/navigation-hub.spec.js` › the settings index knows whether the list or the summary opened it; `app/src/ui/app.test.js` › opens the settings from the sessions overview and returns to the list | Playwright + Vitest | abgedeckt |
| Zurück in die Sessions-Liste ohne neuen Eintrag | `app/e2e/navigation-hub.spec.js` › back from the summary returns to the list without a new history entry | Playwright | abgedeckt |
| Zurück aus der Zusammenfassung zum Setup | `app/e2e/navigation-hub.spec.js` › the KPI row counts the two completed sessions (`#stats-back` nach Session-Ende → Setup) | Playwright | abgedeckt |
| Deep-Link-Zurück ersetzt statt zu stapeln | `app/e2e/navigation.spec.js` › a deep-linked settings sub-screen survives a reload (Zurück ersetzt durch den Index); `app/e2e/navigation-hub.spec.js` › the hub chevron and a deep-linked hub replace instead of stacking; `app/e2e/navigation-hub.spec.js` › a deep link to the summary falls back to the setup without stacking | Playwright | abgedeckt |
| In-Place-Render erzeugt keinen Eintrag | `app/e2e/navigation.spec.js` › in-place renders (sync save) add no history entry | Playwright | abgedeckt |
| Entwurf überlebt Index und Unterseite | `app/e2e/navigation.spec.js` › a settings draft survives index and sub-screen navigation; `app/e2e/settings-reload-drafts.spec.js` › a settings draft survives a full reload and never stores the secret | Playwright | abgedeckt |
| Verlassen der Einstellungen verwirft den Entwurf | `app/e2e/navigation.spec.js` › browser back out of the settings dismisses the draft like the back button; `app/e2e/settings-reload-drafts.spec.js` › the draft mirror is cleared on save and when the settings view is left | Playwright | abgedeckt |

## `specs/session-history/spec.md` — 13 Szenarien

| Szenario | Test | Art | Status |
| --- | --- | --- | --- |
| Zwei abgeschlossene Sessions ergeben die Kennzahlen | `app/e2e/navigation-hub.spec.js` › the KPI row counts the two completed sessions; `app/src/logic/historyStats.test.js` › counts completed sessions and their shots | Playwright + Vitest | abgedeckt |
| Offene Sessions zählen nicht | `app/e2e/navigation-hub.spec.js` › a fresh open session stays out of the KPI row but in the list; `app/src/logic/historyStats.test.js` › excludes open sessions and their shots | Playwright + Vitest | abgedeckt |
| Altdaten ohne Schwelle zählen nur bei den Schlägen | `app/e2e/navigation-hub.spec.js` › legacy sessions without a threshold count only as sessions and shots (Karten, „–“, Hinweis); `app/src/logic/historyStats.test.js` › counts legacy shots as shots but not in the hit rate | Playwright + Vitest | abgedeckt (neu) |
| Keine abgeschlossene Session | `app/e2e/navigation-hub.spec.js` › the KPI row is absent while no session has ended (leer und nur offen); `app/src/ui/sessionsView.test.js` › omits the KPI row without a completed session | Playwright + Vitest | abgedeckt (neu) |
| Keine bewertbaren Schläge | `app/e2e/navigation-hub.spec.js` › a completed session without shots shows a dash instead of 0 %; `app/src/ui/sessionsView.test.js` › shows a dash instead of 0 % when nothing is scorable | Playwright + Vitest | abgedeckt (neu) |
| Kennzahlen funktionieren offline | `app/e2e/navigation-hub.spec.js` › the KPI row is computed from local data while offline; `app/e2e/offline.spec.js` › a stale session closes offline and a full session still works in flight mode | Playwright | abgedeckt (neu) |
| Kennzahlen folgen einer Schlag-Korrektur | `app/e2e/navigation-hub.spec.js` › the KPI row follows a shot deleted in the summary | Playwright | abgedeckt (neu) |
| Öffnen vom Setup | `app/e2e/navigation-hub.spec.js` › the KPI row counts the two completed sessions (`#open-sessions`) | Playwright | abgedeckt |
| Öffnen von der Zusammenfassung | `app/e2e/navigation-hub.spec.js` › back from the summary returns to the list without a new history entry | Playwright | abgedeckt |
| Zurück zum Setup | `app/e2e/navigation-hub.spec.js` › the hub chevron and a deep-linked hub replace instead of stacking | Playwright | abgedeckt (neu) |
| Einstellungen aus dem Fuß | `app/e2e/navigation-hub.spec.js` › the settings index knows whether the list or the summary opened it; `app/src/ui/app.test.js` › opens the settings from the sessions overview and returns to the list | Playwright + Vitest | abgedeckt |
| Kopf-Geometrie bei 390 px | `app/e2e/navigation-hub.spec.js` › sessions and summary share the 57 px header geometry | Playwright | abgedeckt |
| Fokus nach Navigation | `app/e2e/navigation-hub.spec.js` › navigation moves the focus onto the visible heading | Playwright | abgedeckt |

## `specs/session-stats/spec.md` — 7 Szenarien

| Szenario | Test | Art | Status |
| --- | --- | --- | --- |
| Zurück in die Sessions-Liste | `app/e2e/navigation-hub.spec.js` › back from the summary returns to the list without a new history entry | Playwright | abgedeckt |
| Zurück nach dem Session-Ende | `app/e2e/navigation-hub.spec.js` › the KPI row counts the two completed sessions | Playwright | abgedeckt |
| Deep-Link-Zurück ersetzt auf Setup | `app/e2e/navigation-hub.spec.js` › a deep link to the summary falls back to the setup without stacking | Playwright | abgedeckt |
| Einstellungen und zurück | `app/e2e/navigation-hub.spec.js` › the settings index knows whether the list or the summary opened it | Playwright | abgedeckt |
| Kein „Alle Sessions“ mehr im Fuß | `app/e2e/navigation-hub.spec.js` › sessions and summary share the 57 px header geometry (Fuß: eine primäre, zwei sekundäre Aktionen); `app/src/ui/statsView.test.js` › offers exactly one primary and two secondary footer actions, no "Alle Sessions" | Playwright + Vitest | abgedeckt |
| Kopf-Geometrie bei 390 px | `app/e2e/navigation-hub.spec.js` › sessions and summary share the 57 px header geometry | Playwright | abgedeckt |
| Fokus nach Navigation | `app/e2e/navigation-hub.spec.js` › navigation moves the focus onto the visible heading | Playwright | abgedeckt |

## `specs/settings-screen/spec.md` — 4 Szenarien

| Szenario | Test | Art | Status |
| --- | --- | --- | --- |
| Aus der Statistik geöffnet kehrt zur Statistik zurück | `app/e2e/settings-index.spec.js` › back from the index returns to the stats view it was opened from | Playwright | abgedeckt |
| Aus der Sessions-Liste geöffnet kehrt zur Liste zurück | `app/e2e/navigation-hub.spec.js` › the settings index knows whether the list or the summary opened it | Playwright | abgedeckt |
| Unterseite kehrt zum Index zurück | `app/e2e/settings-index.spec.js` › each group row opens its own sub-screen and back returns to the index | Playwright | abgedeckt |
| Header bleibt bei 390 px einzeilig und zentriert | `app/e2e/settings-index.spec.js` › the header keeps one height and a centred title on every settings screen | Playwright | abgedeckt |

## `specs/shot-sync/spec.md` — 3 Szenarien

| Szenario | Test | Art | Status |
| --- | --- | --- | --- |
| Offene Session wird nachträglich beendet | `server/tests/test_db.py` › test_session_upsert_fills_late_ended_at_and_never_erases_it (Upsert, Einmaligkeit); `app/src/sync/syncService.test.js` › posts the batch with bearer secret and marks exactly the acked IDs as synced (Client-ACK) | pytest + Vitest | abgedeckt (Server-Persistenz) |
| Ein Ende wird nicht durch null gelöscht | `server/tests/test_db.py` › test_session_upsert_fills_late_ended_at_and_never_erases_it | pytest | abgedeckt (Server-Persistenz) |
| Server-Test deckt den Upsert ab | `varlock run -- uv run --project server pytest` | pytest (Gate) | abgedeckt |

## Gaps closed in this pass

Neu hinzugefügte oder erweiterte Prüfungen (alle grün):

- `app/e2e/navigation-hub.spec.js` › **the setup header stays on one line at 390 and 320 px** — 390-px-Fall ergänzt (der Test prüfte vorher nur 320 px).
- `app/e2e/navigation-hub.spec.js` › **the KPI row is absent while no session has ended** — beide Leerzustände (keine Session, nur offene Session).
- `app/e2e/navigation-hub.spec.js` › **a completed session without shots shows a dash instead of 0 %**.
- `app/e2e/navigation-hub.spec.js` › **legacy sessions without a threshold count only as sessions and shots** — inklusive sichtbarem Hinweis.
- `app/e2e/navigation-hub.spec.js` › **the KPI row follows a shot deleted in the summary**.
- `app/e2e/navigation-hub.spec.js` › **the KPI row is computed from local data while offline**.
- `app/e2e/navigation-hub.spec.js` › **the hub chevron and a deep-linked hub replace instead of stacking**.
- `app/e2e/navigation-hub.spec.js` › **the primary action opens the countdown and does not end the session** — Fehlgriff und Beenden im Countdown.
- `app/e2e/navigation-hub.spec.js` › **end session lives in the session header, the lower block only continues the loop** — Klick auf „Beenden“ im Eingabemodus ergänzt.
- `app/e2e/offline.spec.js` › **a stale session closes offline and a full session still works in flight mode** — Offline-Schließen, Offline-Kennzahlen und kompletter Spielfluss im Flugmodus.
- `app/e2e/navigation.spec.js` › **a deep-linked settings sub-screen survives a reload** — Zurück-Replace auf den Index ergänzt.
- `app/e2e/navigation-hub.spec.js` › **sessions and summary share the 57 px header geometry** — Fuß ohne „Alle Sessions“ im Browser geprüft.
- `app/src/ui/app.test.js` › **discards the pending draft when the session ends before it is confirmed**.
- `app/e2e/helpers/sessionData.js` — gemeinsame Helfer `ageSession`, `stripSessionTolerance`, `readSession` (aus `navigation-hub.spec.js` herausgezogen, damit `offline.spec.js` dieselbe Datengrundlage nutzt).

## Not Playwright on purpose

- **`staleSessions`-Entscheidungen** (23/24/25 h, letzter Schlag vs. `startedAt`, ungültige Zeitstempel): reine Funktion ohne DOM, bleibt in `app/src/logic/staleSessions.test.js`. Der Browser-Fall (Reload/Offline) ist zusätzlich als Playwright-Test abgedeckt.
- **`historyStats`-Berechnung** (Gewichtung, Schwelle der eigenen Session, Altdaten): reine Logik in `app/src/logic/historyStats.test.js`; die sichtbaren Folgen (Karten, „–“, Hinweis) prüfen die Playwright-Tests oben und `sessionsView.test.js`.
- **Session-Upsert des Servers** (`ended_at` setzen, `null` löscht kein Ende): SQLite-Persistenz in `server/tests/test_db.py`; ein Browser-Test würde nur den Server-Stack duplizieren. Der Client-Teil (ACK markiert `synced`) ist in `syncService.test.js` abgedeckt.
- **Header-Zentrierung der Einstellungen**: `settings-index.spec.js` deckt alle fünf Screens bei 390 px ab; `settingsDraftStorage`/`configDraft` bleiben Vitest.
- **iOS-HTTPS-Anforderung**: Plattformverhalten von Safari, in Chromium/Playwright nicht ausführbar (siehe Tabelle `practice-session`).
