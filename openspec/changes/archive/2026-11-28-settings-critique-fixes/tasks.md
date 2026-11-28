# Tasks

## Gruppe 1 — Sync-Zustand ehrlich machen (P1)

- [x] 1.1 `configView.js`: reine Helfer `getStoredSyncValues`, `syncValuesDiffer`, `hasSyncDraft`; Dirty-Zeile `#sync-saved` (`role="status"`, `aria-live="polite"`, `tabindex="-1"`) in einer Sticky-Speicherleiste mit `#save-sync` (min. 44 px), live aktualisiert bei `input`/`change`; `el.markSyncSaved(settings)` und `el.refreshSyncDirtyState()` für In-Place-Bestätigung und Baseline-Update; `#sync-test-result` mit `role="status"`/`aria-live="polite"`.
- [x] 1.2 `app.js`: `handleUpdateSettings` speichert, leert die Entwürfe und bestätigt in-place (`markSyncSaved`, Fokus auf „Gespeichert“) statt neu zu rendern; Index-Prop `unsavedDrafts.sync` aus `hasSyncDraft(settings, configDraft.fields)`.
- [x] 1.3 `style.css`: `.sync-save-bar` sticky unten, opak, Button 44 px; `.settings-row-unsaved` als leiser, aber sichtbarer Hinweis.
- [x] 1.4 Vitest: Dirty-Ableitung (Toggle/URL/Secret/Modus/Frist, unveränderter Entwurf ≠ dirty, gespeicherter Zustand nach Save) und Live-Zeilen-Markup.
- [x] 1.5 `app/e2e/settings-index.spec.js`: Entwurf ohne Persistenz, Speichern-Button im Viewport, „Gespeichert“ + Fokus, Index-Zustand + Hinweis, `#sync-test-result`-Rolle.
- [x] 1.6 Gate: `npm run build && npm run test:e2e && npm test` grün.

## Gruppe 2 — Header-Geometrie und Schalter (P2)

- [x] 2.1 `configView.js`/`style.css`: Zurück-Button als 44×44-Chevron mit `aria-label="Zurück"`, absolute Seitenspalten, `min-height: 57px`, Titel einzeilig und exakt zentriert, Header-Aktionen `nowrap`.
- [x] 2.2 `configView.js`/`style.css`: Toggle-Zeilen `min-height: 44px`, Checkbox mit `role="switch"` und synchronem `aria-checked`; `refreshSwitchStates` nach Draft-Restore in `app.js`.
- [x] 2.3 Vitest: Header-Markup (Chevron-Name, `tabindex="-1"` am Titel), `refreshSwitchStates`.
- [x] 2.4 `app/e2e/settings-index.spec.js`: Höhe/Mitte/Zurück-Button auf allen fünf Screens, Toggle-Zeile ≥44 px und `role="switch"`/`aria-checked` für Spracheingabe und Sync.
- [x] 2.5 Gate: `npm run build && npm run test:e2e && npm test` grün.

## Gruppe 3 — Schwellen-Grammatik (P2)

- [x] 3.1 `configView.js`: Label `Fehlschlag-Schwelle (Meter)` bzw. `(%)`, Hinweis mit gespeicherter Einheit und gerundetem Äquivalent in der Anzeige-Einheit; Index-Zusammenfassung `Yards · Toleranz 5 m`; keine Änderung an `session-tolerance`-Semantik.
- [x] 3.2 Vitest: Label/Hinweis in Yards und Yards=Meter-Fall, Prozent-Modus, Index-Zusammenfassung.
- [x] 3.3 Gate: `npm run build && npm run test:e2e && npm test` grün.

## Gruppe 4 — Fokus, Löschdialog, Build-Stempel, Bearbeiten-Aktionen

- [x] 4.1 `configView.js`/`app.js`: `focusViewHeading`/`focusClubRow`; Fokus nach Navigation, Schläger-Speichern, Löschen (Undo-Aktion), Undo (Zeile) und Sync-Speichern („Gespeichert“); Hintergrund-Renders fokussieren nicht.
- [x] 4.2 `configView.js`: Löschbestätigung schließt mit Escape und gibt den Fokus zurück; Bestätigung und Bearbeitung schließen sich gegenseitig aus.
- [x] 4.3 `style.css`/`configView.js`: Build-Stempel 12 px; Schläger-Formularaktionen gestapelt (primär unten, volle Breite, 44 px) statt umbrechender Beschriftung.
- [x] 4.4 Vitest: Fokus-Helfer (jsdom), Escape/Exklusivität, gestapelte Aktionen.
- [x] 4.5 `app/e2e/bag-screen.spec.js`: Escape ohne Löschung + Fokus zurück, Bearbeitung/Löschbestätigung exklusiv, Aktionen einzeilig ≥44 px; `app/e2e/settings-build-stamp.spec.js`: Schriftgröße ≥12 px.
- [x] 4.6 Gate: `npm run build && npm run test:e2e && npm test` grün.

## Gruppe 5 — Verifikation

- [x] 5.1 `DESIGN.md`: Navigationszeile auf den kompakten Zurück-Chevron präzisieren (kein neues Token).
- [x] 5.2 `openspec validate settings-critique-fixes --strict` erfolgreich.
- [x] 5.3 Finales Gate (exakt): `export PATH="$HOME/.cache/varlock/bin:$PATH" XDG_CONFIG_HOME="$HOME/.cache/varlock/xdg" UV_NO_CONFIG=1` und `cd app && npm run build && npm run test:e2e && npm test` — Build exit 0, E2E 0 failures, Vitest grün. Geprüfte Specs: `app/e2e/settings-index.spec.js`, `app/e2e/bag-screen.spec.js`, `app/e2e/settings-build-stamp.spec.js`, `app/e2e/settings-saves.spec.js`, `app/e2e/settings-reload-drafts.spec.js`, `app/e2e/sync.spec.js`, `app/e2e/voice-settings.spec.js`, `app/e2e/settings.spec.js`, `app/e2e/clubs.spec.js`, `app/e2e/offline.spec.js`, `app/e2e/session-tolerance.spec.js`, `app/e2e/csv-export.spec.js`, `app/e2e/server-csv-export.spec.js`, `app/e2e/settings-model-download.spec.js`, `app/e2e/voice-input.spec.js`, `app/e2e/voice-session.spec.js`, `app/e2e/session-flow.spec.js`, `app/e2e/session-input.spec.js`, `app/e2e/club-units.spec.js`.
