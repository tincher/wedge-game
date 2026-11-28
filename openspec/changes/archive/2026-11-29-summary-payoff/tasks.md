# Tasks

## Gruppe 1 — Einheiten-Wahrheit (P0)

- [x] 1.1 `app/src/logic/units.js`: `formatDistance(value, fromUnit, toUnit, { maxFractionDigits = 1 })` mit `Intl.NumberFormat('de-DE')` (Komma, höchstens eine Stelle, kein `,0`); `displayValue` bleibt unverändert der Ganzzahl-Formatierer. `app/src/logic/units.test.js` ergänzen (5 m → „5,5 yd“, gleiche Einheit → kein zweiter Wert, 100 yd → „91,4 m“).
- [x] 1.2 `app/src/ui/statsView.js`: Ziel/Ist je Zeile über `displayValue(shot.x, shot.unit, unit)` rendern; Meta-Zeile „Entfernungen in Yards“/„Entfernungen in Metern“ unmittelbar unter dem Kopf; Toleranzzeile „Toleranz: ±5 m · 5,5 yd“ (gleiche Einheit: „±5 yd“; Prozent: „10 % der Ziel-Distanz“).
- [x] 1.3 `app/src/style.css`: `.stats-unit` als leise Meta-Zeile (0.8125rem, Flag Shadow); keine neue Fläche.

## Gruppe 2 — Verdikt pro Schlag (P1)

- [x] 2.1 `app/src/logic/stats.js`: `shotVerdict(shot, options)` exportieren — exakte Entscheidung über `isWithinTolerance`, Δ aus den angezeigten Werten, Richtung „zu weit“/„zu kurz“, Unter-1-Einheit-Dezimalfall; `computeStats` unverändert lassen. `app/src/logic/stats.test.js` ergänzen (Grenzfall 5,4/5,6 yd bei 5 m, Δ 0, Rundung).
- [x] 2.2 `app/src/ui/statsView.js`: Spalte `#` entfernen, Kopf `Ziel · Ist · Ergebnis · Aktion`; Ergebnis-Zelle mit Marke `✓`/`×` (Sight Green/Flag Shadow als Schrift), sichtbarem Delta und Richtung, screenreader-Text „Innerhalb der Schwelle“/„Außerhalb der Schwelle“; Zeilenaktion `aria-label="Schlag <n> bearbeiten"`.
- [x] 2.3 `app/src/style.css`: `.shot-verdict`, `.verdict-mark` (Schrift, keine Fläche), `tabular-nums`.

## Gruppe 3 — Tabelle im Design-System und Reflow (P1)

- [x] 3.1 `app/src/style.css`: `.shots-table` mit den `stats-table`-Metriken (0.9375rem, 10px 8px, Haarlinie, gedämpfte 500er-Köpfe); `.distance` als `nowrap`-Span; Aktionen ≥44 px mit ≥12 px Abstand.
- [x] 3.2 `app/src/style.css`: `.shots-table-wrap { container-type: inline-size }`, Container-Query unter ~20em für die zweizeilige Zeile („Ziel → Ist“, darunter „Ergebnis + Aktion“); bei 200 % Text greift dieselbe Regel, kein px-Breakpoint.
- [x] 3.3 `app/src/ui/statsView.js`: `table` in `.shots-table-wrap` legen und Zellen mit `<span class="distance"><span class="value">…</span> <span class="unit">…</span></span>` ausgeben.

## Gruppe 4 — Editor-Zustand (P1)

- [x] 4.1 `app/src/ui/statsView.js`: Editor als eigene Unterzeile `<tr class="shot-edit-row">` mit Feld (Token `input-field`, 1rem, ≥44 px), Einheiten-Suffix, Aktionen „Speichern“/„Abbrechen“/„Löschen“; Datenzeile bleibt sichtbar und höhenstabil.
- [x] 4.2 `app/src/ui/statsView.js`: Validierung beim Speichern — leer/0/negativ/nicht numerisch: kein Callback, `role="alert"`-Meldung „Bitte eine Distanz größer als 0 eingeben.“, `aria-invalid="true"`, Fokus im Feld; gültig: `convert(value, unit, shot.unit)` und `onUpdateShot(shotId, { actualDistance })` ungerundet.
- [x] 4.3 `app/src/style.css`: `.shot-edit-row`, `.shot-edit-input` (Night Turf, 1px, 10px Radius, 1rem, ≥44 px), gestapelte Aktionen mit ≥12 px Abstand; `.error` für die Meldung.

## Gruppe 5 — Sicheres Löschen mit Rückgängig (P0)

- [x] 5.1 `app/src/repos/shotsRepo.js`: `restoreShot(shot)` (db.put des gemerkten Datensatzes, gleiche ID/`syncStatus`); `app/src/repos/repos.test.js` ergänzen (Wiederherstellen ändert keine anderen Datensätze, `synced` bleibt `synced`).
- [x] 5.2 `app/src/ui/app.js`: `handleDeleteShotFromStats` merkt den Datensatz vor dem Löschen, hält ihn ~5 s im State, rendert die Snackbar und bietet `onUndoDeleteShot`; Undo ruft `restoreShot` + `refreshSessionShots`; Fokus nach Löschen auf „Rückgängig“, nach Undo auf der Zeilenaktion; Fenster endet beim Verlassen der Ansicht.
- [x] 5.3 `app/src/style.css`: `.undo-snackbar` in der Zusammenfassung (bestehende Optik, `role="status"`), Undo-Button ≥44 px.
- [x] 5.4 `app/src/ui/statsView.test.js`/`app/src/ui/app.test.js`: Ruhezeile ohne Löschaktion, Löschen aus dem Editor, Snackbar-Text, Undo-Aufruf und Fokus.

## Gruppe 6 — Browser-Regression

- [x] 6.1 `app/e2e/summary-payoff.spec.js` schreiben: Metern-Session in Yards/Metern (`seedSecurityData`), exaktes Urteil an der 5-m-Schwelle, Ruhezeilen ohne Löschen + Undo, Editor-Metrik/Validierung/Rückrechnung, 320 px und 200 % Text; Helfer `app/e2e/helpers/voiceMocks.js`, `app/e2e/helpers/settings.js`, `app/e2e/helpers/securityData.js`.
- [x] 6.2 `cd app && npm run test:e2e` grün, inklusive `summary-payoff.spec.js` und der bestehenden `navigation-hub.spec.js`, `session-tolerance.spec.js`, `csv-export.spec.js`, `security.spec.js`, `setup-card.spec.js`.

## Gruppe 7 — Verifikation

- [x] 7.1 `DESIGN.md`: Schlagliste als Verdikt-Liste präzisieren (vier Spalten, Ergebnis-Anatomie, zweizeiliger Reflow, Löschen nur im Editor) — kein neues Token.
- [x] 7.2 `openspec validate summary-payoff --strict` erfolgreich.
- [x] 7.3 Finales Gate: `cd app && npm run build && npm test && npm run test:e2e` — Build exit 0, Vitest grün, E2E 0 failures.
