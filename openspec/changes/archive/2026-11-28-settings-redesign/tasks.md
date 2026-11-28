# Tasks

## Gruppe 1 — Scaffold & Re-home (Index + Unterseiten, Navigation, Specs migriert)

- [x] 1.1 `app.js`: Navigationszustand (`configScreen`, `configBackTarget`, `bagUi`, `undoClub`, persistenter `configDraft`-Store), `openConfig(from)`, `onNavigate`/`onBack`-Handler, Autosave-Handler (`onAutosaveSettings`, kein Render), Undo-Handler; `render()` captured/restored den Entwurf über Seitenwechsel hinweg und leert nur nach erfolgreichem Speichern.
- [x] 1.2 `configView.js`: Dispatcher über `screen` + Index (`settingsIndexView`) mit Gruppenzeilen/Zusammenfassungen/Chevron und `#settings-footer`; Unterseiten Einheit und Schwelle (Autosave + Validierungstor + Gespeichert), Spracheingabe, Daten, Sync (explizites Speichern, `#sync-test-result`/`#sync-status` unbedingt gerendert) und Schläger (Basis-CRUD). `getVoiceStatusText`/`getSyncTestResultText`/`getSyncStatusText` bleiben exportiert.
- [x] 1.3 `clubsRepo.restoreClub` für Undo (gleiche ID); `configDraft.js` unverändert.
- [x] 1.4 Helper `app/e2e/helpers/settings.js` (`openSettings`, `openBag`, `addClub`, `readClubRows`); `voiceMocks.js`-Importe bleiben funktionsfähig (Re-Export).
- [x] 1.5 Alle Settings-Specs auf Index + Unterseiten migrieren (settings, clubs, offline, sync, session-tolerance, csv-export, server-csv-export, settings-model-download, voice-settings, voice-input, voice-session, session-flow, session-input, club-units), Assertions nicht abschwächen; die drei Sync-Draft-Szenarien wortgleich lassen.
- [x] 1.6 Vitest kohärent halten (`configView.test.js`, `app.test.js`, `configDraft.test.js`): neue Struktur, Validierungstor, Autosave-Debounce, Undo, Zurück-Ziel, Sortierung.
- [x] 1.7 Gate: Build + E2E grün (`npm run build && npm run test:e2e && npm test`).

## Gruppe 2 — Schläger-Seite (volle UX) + bag-screen.spec.js

- [x] 2.1 Sortierung aufsteigend nach minDistance (Anzeige-Einheit), tabellarische Ziffern, lange Namen mit Ellipse, kein horizontaler Scroll.
- [x] 2.2 Expliziter Bearbeitungsmodus: Titel „Schläger bearbeiten – <Name>“, hervorgehobene Zeile, Scroll, Fokus Namensfeld, Abbrechen + „Änderungen speichern“; Anlegen hinter `+ Hinzufügen` („Hinzufügen“).
- [x] 2.3 Ruhiges Löschen (sekundär, nicht rot) + In-App-Bestätigung mit Namen + Rückgängig-Snackbar (~5 s); Leerzustand mit Erklärung + CTA.
- [x] 2.4 Trefferflächen ≥44×44 px, ≥12 px Abstand; zugängliche Namen enthalten Schlägernamen.
- [x] 2.5 `app/e2e/bag-screen.spec.js`: Reihenfolge, Anlegen, Bearbeitungsmodus, Löschen+Undo, Leerzustand, Kürzung (`scrollWidth === clientWidth`), Trefferflächen per `boundingBox()`, zugängliche Namen, ein Kontrast-Paar ≥4.5:1.
- [x] 2.6 Gate: Build + E2E grün.

## Gruppe 3 — Autosave, Validierungstor, Gespeichert, kein Entwurfsverlust + Specs

- [x] 3.1 Autosave-Debounce (~400 ms) für Einheit/Schwelle/Sprache finalisieren; „Gespeichert“ (aria-live polite); Einheit schreibt nur `settings.unit` (Sessions/Toleranzen unverändert).
- [x] 3.2 Validierungstor pro Modus (absolut ganze Zahl, prozentual Dezimal; leer/0/ungültig nie persistiert), deutscher Inline-Fehler + `aria-invalid` + Fokus; kein Autosave bei ungültig.
- [x] 3.3 Kein stiller Entwurfsverlust: Schläger-Speichern behält Schwellen-Entwurf, Einheitwechsel behält Schläger-Entwurf, Zurück behält Änderung; Store nur nach erfolgreichem Speichern leeren.
- [x] 3.4 `app/e2e/settings-index.spec.js` (Gruppen/Zusammenfassungen, Navigation, Zurück-Ziel, Autosave-Rückmeldung, ungültige Schwelle behält Eingabe) und `app/e2e/settings-saves.spec.js` (die drei Verlustfrei-Pfade + Einheit schreibt nur Einheit).
- [x] 3.5 Gate: Build + E2E grün.

## Gruppe 4 — Sync/Daten-Feinschliff, Spracheingabe-Status, Kontrast-Tokens

- [x] 4.1 Spracheingabe-Status: „Deaktiviert“ wenn aus (nie „Bereit“); Download bleibt In-Place (kein Full-Render-Fallback); Toggle-Row rechtsbündig.
- [x] 4.2 Kontrast auf Token-Ebene: `--accent`/`--danger` dunkler (Weiß ≥4.5:1), `--danger-text`, `--field-border` (≥3:1), `--placeholder` (≥4.5:1); Erfolg-Text `--accent-text`.
- [x] 4.3 `DESIGN.md` nur für neue Tokens aktualisieren; Kontrast-Paar in `bag-screen.spec.js` asserten.
- [x] 4.4 Sync/Daten: IDs und explizites Speichern bzw. Export-Hinweise unverändert; `#sync-test-result`/`#sync-status` unbedingt gerendert.
- [x] 4.5 Gate: Build + E2E grün.

## Gruppe 5 — Specs finalisieren

- [x] 5.1 Helper `settings.js` vollständig; alle Importeure bewusst aktualisiert; `voiceMocks.js`-Re-Export funktioniert.
- [x] 5.2 Die drei Sync-Szenarien wortgleich und grün auf den neuen Seiten; keine Assertion abgeschwächt.
- [x] 5.3 Gate: Build + E2E grün.

## Gruppe 6 — Verifikation

- [x] 6.1 Alle Specs grün, keine von mir übersprungenen Tests; `git status` frei von Scratch-Dateien.
- [x] 6.2 Gate (exakt): `export PATH="$HOME/.cache/varlock/bin:$PATH" XDG_CONFIG_HOME="$HOME/.cache/varlock/xdg" UV_NO_CONFIG=1; cd app && npm run build && npm run test:e2e && npm test` — Build exit 0; E2E 0 failures; Vitest grün. Spezifikationen: `app/e2e/settings-index.spec.js`, `app/e2e/bag-screen.spec.js`, `app/e2e/settings-saves.spec.js`, `app/e2e/settings.spec.js`, `app/e2e/clubs.spec.js`, `app/e2e/offline.spec.js`, `app/e2e/sync.spec.js`, `app/e2e/session-tolerance.spec.js`, `app/e2e/csv-export.spec.js`, `app/e2e/server-csv-export.spec.js`, `app/e2e/settings-model-download.spec.js`, `app/e2e/voice-settings.spec.js`, `app/e2e/voice-input.spec.js`, `app/e2e/voice-session.spec.js`, `app/e2e/session-flow.spec.js`, `app/e2e/session-input.spec.js`, `app/e2e/club-units.spec.js`.
- [x] 6.3 `openspec validate settings-redesign --strict` erfolgreich.

## Gruppe 7 — Port Gerätefix (Build-Stempel + Reload-Entwürfe)

- [x] 7.1 Build-Stempel aus master übernehmen: `app/src/buildInfo.js` (`getBuildStamp()`), `__WEDGE_BUILD__`-Define in `app/vite.config.js`, `#build-stamp` im `#settings-footer` des Index („Build: <HEAD> <UTC>“), Konsolen-Log in `main.js`, Unit-Test.
- [x] 7.2 `app/src/ui/settingsDraftStorage.js` mit API, `DRAFT_KEY_PREFIX` und SECURITY RULE übernehmen und an die neue IA verdrahten: Debounce-Spiegel über alle Unterseiten (id-keyed, gemerged), Reload-Seed in den In-Memory-Entwurf, gezieltes Leeren nach explizitem Speichern/Autosave, vollständiges Leeren beim Verlassen des Einstellungsbereichs; Secret nie persistiert; `configDraft.js` unverändert.
- [x] 7.3 `app/e2e/settings-build-stamp.spec.js` und `app/e2e/settings-reload-drafts.spec.js` mit gleichen Titeln/Intents auf die neue Navigation portieren (`helpers/settings.js`, 390×844); Secret-, Clear-on-Save- und Clear-on-Leave-Assertions erhalten.
- [x] 7.4 Delta-Specs ergänzt: `settings-screen` (Build-Stempel, Entwürfe über Reload, Secret nie persistiert) und `e2e-tests` (beide Spec-Dateien).
- [x] 7.5 Gate: Build + E2E + Vitest grün; `openspec validate settings-redesign --strict` erfolgreich.
