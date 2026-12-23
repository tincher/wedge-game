# Proposal

## Why

Die Impeccable-Kritik vom 2026-12-21 (`.impeccable/critique/2026-12-21T09-36-03Z__app-src-ui-configview-js.md`, Prioritäten 3–5) zeigt messbare Brüche gegen das verbindliche Design-System: Buttons/Inputs/Selects rendern in Arial statt `system-ui`, Primärbuttons sind 42 px statt ≥44 px, mehrere gleichrangige grüne Primäraktionen stehen auf einem Screen, Labels kleben optisch am vorherigen Feld, der Ladetext hat nur 2,93:1 Kontrast, native Checkboxen und `<progress>` leuchten hell aus der dunklen Fläche, und nach einem Modell-Download-Fehler fällt der Fokus auf `BODY`. Diese Abweichungen betreffen alle Einstellungsseiten und verletzen die Produktzusagen „große Bedienelemente“ und „Lesbarkeit bei Außenlicht“.

## What Changes

- **Control-Typografie und Trefferflächen:** Buttons, Inputs, Selects und Textareas erben `font-family: inherit` und `line-height: 1.4`; `.btn` hat mindestens 44 px Höhe, auch rahmenlose Primärbuttons sind so hoch wie Sekundärbuttons. Alle Einstellungs-Buttons, -Inputs und -Selects sind ≥44 px hoch; ein eigener `:focus-visible`-Stil (Sight Green, 2 px) ersetzt den Browser-Default.
- **Eine grüne Primäraktion pro Ansicht (wo ohne Sync-Umbau möglich):** Auf Spracheingabe werden beide gleichrangigen „Herunterladen“-Buttons zu sekundären Aktionen (keine Empfehlung eines Modells). Im leeren Schläger-Bag gibt es genau eine „+ Hinzufügen“-Aktion: der grüne Empty-State-CTA; die doppelte Header-Aktion entfällt nur im Leerzustand. **Bewusste Grenze:** Auf Sync/Konto werden die strukturelle Ein-Primär-Aktion und Progressive Disclosure nicht in diesem Change umgebaut, sondern `settings-sync-disclosure` (Change 3) überlassen; Change 2 setzt dort nur globale Control-Styles und Barrierefreiheit.
- **Formulargruppierung:** Einheit/Schwelle und Sync (inkl. Konto-Felder) kapseln Label und Control in `.field` mit 6 px Abstand; zwischen Feldern liegen 16–20 px statt 12 px. Hinweise/Fehler bleiben beim eigenen Feld.
- **Lade-/Statuszustände und Controls:** `.voice-model-status.is-loading` nutzt Sight Green (#4ade80, ≥4,5:1 auf dunkler Fläche); `color-scheme: dark` auf `:root` und als `<meta name="color-scheme">`; `<progress>` wird systemkonform dunkel mit Sight-Green-Füllung gestylt; Checkboxen werden als zugängliche Design-System-Switches gestaltet (`role="switch"`, `aria-checked`, 44-px-Zeile, sichtbarer Fokus). DESIGN.md und der Sidecar `.impeccable/design.json` werden nur für diese tatsächlich geänderten Control-Regeln aktualisiert; bestehende Tokens werden genutzt, keine neuen Farben/Radien/Schatten.
- **Fokus nach Spracheingabe-Fehler:** Nach einem Modell-Download-Fehler wird die englische Fehlermeldung aus `errors.json` im `role="alert"`-Banner fokussiert und angekündigt, nicht `BODY`. Fokus nach Sync-Code-Versand/-Abmelden gehört zu Change 3.
- **Tests:** Neue Playwright-Spec `app/e2e/settings-controls.spec.js` (nutzt `app/e2e/helpers/settings.js` und `app/e2e/helpers/voiceMocks.js`) plus Anpassung bestehender Bag-Specs/Helpers an den einzelnen Empty-State-CTA.

**Nicht in diesem Change:** 320-px-/200-%-Reflow (Change 1: `settings-responsive-reflow`), Sync-Disclosure/Sticky-Bar/Fehlerbanner-Struktur (Change 3: `settings-sync-disclosure`), Copy/Jargon/Fehlersprache (Change 4: `settings-copy-and-spec`), Datenmodell, Sync-/Export-/Schwellen-Semantik sowie Produktneuerungen wie eine Modell-Empfehlung.

## Capabilities

### New Capabilities
- Keine.

### Modified Capabilities
- `settings-screen`: Control-Typografie und 44-px-Trefferflächen, eine grüne Primäraktion auf Nicht-Sync-Seiten, Formulargruppierung, Design-System-Switches, dunkle Lade-/Progress-Darstellung, Fokusring und Fokus nach Modell-Download-Fehler.
- `club-configuration`: Der leere Schläger-Bag zeigt genau eine Hinzufügen-Aktion (Empty-State-CTA statt zusätzlicher Header-Aktion).
- `e2e-tests`: Neue Spec `app/e2e/settings-controls.spec.js` prüft Typografie, Trefferflächen, Primäraktionen, Feldabstände, Switches, Ladefarben/Progress, Fokus nach Download-Fehler; bestehende Bag-Specs/Helpers werden angepasst; alle E2E-Tests bleiben grün.

## Impact

- Betroffener App-Code: `app/src/style.css`, `app/index.html`, `app/src/ui/configUnitView.js`, `configSyncView.js`, `configSyncAccountView.js`, `configVoiceView.js`, `configBagView.js`, `appConfigScreen.js`, `appErrorBanner.js` sowie Unit-Tests unter `app/src/ui/`.
- Betroffene E2E-Specs: neu `app/e2e/settings-controls.spec.js`; angepasst `app/e2e/helpers/settings.js`, `app/e2e/clubs.spec.js`, ggf. `app/e2e/settings-saves.spec.js`/`bag-screen.spec.js`.
- Dokumentation: `DESIGN.md` (nur Control-Regeln: Buttons/Inputs/Fields/Focus/Switch/Progress/color-scheme) und `.impeccable/design.json` (Sidecar).
- Keine Änderung an Server, Datenmodell, Sync-/Export-Semantik oder `openspec/specs/` (Haupt-Specs werden erst beim Archivieren aktualisiert).
