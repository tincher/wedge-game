# Tasks

## Gruppe 1 — Lokaler Merker

- [x] 1.1 `app/src/ui/firstRunHints.js` anlegen: `HITRATE_EXPLANATION_KEY = 'wedge.hitrateExplanationShown'`, `wasHitrateExplanationShown(storage)` und `rememberHitrateExplanation(storage)` mit `try/catch` und optional injizierbarem Storage.
- [x] 1.2 `app/src/ui/firstRunHints.test.js`: ungesetzter Merker, gesetzter Merker, Storage ohne `getItem`/`setItem` und werfender Storage (privater Modus) dürfen das Rendern nicht brechen.

## Gruppe 2 — Trefferquote-Karte

- [x] 2.1 `app/src/ui/statsView.js`: zweite Karte `Trefferquote` nennen; Schwellenzeile `innerhalb <Wert> <Einheit>` über `formatDistance` bzw. `innerhalb <Wert> % der Ziel-Distanz`; bei fehlender Schwelle Wert `–` und `ohne Schwelle` statt `0 %`.
- [x] 2.2 `app/src/ui/statsView.js`: Erklärsatz „Sie zählt die Schläge, die innerhalb der Schwelle am Ziel liegen.“ beim ersten Anzeigen sichtbar rendern, Merker setzen und die Karte als `role="group"` mit `aria-labelledby`/`aria-describedby` auszeichnen; nach dem ersten Mal den Satz nur als `sr-only` behalten.
- [x] 2.3 `app/src/style.css`: Schwellen- und Erklärzeile in `.stat-card` (0,75 rem, gedämpft, `overflow-wrap`/Hyphenation), kein neues Token, kein neues Raster.
- [x] 2.4 `app/src/ui/statsView.test.js`: Label, absolute Schwelle umgerechnet, gleiche Einheit, Prozent-Modus, Erklärung beim ersten Mal, Erklärung nach gesetztem Merker nur `sr-only` plus `aria-describedby`, Altdaten ohne Schwelle.

## Gruppe 3 — Browser-Regression

- [x] 3.1 `app/e2e/tolerance-explanation.spec.js` schreiben: Label und `innerhalb 5,5 yd` (`seedSecurityData`), Erklärung beim ersten Anzeigen, nach Reload visuell ausgeblendet und per `aria-describedby` erreichbar, Altdaten `–`/`ohne Schwelle`, 320 px und 200 % Text ohne horizontalen Überlauf.
- [x] 3.2 `cd app && npm run test:e2e` grün, inklusive `tolerance-explanation.spec.js`, `summary-payoff.spec.js`, `navigation-hub.spec.js`, `session-tolerance.spec.js` und `csv-export.spec.js`.

## Gruppe 4 — Verifikation

- [x] 4.1 `openspec validate tolerance-explanation --strict` erfolgreich.
- [x] 4.2 `openspec validate --all --strict` erfolgreich.
- [x] 4.3 Finales Gate: `cd app && npm run build && npm test && npm run test:e2e` — Build exit 0, Vitest grün, E2E 0 failures.
