# Tasks

## Gruppe 1 — Ziel- und Ist-Slot (P1)

- [ ] 1.1 `app/src/ui/sessionView.js`: `.target-line` (`Ziel <n> <unit>`, `aria-label` `Ziel-Distanz <n> <unit>`, nicht in einer Live-Region) als dauerhaften Block im Display von `AWAITING_RESULT` und `CONFIRMING_COUNTDOWN` rendern; `CONFIRMING` (Altpfad) mitziehen. Die große Zahl behält `.input-display`/`.confirm-value`, erhält in `AWAITING_RESULT` das Label `.display-label` „Ist“ und einen `aria-label` `Ist-Distanz <n> <unit>`.
- [ ] 1.2 `app/src/ui/sessionView.js`: Vorbelegung sichtbar benennen — Hinweis `Ziel übernommen` als eigener Knoten unter der Zahl (außerhalb von `.input-display`, damit bestehende Text-Assertions der Specs unverändert bleiben), solange der Wert unverändert dem Ziel entspricht; bei erster Ziffer, `⌫`, ±1/±5 entfernen. `C` leert die Ist-Eingabe (`0`, „Weiter“ gesperrt) und stellt das Ziel nicht mehr wieder her; Ziel-Zeile bleibt in allen Fällen stehen.
- [ ] 1.3 `app/src/style.css`: `.target-line` (1rem, `tabular-nums`, `#9ca3af`, fester Abstand zur Zahl), `.display-label` in der bestehenden Label-Typografie; kein neues Token.
- [ ] 1.4 Vitest `app/src/ui/sessionView.test.js`: Ziel-Zeile in `awaiting-result` und `confirming-countdown` vorhanden und beim Tippen unverändert, `Ist`-Label, `Ziel übernommen` erscheint/verschwindet, `C` leert die Ist-Eingabe, `aria-label` beider Slots.

## Gruppe 2 — Voice-Status im Display-Block (P1)

- [ ] 2.1 `app/src/ui/sessionView.js`: `.voice-status` in den Display-Block direkt unter die große Zahl verschieben (alle Session-Zustände), `role="status"`/`aria-live="polite"`, `.voice-dot` als zweiter Cue; bei aktivierter Sprache ohne Aufnahme `Sprache bereit`, bei deaktivierter Sprache keine Zeile.
- [ ] 2.2 `app/src/ui/app.js`: `updateSessionViewInPlace` an die feste Position/das feste Vorhandensein der Zeile anpassen (kein Struktur-Render nur wegen des Status); Höhe bleibt reserviert.
- [ ] 2.3 `app/src/style.css`: `.voice-status` 1rem/`#9ca3af` im Display-Block, `.voice-dot` mit Puls-Animation und `@media (prefers-reduced-motion: reduce) { animation: none }`; reservierte Mindesthöhe.
- [ ] 2.4 Vitest `app/src/ui/sessionView.test.js`: Position im Display-Block, Rollen/`aria-live`, `Sprache bereit` vs. keine Zeile, `.voice-dot` vorhanden.

## Gruppe 3 — Urteil und Rückgängig (P1)

- [ ] 3.1 `app/src/state/sessionMachine.js`: Event `restoreShot` (Kontext `targetDistance`, `inputValue`) für `AWAITING_RESULT` ergänzen; `sessionMachine.test.js` um den Übergang erweitern.
- [ ] 3.2 `app/src/ui/app.js`: den zuletzt gespeicherten Schlag im Session-Zustand halten (`lastSavedShot`), Urteil über `isWithinTolerance` aus `app/src/logic/stats.js` mit der Session-Schwelle berechnen (Abweichung `Math.round(|Ist − Ziel|)`), Copy `✓ Innerhalb · <n> <unit>` / `✓ Innerhalb · genau` / `– <n> <unit> daneben`.
- [ ] 3.3 `app/src/ui/app.js`: `#undo-shot`-Handler — `deleteShot(lastSavedShot.id)`, `refreshSessionShots`, Maschine per `restoreShot` auf Ziel/Ist des gelöschten Schlags, Ziel erneut über `announceWhileMuted(() => announceTarget(...))` ansagen, neu rendern; Urteil bei Countdown-Start und Session-Ende entfernen; kein neues Ziel ziehen.
- [ ] 3.4 `app/src/ui/sessionView.js`: `.shot-feedback` mit `.shot-verdict` (`role="status"`) und `#undo-shot` (≥44 px, `aria-label` „Letzten Schlag rückgängig machen“) in `AWAITING_RESULT`, nur wenn ein Schlag gespeichert ist; im Countdown und vor dem ersten Schlag nicht rendern.
- [ ] 3.5 `app/src/style.css`: `.shot-feedback` unter der Zahl, `.shot-verdict` 0.875–1rem, `#undo-shot` sekundär und ≥44 px, kein Umbruch bei 320 px.
- [ ] 3.6 Vitest `app/src/ui/app.test.js` und `app/src/ui/sessionView.test.js`: Urteil innen/außen/genau, Undo löscht genau einen Schlag, stellt Ziel und Vorbelegung wieder her, Kopf zählt zurück, URL bleibt Session, kein Undo vor dem ersten Schlag/im Countdown.

## Gruppe 4 — Layout-Vertrag für kleine Screens (P2)

- [ ] 4.1 `app/src/style.css`: große Zahl gegen die Viewport-Höhe deckeln (Setup-Range-Muster, z. B. `min(5rem, 18vh)`), Numpad `max-height` + stauchbare Tasten statt festem `aspect-ratio`, Display-Block darf schrumpfen.
- [ ] 4.2 `app/src/style.css`: primäre Aktion (`.session-actions`/`#submit-input`, `.confirm-actions`/`#confirm-shot`) oberhalb von `env(safe-area-inset-bottom)` verankern, Inhalt darüber scrollbar, kein horizontaler Überlauf bei 320 px und 200 % Text.
- [ ] 4.3 Vitest/visuelle Prüfung: bestehende `sessionView.test.js`-Erwartungen an Label/Position nachziehen; keine Strukturänderung an `.session-header` (`#end-session` bleibt im Kopf).

## Gruppe 5 — E2E-Regression

- [ ] 5.1 `app/e2e/session-target.spec.js` neu: Ziel-Zeile im Numpad und Countdown, benannte Vorbelegung, Urteil innen/genau, `#undo-shot` löscht genau einen Schlag (Store `shots` über `readStore`), Undo stellt Ziel/Vorbelegung wieder her, kein Undo vor dem ersten Schlag/im Countdown, Voice-Status im Display-Block bei 390×844/375×667/320×568, `Sprache bereit` vs. keine Zeile, `#submit-input` vollständig im Viewport bei 375×667/320×568/200 % Text. Helfer: `installVoiceMocks`, `enableVoice`, `startSession` aus `app/e2e/helpers/voiceMocks.js`, `openSettings`, `addClub`, `readStore` aus `app/e2e/helpers/settings.js`.
- [ ] 5.2 `app/e2e/navigation-hub.spec.js`: die drei „kein `#undo-shot`“-Assertions durch „`#undo-shot` liegt in `.shot-feedback` nach einem gespeicherten Schlag“ ersetzen; alle übrigen Navigation-/Kennzahlen-Szenarien unverändert lassen.

## Gruppe 6 — Verifikation

- [ ] 6.1 `DESIGN.md`: Display-Regel auf zwei Slots präzisieren (kleine Ziel-Zeile + große Ist-Zahl, Deckelung gegen Viewport-Höhe), Position des Voice-Status im Display-Block und das Urteil/Undo-Fenster dokumentieren; kein neues Token.
- [ ] 6.2 Gate: `cd app && npm run build && npm run test:e2e && npm test` — Build exit 0, E2E 0 failures inklusive `session-target.spec.js`, Vitest grün. Die bestehenden Specs `session-flow.spec.js`, `session-input.spec.js`, `voice-input.spec.js`, `voice-session.spec.js`, `navigation-hub.spec.js`, `setup-card.spec.js`, `session-tolerance.spec.js`, `csv-export.spec.js`, `sync.spec.js`, `offline.spec.js` bleiben grün.
- [ ] 6.3 `openspec validate session-target-context --strict` erfolgreich.
- [ ] 6.4 Finales Gate (exakt): `export PATH="$HOME/.cache/varlock/bin:$PATH" XDG_CONFIG_HOME="$HOME/.cache/varlock/xdg" UV_NO_CONFIG=1` und `cd app && npm run build && npm run test:e2e && npm test` sowie `varlock run -- uv run --project server pytest -q` — Build exit 0, E2E 0 failures, beide Testsuiten grün.
