# Proposal

## Why

On the second key figure card, the session summary shows `Innerhalb Schwelle` with a percentage value but explains neither the term nor the threshold. The history hub already calls the same number `Trefferquote` and shows base as well as threshold; the summary thus remains the only place where a beginner like Lena sees a number without a reference. The Impeccable critique of the summary (`docs/critiques/2026-11-28-stats.md`) raised the point; `summary-payoff` explicitly excluded renaming and explaining. The roadmap (`docs/critique-roadmap.md`, section 7) lists it as an open product decision. The user has now decided it and fixed the form.

## What Changes

- **One name for one number:** The card is called `Trefferquote` instead of `Innerhalb Schwelle` and thus follows the history hub.
- **The threshold stands on the card:** The percentage value is supplemented by `innerhalb 5,5 yd`, converted into the active display unit like the rest of the display. In percent mode the line reads `innerhalb 10 % der Ziel-Distanz`.
- **One sentence, once:** On the first display of the summary, a single sentence explains the number in plain language. Afterwards the card shows only label, value and threshold; the sentence stays in the DOM as the accessible description of the card and is still announced by screen readers.
- **Legacy data invents nothing:** Sessions without a stored threshold show `–` and `ohne Schwelle` in the existing wording from `summary-payoff`; no 0 % rate and no explanatory line without a threshold.
- **No sync, no migration:** The marker for "already explained once" lives exclusively locally in `localStorage`; neither the data model nor the server nor the export know it. Deleting the app data resets it.

## Capabilities

### New Capabilities

- none

### Modified Capabilities

- `session-stats`: The hit rate card of the summary carries the hub name, names the session's own threshold in the display unit and explains the number in one sentence the first time; the sentence stays accessible as `aria-describedby` of the card.
- `e2e-tests`: new Playwright spec `app/e2e/tolerance-explanation.spec.js` for label, threshold wording, explanation the first time, state after the first time and legacy data.

`session-history` stays unchanged: the hub already calls the number `Trefferquote` and names the threshold; a further adjustment would not be consistency but scope expansion. `shot-store`, `local-shot-log`, `session-tolerance`, `session-export` and `server-export` remain untouched – no schema, server, sync or threshold semantics change.

## Impact

- **App:** `app/src/ui/statsView.js` (card markup, threshold line, explanatory sentence, ARIA), new `app/src/ui/firstRunHints.js` (local marker with `try/catch`), `app/src/style.css` (threshold and explanatory line in the card).
- **Tests:** `app/src/ui/statsView.test.js`, new `app/src/ui/firstRunHints.test.js`, new `app/e2e/tolerance-explanation.spec.js`; the existing `summary-payoff.spec.js`, `navigation-hub.spec.js`, `session-tolerance.spec.js` and `csv-export.spec.js` stay green.
- **Out of scope:** trend chart, confirmation for „Beenden“, session identity in the header, setup/settings, changes to the history hub, to `computeStats`/`isWithinTolerance`, to the data model, to sync/export as well as any further explanation or onboarding surface.
