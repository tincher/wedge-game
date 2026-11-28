# Tasks

## Gruppe 1 — Spezifikationen

- [ ] 1.1 Delta `specs/screen-routing/spec.md`: URL-Schema, Verlauf (Back/Forward/erster Screen), Deep-Link/Reload (auch offline), In-App-Zurück ohne Doppel-Einträge, Entwurfssicherheit, keine History-Einträge aus In-Place-Renders.
- [ ] 1.2 Delta `specs/e2e-tests/spec.md` im WHEN/THEN-Stil von `openspec/specs/e2e-tests/spec.md`, mit Nennung von `app/e2e/navigation.spec.js` und dem Szenario „Alle E2E-Tests laufen grün“.
- [ ] 1.3 `openspec validate browser-history-navigation --strict` ausführen.

## Gruppe 2 — Router und App-Integration

- [ ] 2.1 `app/src/ui/router.js`: `parseHash`, `formatRoute` (deutsches Slug-Schema, Setup ohne Fragment), `createRouter` mit Push/Replace, `popstate`/`hashchange`, Index-Marke im History-State, `back(fallback)` mit sofortiger Anwendung und unterdrücktem Folge-Pop, Kanonisierung unbekannter Routen.
- [ ] 2.2 `app/src/ui/app.js`: Initial-Route aus der URL anwenden (statt immer Setup zu rendern); `applyRoute` als einzige Stelle, die `state.view`/`state.configScreen` setzt, inklusive Datenladen, Serialisierung, Fokus und Entwurfsverwerfen beim Verlassen der Einstellungen.
- [ ] 2.3 Navigationen umstellen: `openConfig`, `navigateConfig`, `backFromConfig`, Setup-/Sessions-/Stats-Handler, `handleStartSession`, `handleEndSession` (Replace auf Statistik), `openSessionReview`; Session-/Statistik-Deep-Link aus IndexedDB wiederherstellen, beendete Session auf Statistik umleiten, laufende Session fortsetzen, Mikrofon/Countdown beim Verlassen stoppen.
- [ ] 2.4 Keine zusätzliche Abhängigkeit, keine View-/Style-/Server-Änderung.

## Gruppe 3 — Unit-Tests

- [ ] 3.1 `app/src/ui/router.test.js`: Parse/Format jeder Route, Roundtrip, unbekannte/leere Route, initialer Deep-Link ohne neuen Eintrag, Push bei Navigation, kein Eintrag bei gleicher Route, Back wendet sofort an und unterdrückt den Folge-Pop, Pop/Forward wendet die URL-Route an, Back auf Index 0 ersetzt ohne Eintrag (History-Länge unverändert).
- [ ] 3.2 `app/src/ui/app.test.js`: Fake-History/Fake-Location im Setup; Tests für Deep-Link-Start in einer Einstellungs-Unterseite, einen History-Eintrag pro Screen-Wechsel, Entwurfsverwerfen beim Verlassen der Einstellungen und Erhalt beim Wechsel Index ↔ Unterseite.
- [ ] 3.3 Gate: `cd app && npm test` grün.

## Gruppe 4 — E2E und Verifikation

- [ ] 4.1 `app/e2e/navigation.spec.js`: Einstellungen öffnen → URL `#/einstellungen` → Browser-Back → Setup; Sessions öffnen → `#/sessions` → Back → Setup; Forward stellt den Screen wieder her; Einstellungs-Unterseite im Verlauf (Index → Unterseite → Back → Index → Back → Setup); Deep-Link-Reload (`#/einstellungen/sync` und `#/sessions`) inklusive offline nach aktivem Service Worker; In-App-Zurück aktualisiert die URL und legt keine Doppeleinträge an; Entwurf überlebt Index ↔ Unterseite; Session-/Statistik-Deep-Link (Reload setzt die laufende Session fort, Statistik lädt aus IndexedDB); Bestandsfluss (Schläger anlegen) unverändert.
- [ ] 4.2 Gate: `cd app && npm run test:e2e` grün (baut das Bundle) inklusive `navigation.spec.js`; bestehende Specs unverändert grün.
- [ ] 4.3 Abschluss: `cd app && npm test`, `cd app && npm run test:e2e`, `openspec validate browser-history-navigation --strict`; `git status` ohne Scratch-Dateien.
- [ ] 4.4 Commits: Specs, Routing, Unit-Tests, E2E getrennt auf `fix/browser-back-navigation`.
