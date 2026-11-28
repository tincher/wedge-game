# E2E Tests Specification

## ADDED Requirements

### Requirement: E2E-Suite deckt den Einstellungs-Index ab

Die Playwright-Spec `app/e2e/settings-index.spec.js` SHALL den Index prüfen: Gruppenzeilen mit Wert-Zusammenfassung und Chevron, kein Speichern-Button, Navigation zu den Unterseiten, das Zurück-Ziel (Statistik bzw. Setup), die Autosave-Rückmeldung und dass eine ungültige Schwelle die Eingabe behält. Die Tests setzen den Viewport pro Test auf 390×844 und nutzen `app/e2e/helpers/settings.js`.

#### Scenario: Index zeigt Gruppen und Zusammenfassungen

- **WHEN** der Test die Einstellungen öffnet
- **THEN** sind die Gruppenzeilen (Schläger, Einheit und Schwelle, Spracheingabe, Daten, Sync) mit Zusammenfassung und Chevron sichtbar, ohne Speichern-Button

#### Scenario: Zurück-Ziel aus der Statistik

- **WHEN** der Test die Einstellungen aus der Statistik öffnet und Zurück tippt
- **THEN** landet er wieder in der Statistik

#### Scenario: Ungültige Schwelle behält Eingabe

- **WHEN** der Test eine leere oder 0 Schwelle eingibt
- **THEN** bleibt die Eingabe im Feld, ein deutscher Inline-Fehler erscheint und aria-invalid ist gesetzt

### Requirement: E2E-Suite deckt die Schläger-Seite ab

Die Playwright-Spec `app/e2e/bag-screen.spec.js` SHALL die Schläger-Seite prüfen: aufsteigende Reihenfolge, Anlegen hinter `+ Hinzufügen`, expliziten Bearbeitungsmodus (Titel/Abbrechen/hervorgehobene Zeile), Löschen mit Bestätigung und Rückgängig, Leerzustand, Kürzung langer Namen (`document.scrollWidth === document.clientWidth`), Trefferflächen per `boundingBox()` und zugängliche Namen. Ein berechnetes Kontrast-Paar (Weiß auf Primär bzw. Gefahr) SHALL mit mindestens 4.5:1 assertet werden. Schläger werden deterministisch über die UI oder IndexedDB angelegt, nie über zufällige UUID-Reihenfolge.

#### Scenario: Reihenfolge und Anlegen

- **WHEN** der Test Schläger mit unterschiedlichen Mindestdistanzen anlegt
- **THEN** ist die Liste aufsteigend sortiert und das Formular erscheint erst nach `+ Hinzufügen`

#### Scenario: Bearbeitungsmodus sichtbar

- **WHEN** der Test eine Zeile antippt
- **THEN** erscheint ein Panel mit Titel „Schläger bearbeiten – <Name>“, Abbrechen und „Änderungen speichern“, die Zeile ist hervorgehoben und das Namensfeld fokussiert

#### Scenario: Löschen mit Rückgängig

- **WHEN** der Test einen Schläger löscht und Rückgängig tippt
- **THEN** ist der Schläger wieder in der Liste

#### Scenario: Kein horizontaler Scroll und große Trefferflächen

- **WHEN** der Test einen langen Namen anlegt und die Zeilen bei 390 px vermisst
- **THEN** ist `document.scrollWidth === document.clientWidth`, die Zeilen-Buttons sind ≥44×44 px mit ≥12 px Abstand und der zugängliche Name enthält den Schlägernamen

#### Scenario: Kontrast-Paar erfüllt AA

- **WHEN** der Test die berechnete Vordergrund-/Hintergrundfarbe eines Primär- bzw. Gefahr-Buttons prüft
- **THEN** beträgt das Kontrastverhältnis mindestens 4.5:1

### Requirement: E2E-Suite deckt die Speicherpfade ab

Die Playwright-Spec `app/e2e/settings-saves.spec.js` SHALL prüfen, dass kein stiller Entwurfsverlust auftritt: ein Schläger-Speichern verwirft keinen Schwellen-Entwurf, ein Einheitwechsel löscht keinen neuen Schläger-Entwurf, und Zurück lässt keine Änderung fallen. Zudem SHALL ein Einheitwechsel nur `settings.unit` schreiben und gespeicherte Sessions/Toleranzen unverändert lassen.

#### Scenario: Schläger-Speichern behält Schwellen-Entwurf

- **WHEN** der Test eine Schwelle tippt und einen Schläger speichert
- **THEN** bleibt der Schwellen-Entwurf erhalten

#### Scenario: Einheitwechsel behält Schläger-Entwurf

- **WHEN** der Test einen neuen Schläger tippt und die Einheit ändert
- **THEN** bleibt der Schläger-Entwurf erhalten

#### Scenario: Einheitwechsel schreibt nur die Einheit

- **WHEN** der Test die Einheit ändert und IndexedDB liest
- **THEN** ist nur `settings.unit` geändert; Sessions und Toleranzen bleiben unverändert

### Requirement: E2E-Suite deckt Build-Stempel und Reload-Entwürfe ab

Die Playwright-Specs `app/e2e/settings-build-stamp.spec.js` und `app/e2e/settings-reload-drafts.spec.js` SHALL den portierten Gerätefix prüfen: der Build-Stempel ist im Index-Footer sichtbar und wird einmal beim Start geloggt; ein Settings-Entwurf überlebt einen vollen Reload, das Sync-Secret wird nie persistiert, und der Spiegel wird nach Speichern sowie beim Verlassen des Einstellungsbereichs geleert. Beide Specs nutzen `app/e2e/helpers/settings.js` für die Navigation und setzen 390×844. Die Secret-, Clear-on-Save- und Clear-on-Leave-Assertions MUST erhalten bleiben.

#### Scenario: Build-Stempel sichtbar

- **WHEN** der Test die Einstellungen öffnet
- **THEN** zeigt `#build-stamp` im `#settings-footer` „Build: <HEAD> <UTC-Zeit>“ und die Konsole enthält genau eine Build-Zeile

#### Scenario: Entwurf überlebt Reload ohne Secret

- **WHEN** der Test URL und Schwelle tippt, das Secret tippt und die Seite neu lädt
- **THEN** sind URL und Schwelle wieder da, das Secret steht auf dem gespeicherten Wert und der sessionStorage-Eintrag enthält weder Secret-Wert noch Secret-Feld-ID

#### Scenario: Speichern und Verlassen leeren den Spiegel

- **WHEN** der Test speichert bzw. den Einstellungsbereich verlässt
- **THEN** ist der sessionStorage-Eintrag leer und ein Reload zeigt die gespeicherten Werte

### Requirement: Settings-Helfer sind zentral gepflegt

Die E2E-Suite SHALL die Settings-Helfer in `app/e2e/helpers/settings.js` bündeln: `openSettings(page)`, `openBag(page)`, `addClub(page, {name,min,max})`, `readClubRows(page)`. Die bestehenden Importe aus `app/e2e/helpers/voiceMocks.js` SHALL weiter funktionieren (Re-Export oder bewusste Aktualisierung aller Importeure); Voice-Mocks bleiben in `voiceMocks.js`.

#### Scenario: Helfer zentral gepflegt

- **WHEN** sich das Settings-UI ändert
- **THEN** muss nur die gemeinsame Hilfsdatei angepasst werden, nicht jeder Spec einzeln

#### Scenario: Alle E2E-Tests laufen grün

- **WHEN** `cd app && npm run test:e2e` ausgeführt wird
- **THEN** bestehen alle Tests der Suite (0 failures), inklusive der neuen Specs `settings-index.spec.js`, `bag-screen.spec.js`, `settings-saves.spec.js`

### Requirement: Bestehende Settings-Specs sind auf die neuen Seiten migriert

Die E2E-Suite SHALL die bestehenden Settings-Specs auf Index + Unterseiten migrieren, ohne Assertions abzuschwächen: `settings.spec.js`, `clubs.spec.js`, `offline.spec.js`, `sync.spec.js`, `session-tolerance.spec.js`, `csv-export.spec.js`, `server-csv-export.spec.js`, `settings-model-download.spec.js`, `voice-settings.spec.js`, `voice-input.spec.js`, `voice-session.spec.js`, `session-flow.spec.js`, `session-input.spec.js` und `club-units.spec.js`. Selektoren wandern auf die neuen Seiten (z. B. `#settings-unit`/`#settings-threshold` auf Einheit und Schwelle, die Sync-IDs auf Sync, `#export-all-csv`/`#export-server-csv` auf Daten); die Schläger-IDs und `.club-list` bleiben auf der Schläger-Seite. Die drei Sync-Szenarien des anderen Leads („the first connection test on a freshly opened settings view keeps the typed URL“, „tapping the connection test with a finger keeps the typed URL“, „a finishing auto-sync keeps a settings draft typed while it was running“) SHALL wortgleich bleiben und auf den neuen Seiten bestehen.

#### Scenario: Migrierte Specs bleiben grün

- **WHEN** `cd app && npm run test:e2e` ausgeführt wird
- **THEN** bestehen alle migrierten Specs (0 failures), ohne dass Assertions abgeschwächt wurden

#### Scenario: Sync-Draft-Szenarien bleiben wortgleich

- **WHEN** die Sync-Specs auf den neuen Seiten laufen
- **THEN** bestehen die drei Draft-Szenarien mit unveränderten Titeln und Assertions (URL, Knoten-Identität, Fokus, nichts persistiert)

#### Scenario: Alle E2E-Tests laufen grün

- **WHEN** `cd app && npm run test:e2e` ausgeführt wird
- **THEN** bestehen alle Tests der Suite (0 failures), inklusive aller migrierten Specs