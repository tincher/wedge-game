# Tasks

## Group 1 — Local marker

- [x] 1.1 Create `app/src/ui/firstRunHints.js`: `HITRATE_EXPLANATION_KEY = 'wedge.hitrateExplanationShown'`, `wasHitrateExplanationShown(storage)` and `rememberHitrateExplanation(storage)` with `try/catch` and optionally injectable storage.
- [x] 1.2 `app/src/ui/firstRunHints.test.js`: unset marker, set marker, storage without `getItem`/`setItem` and throwing storage (private mode) must not break rendering.

## Group 2 — Hit rate card

- [x] 2.1 `app/src/ui/statsView.js`: call the second card `Trefferquote`; threshold line `innerhalb <Wert> <Einheit>` via `formatDistance` or `innerhalb <Wert> % der Ziel-Distanz`; without a threshold value `–` and `ohne Schwelle` instead of `0 %`.
- [x] 2.2 `app/src/ui/statsView.js`: render the explanatory sentence „Sie zählt die Schläge, die innerhalb der Schwelle am Ziel liegen.“ visibly on the first display, set the marker and mark the card as `role="group"` with `aria-labelledby`/`aria-describedby`; after the first time keep the sentence only as `sr-only`.
- [x] 2.3 `app/src/style.css`: threshold and explanatory line in `.stat-card` (0,75 rem, muted, `overflow-wrap`/hyphenation), no new token, no new grid.
- [x] 2.4 `app/src/ui/statsView.test.js`: label, absolute threshold converted, same unit, percent mode, explanation the first time, explanation after a set marker only `sr-only` plus `aria-describedby`, legacy data without threshold.

## Group 3 — Browser regression

- [x] 3.1 Write `app/e2e/tolerance-explanation.spec.js`: label and `innerhalb 5,5 yd` (`seedSecurityData`), explanation on the first display, visually hidden after reload and reachable via `aria-describedby`, legacy data `–`/`ohne Schwelle`, 320 px and 200 % text without horizontal overflow.
- [x] 3.2 `cd app && npm run test:e2e` green, including `tolerance-explanation.spec.js`, `summary-payoff.spec.js`, `navigation-hub.spec.js`, `session-tolerance.spec.js` and `csv-export.spec.js`.

## Group 4 — Verification

- [x] 4.1 `openspec validate tolerance-explanation --strict` successful.
- [x] 4.2 `openspec validate --all --strict` successful.
- [x] 4.3 Final gate: `cd app && npm run build && npm test && npm run test:e2e` — build exit 0, Vitest green, E2E 0 failures.
