# Proposal

## Why

Die Einstellungen beantworten heute drei unrelated Jobs auf einer 1.677 px langen Seite: Schläger-CRUD, App-Einstellungen und Sync. Die Impeccable-Kritik (18/40, `.impeccable/critique/2026-11-28T11-05-50Z__app-src-ui-configview-js.md`) zeigt sechs Probleme: unsichtbarer Bearbeitungsmodus, acht rote Löschen-Pillen als Blickfang, Einstellungen unterhalb der Falz, zwei Speichermodelle mit stillem Entwurfsverlust, native Validierungsblasen und Kontraste unter AA. Der Nutzer soll die Einstellungen öffnen und sofort die richtige Gruppe sehen – nicht erst scrollen.

## What Changes

- **Einstellungs-Index** mit Gruppenzeilen (Schläger, Einheit und Schwelle, Spracheingabe, Daten, Sync), Wert-Zusammenfassung und Chevron, ohne Speichern-Button. Eine 480-px-Spalte, kein neuer Breakpoint. Footer-Platzhalter `#settings-footer`.
- **Eigene Unterseiten** je Gruppe mit `← Zurück` zum Index; der Index springt zum Ausgangspunkt zurück (Statistik oder Setup).
- **Schläger-Seite**: aufsteigend nach minDistance sortiert, tabellarische Ziffern, Anlegen hinter `+ Hinzufügen`, expliziter Bearbeitungsmodus (Titel, hervorgehobene Zeile, Abbrechen, „Änderungen speichern"), ruhiges Löschen mit In-App-Bestätigung und Rückgängig-Snackbar (~5 s), Leerzustand, gekürzte lange Namen, Trefferflächen ≥44 px.
- **Autosave** für Einheit, Schwelle und Spracheingabe (Debounce ~400 ms) mit „Gespeichert“-Rückmeldung (aria-live polite); Schwellen-Validierung pro Modus als Tor vor `settingsRepo`, deutscher Inline-Fehler mit `aria-invalid` und Fokus.
- **Sync und Daten** behalten ihre IDs und explizites Speichern (Sync) bzw. Export-Buttons (Daten); die In-Place-Updater für `#sync-test-result`/`#sync-status`/`#voice-status` bleiben ohne Full-Render-Fallback.
- **Kontrast auf Token-Ebene**: Feldrahmen ≥3:1, Platzhalter ≥4.5:1, Weiß auf Primär und Gefahr ≥4.5:1.
- **Kein stiller Entwurfsverlust**: Entwürfe überleben Render und Seitenwechsel; Löschen nur nach erfolgreichem Speichern. `configDraft.js` bleibt unverändert.

## Capabilities

### New Capabilities

- `settings-screen`: Index mit Gruppenzeilen, Navigation/Zurück-Ziel, Autosave mit Validierungstor, Spracheingabe-Status, explizites Sync-Speichern, Daten-Export und Entwurfssicherheit.
- `e2e-tests`: Browser-Regression für Index, Schläger-Seite und Speicherpfade (`app/e2e/settings-index.spec.js`, `bag-screen.spec.js`, `settings-saves.spec.js`) plus Migration der bestehenden Settings-Specs.

### Modified Capabilities

- `club-configuration`: sortierte Liste, expliziter Bearbeitungsmodus, ruhiges Löschen mit Rückgängig, Leerzustand, Kürzung, Trefferflächen und zugängliche Namen; einheiten-sicheres Bearbeiten bleibt erhalten.

## Impact

- **App:** `app/src/ui/configView.js` (Dispatcher + Unterseiten), `app/src/ui/app.js` (Navigation, Autosave, Undo, Entwurfsspeicher), `app/src/style.css` (Tokens + Layout), `app/src/repos/clubsRepo.js` (Restore für Undo).
- **Tests:** neue E2E-Specs + Helper `app/e2e/helpers/settings.js`; Migration von `settings`, `clubs`, `offline`, `sync`, `session-tolerance`, `csv-export`, `server-csv-export`, `settings-model-download`, `voice-settings`, `voice-input`, `voice-session`, `session-flow`, `session-input`, `club-units`; Vitest `configView.test.js`, `app.test.js`, `configDraft.test.js`.
- **Design:** `DESIGN.md` nur für neue Tokens (Feldrahmen, Platzhalter, Gefahr-Text, dunklere Akzent-/Gefahr-Fläche).
- **Out of scope:** Standard-Bag-Presets (P3), ML-Zielansagen, Schwellen-Semantik (gehört `session-tolerance`, bereits archiviert – wird nicht geändert), Sync-/Export-Semantik (gehört `shot-sync`/`session-export`/`server-export`).