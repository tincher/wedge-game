# Tasks

## Gruppe 1 — Planungsartefakte

- [x] 1.1 `openspec/changes/summary-session-identity/proposal.md`, `design.md`, Delta-Specs (`session-stats`, `e2e-tests`) und diese Task-Liste nach dem Muster der archivierten Changes anlegen; die Nutzerentscheidung (Metazeile im Inhalt, Kopf unverändert) und die Format-/Altdaten-/Umbruch-/SR-Entscheidungen begründen.

## Gruppe 2 — Metazeile in der Zusammenfassung

- [x] 2.1 `app/src/ui/statsView.js`: `sessionIdentity(session)` als reine Ableitung — Schläger aus `clubName` (Fallback `Unbekannter Schläger`), Datum aus `startedAt` über `Intl.DateTimeFormat('de-DE', { weekday: 'short', day: 'numeric', month: 'short' })` mit `formatToParts` zu `Sa, 28. Nov`, Dauer aus `startedAt`/`endedAt` (`Math.round`, `unter 1 min` unter einer Minute); fehlende/ungültige Zeitstempel lassen das jeweilige Segment entfallen, nie `0 min`.
- [x] 2.2 `app/src/ui/statsView.js`: Metazeile direkt nach `renderViewHeader` und vor `.stats-unit` rendern; sichtbare Segmente als Schläger/Datum (`<time datetime>`) /Dauer, Trenner `·` mit geschütztem Leerzeichen davor; `aria-describedby="summary-identity"` am bestehenden `h1` setzen (ohne `viewHeader.js` zu ändern) und die Zeile als `role="group"` mit voll ausgeschriebener `aria-label` auszeichnen.
- [x] 2.3 `app/src/style.css`: `.summary-identity` als leise, umbrechende Zeile (`overflow-wrap: anywhere`, Schläger hervorgehoben, Datum/Dauer `nowrap`); kein neues Token, keine Änderung an Kopf, Karten oder Tabellen.

## Gruppe 3 — Unit-Tests

- [x] 3.1 `app/src/ui/statsView.test.js`: Metazeile mit Schläger/Datum/Dauer und Reihenfolge unter dem Titel; lokale Zeitzone über einen festen Zeitstempel; Rundung (`12 min`, `unter 1 min`); offene Session ohne `endedAt` (kein `0 min`); fehlendes/ungültiges `startedAt`; fehlender Schlägername; `aria-describedby` am `h1` und voll ausgeschriebene `aria-label` der Gruppe; kein horizontaler Überlauf ist E2E-Sache.

## Gruppe 4 — Browser-Regression

- [x] 4.1 `app/e2e/summary-identity.spec.js` schreiben: Metazeile einer im Verlauf angetippten Session (gleicher Schläger, gleiches lokales Datum, gleiche gerundete Dauer), offene Session über `#/statistik/<id>` ohne Dauer, Altdaten ohne Schläger/Datum, langer Schlägername bei 320 px und 200 % Text ohne Überlauf und mit unverändertem 57-px-Kopf, `aria-describedby`/Gruppenbeschreibung ohne zusätzliche Live-Region; Helfer `app/e2e/helpers/voiceMocks.js`, `app/e2e/helpers/settings.js`, `app/e2e/helpers/securityData.js`.
- [x] 4.2 `cd app && npm run test:e2e` grün, inklusive `summary-identity.spec.js`, `summary-payoff.spec.js`, `navigation-hub.spec.js` und `history-resume.spec.js`.

## Gruppe 5 — Verifikation

- [x] 5.1 `openspec validate summary-session-identity --strict` erfolgreich.
- [x] 5.2 `openspec validate --all --strict` erfolgreich.
- [x] 5.3 Finales Gate: `cd app && npm run build && npm test && npm run test:e2e` — Build exit 0, Vitest grün, E2E 0 failures.
- [x] 5.4 `docs/critique-roadmap.md` Abschnitt 7: Session-Identität als entschieden/umgesetzt markieren (Form, Link auf den Change, kein neuer Scope); kleine deutsche Commits auf `merry-mongoose`, nichts gepusht, Hook nicht umgangen.
