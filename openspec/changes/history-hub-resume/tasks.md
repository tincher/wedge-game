# Tasks

## Gruppe 1 — Live-Zustand und Fortsetzen (P0)

- [ ] 1.1 `app/src/ui/app.js`: `renderSessionsView` bekommt getrennte Callbacks `onOpenSession` (nur `endedAt`) und `onResumeSession` (offen); `onResumeSession` navigiert mit `router.navigate({ view: 'session', sessionId })` und ruft nie `openSessionReview`. Banner-Ziel und `onCreateClub` (`navigateConfig('clubs')`) durchreichen; `clubs`/`hasClubs` an die View geben.
- [ ] 1.2 `app/src/ui/sessionsView.js`: offene Zeile als `Läuft · N Schlag/Schläge` mit `Sight-Green`-Text und zugänglichem Namen `… läuft`; `Fortsetzen`-Affordanz; `#history-live-banner` `Session läuft seit HH:MM · Fortsetzen` (neueste offene Session, lokale Zeit, `HH:MM` zweistellig) auch ohne abgeschlossene Session.
- [ ] 1.3 `app/src/style.css`: Live-Markierung als Text/Farbe, Banner als ruhige Zeile mit ≥44-px-Trefferfläche, keine zweite grüne Fläche.
- [ ] 1.4 `app/src/ui/sessionsView.test.js`: offene Zeile rendert `Läuft · 2 Schläge` und `1 Schlag`; Klick ruft `onResumeSession`, nicht `onOpenSession`; Banner-Markup und Zeitformat; kein Banner ohne offene Session.
- [ ] 1.5 `app/src/ui/app.test.js`: offene Session im Hub navigiert zu `#/session/<id>` und setzt kein `SESSION_ENDED`; abgeschlossene Session ruft weiterhin `openSessionReview`.

## Gruppe 2 — Kennzahlen: Scope, Basis, Schwelle (P1)

- [ ] 2.1 `app/src/logic/historyStats.js`: `computeHistoryStats` um `scorableShotCount`, `withinCount`, `openSessionCount`, `hasUniformTolerance` und `toleranceLabel` (bzw. äquivalente Felder) erweitern; pro-Schlag-Prüfung unverändert über die Session-Schwelle, keine neue Ø-Abweichung.
- [ ] 2.2 `app/src/ui/sessionsView.js`: Karten `Abgeschlossen`, `Schläge`, `Trefferquote`; Trefferquote mit `X von Y Schlag/Schlägen` und `± <Wert> <Einheit>` bzw. `Schwellen je Session`; `–` + `keine bewertbaren Schläge` ohne Basis; Scope-Zeile `N abgeschlossen · M offen` nur bei gemischtem Bestand.
- [ ] 2.3 `app/src/logic/historyStats.test.js`: Basis/Quote, gleiche und gemischte Schwellen, Legacy, offene Sessions, keine bewertbaren Schläge, 0/1/2 Schläge-Singular.
- [ ] 2.4 `app/src/ui/sessionsView.test.js`: Labels, Basis, Schwelle, Scope-Zeile, Dash-Fall, Grundlinien-Markup (gemeinsamer Label-Slot), Legacy-Hinweis unverändert.

## Gruppe 3 — Zeilenergebnis, Gruppierung und Sortierung (P1)

- [ ] 3.1 `app/src/logic/historyStats.js`: reine Funktion für das Session-Ergebnis (`X von Y in Schwelle`, `ohne Schwelle`, `keine Schläge`) auf Basis derselben Schwellen-Logik; keine Duplikation der Trefferprüfung.
- [ ] 3.2 `app/src/ui/sessionsView.js`: Ergebnis pro abgeschlossener Zeile; Segment-Control `Neueste` / `Schläger`; Tagesgruppen `Heute`, `Gestern`, `Diese Woche`, `Älter`; Schläger-Gruppen nach neuester Session absteigend, innerhalb neueste zuerst; Wahl nicht persistieren.
- [ ] 3.3 `app/src/style.css`: Gruppenüberschriften, Segment-Control (≥44 px, `aria-pressed`), Ergebniszeile; `tabular-nums` für Zahlen.
- [ ] 3.4 `app/src/ui/sessionsView.test.js`: Ergebnis-Varianten, Tagesgruppen-Reihenfolge, Schläger-Gruppen, Umschalten, `1 Schlag`/`N Schläge`, keine Persistenz.

## Gruppe 4 — 200 % Text und Leerzustand (P1/P2)

- [ ] 4.1 `app/src/ui/viewHeader.js`/`app/src/style.css`: Chevron-Spalte bei jeder Textgröße reservieren (mindestens 44 px Control plus kleiner Abstand), Titel bleibt einzeilig, überlappt nie den Chevron und wird bei physischem Platzmangel mit Ellipse gekürzt; bei „Deine Sessions“/390 px/32 px vollständig sichtbar.
- [ ] 4.2 `app/src/style.css`: KPI-Grid rem-basiert (`repeat(auto-fit, minmax(min(100%, 5.5rem), 1fr))` oder gleichwertig, damit 320/390 px normal drei Spalten und 200 % eine Spalte ergeben), fester zweizeiliger Label-Slot, Werte auf gemeinsamer Grundlinie, 16-px-Rinnenabstand; bei 200 % einspaltig, kein horizontaler Überlauf.
- [ ] 4.3 `app/src/ui/sessionsView.js`: Leerzustand mit Schlägern (`Noch keine Sessions` + zwei Erklärsätze + `Neue Session` primär) und ohne Schläger (`Lege zuerst einen Schläger an. Ohne Schläger kann keine Session starten.` + `Ersten Schläger anlegen`, kein `Neue Session`).
- [ ] 4.4 `app/src/ui/sessionsView.test.js`/`app/src/ui/app.test.js`: Leerzustand-Varianten, CTA-Ziel und `onCreateClub`; die Header-Geometrie bleibt der E2E-Messung in `app/e2e/history-resume.spec.js` vorbehalten, weil jsdom kein Layout berechnet.
- [ ] 4.5 `app/src/style.css`/`app/src/ui/sessionsView.js`: 320 px normal und 390 px/32 px mit neun Zeilen ohne horizontalen Überlauf; keine abgeschnittenen KPI-Labels.

## Gruppe 5 — E2E und bestehende Specs

- [ ] 5.1 `app/e2e/helpers/sessionData.js`: deterministischen Fixture-Helfer für abgeschlossene Sessions/Schläge (bekannte Schwellen, Zeitpunkte, Clubs) ergänzen; `ageSession`, `stripSessionTolerance`, `readSession` unverändert lassen.
- [ ] 5.2 `app/e2e/history-resume.spec.js` neu: Live-Zeile/Banner → `#/session/<id>` und `endedAt` bleibt null; KPI-Scope `N abgeschlossen · M offen`; Basis/Schwelle/gemischte Schwellen; Zeilenergebnis; Tages-/Schläger-Gruppierung; Leerzustand mit/ohne Schläger; 200-%-Header, gestapelte KPI und neun Zeilen ohne Überlauf. Viewport 390×844, Helfer aus `voiceMocks.js`, `settings.js`, `sessionData.js`.
- [ ] 5.3 `app/e2e/navigation-hub.spec.js`: bestehende Assertions auf `Abgeschlossen`/`Trefferquote`/neue Basis und den neuen Leerzustand migrieren; die bisherigen Zusicherungen (offene Session bleibt aus KPI, 25-h-Auto-Close, Deep-Link, Header-Geometrie) nicht abschwächen.
- [ ] 5.4 `cd app && npm run build && npm test` grün.
- [ ] 5.5 `cd app && npm run test:e2e` grün, inklusive `history-resume.spec.js` und `navigation-hub.spec.js` (0 failures).

## Gruppe 6 — Doku und Verifikation

- [ ] 6.1 `DESIGN.md`: Verlauf-Abschnitt (KPI-Labels, Basis/Schwelle, Live-Zeile, Gruppen/Sortierung, Leerzustand) und Kopf-Abschnitt (Chevron-Reservierung bei jeder Textgröße) an den Vertrag anpassen; kein neues Token.
- [ ] 6.2 `openspec validate history-hub-resume --strict` erfolgreich.
- [ ] 6.3 Finales Gate: `cd app && npm run build && npm run test:e2e && npm test` — Build exit 0, E2E 0 failures, Vitest grün; geprüfte Specs: `app/e2e/history-resume.spec.js`, `app/e2e/navigation-hub.spec.js`, `app/e2e/navigation.spec.js`, `app/e2e/session-tolerance.spec.js`, `app/e2e/offline.spec.js`.
