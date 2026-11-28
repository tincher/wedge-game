# Design

## Context

Die Einstellungen (`app/src/ui/configView.js`) sind heute eine einzige Seite mit Schläger-CRUD, App-Einstellungen, Sync und Export. `session-tolerance`, `server-sync` und `app-csv-export` sind bereits geliefert und archiviert: Schwellen-Modus/-Wert, die Sync-Gruppe und die CSV-Exporte existieren und werden hier nur neu beheimatet, nicht semantisch verändert. Der Draft-Schutz des anderen Leads (`app/src/ui/configDraft.js` + Render-Hook, In-Place-Updater ohne Full-Render-Fallback) und das einheiten-sichere Bearbeiten (`fix-club-unit-edit`) bleiben erhalten.

## Goals / Non-Goals

**Goals:**
- Index + Unterseiten statt einer langen Seite; eine primäre Handlung pro Ansicht.
- Sichtbarer Bearbeitungsmodus, ruhiges Löschen mit Rückgängig, Leerzustand.
- Autosave mit Validierungstor für Einheit/Schwelle/Sprache; kein stiller Entwurfsverlust.
- Kontrast auf Token-Ebene ≥ AA; Trefferflächen ≥44 px; zugängliche Namen mit Schlägernamen.
- Alle bestehenden IDs bleiben erhalten (wandern nur die Seite); alle Specs grün.

**Non-Goals:**
- Schwellen-Semantik (absolut in `thresholdUnit`, prozentual Dezimal) – gehört `session-tolerance`, unverändert.
- Sync-/Export-Semantik – gehört `shot-sync`/`session-export`/`server-export`, unverändert.
- Standard-Bag-Presets, ML, neue Abhängigkeiten oder Framework.
- sessionStorage-Draft-Persistenz und Build-Stamp (landet der andere Lead später; hier nur der Platzhalter `#settings-footer` und die zentrale Draft-Stelle).

## Decisions

1. **Index + Unterseiten in einem Modul, Dispatcher über `screen`.** `renderConfigView({ screen, … })` rendert genau eine Seite (`index` | `clubs` | `unit` | `voice` | `data` | `sync`); interne Render-Funktionen je Seite bleiben in `configView.js`, damit die Import-Oberfläche von `app.js` und den Tests stabil bleibt. Jede Seite trägt die Klasse `.config-view`, damit `captureConfigDraft`/`restoreConfigDraft` unverändert greifen. *Alternative:* sechs neue Dateien – verworfen (mehr Import-Churn, kein Gewinn); eine flache Seite mit Akkordeon – verworfen (Nutzerentscheidung: Index + Schläger-Seite).

2. **Navigation/Zurück-Modell als app.js-Zustand.** `state.configScreen` (aktuelle Unterseite) und `state.configBackTarget` (`'setup'` | `'stats'`, woher die Einstellungen geöffnet wurden). `openConfig(from)` setzt beides und startet auf `index`. Der Index-Zurück-Button springt nach `configBackTarget`; jeder Unterseiten-Zurück-Button nach `index`. Ein einziger `onBack`-Handler verzweigt über `configScreen`. *Grund:* Vertrag 7 (Statistik → Einstellungen → Zurück landet in der Statistik). *Alternative:* ein Navigation-Stack – verworfen (zwei Ebenen genügen, kein Verlauf nötig).

3. **Autosave mit Debounce (400 ms) und Validierungstor.** Einheit, Schwellen-Modus/-Wert und Sprache speichern ohne Button. Der Schwellenwert wird pro Modus validiert (absolut = ganze Zahl > 0, prozentual = Dezimal > 0), bevor etwas `settingsRepo` erreicht; leer/0/ungültig wird nie persistiert, bleibt im Feld, zeigt deutschen Inline-Fehler, setzt `aria-invalid` und behält den Fokus. Einheit schreibt nur `state.settings.unit` (Vertrag 3); Sessions/Toleranzen werden nie umgerechnet. „Gespeichert“ erscheint in einer aria-live-polite-Zeile nach erfolgreichem Speichern. *Alternative:* expliziter Speichern-Button wie heute – verworfen (Kritik P2: zwei Speichermodelle); sofortiges Speichern pro Tastendruck – verworfen (IDB-Last, Flicker).

4. **Autosave rendert nicht neu.** `onAutosaveSettings` aktualisiert `state.settings` + IDB ohne `render()`, damit Fokus/Entwurf beim Tippen erhalten bleiben; die Index-Zusammenfassung aktualisiert sich beim Zurücknavigieren (Render aus `state.settings`). Der Sync-„Speichern“-Button bleibt explizit und rendert (draft-sicher). *Grund:* Vertrag 1/5; In-Place-Updater bleiben ohne Full-Render-Fallback.

5. **Löschen ist ruhig mit In-App-Bestätigung + Undo.** Jede Zeile hat einen sekundären (nicht roten) Löschen-Button; Rot nur in der Bestätigung. Die Bestätigung ist ein In-App-Panel (kein `window.confirm`), nennt den Schläger und bietet Löschen/Abbrechen. Nach dem Löschen erscheint eine Snackbar mit „Rückgängig“ (~5 s, nur im Speicher). Undo stellt den Schläger mit seiner ursprünglichen ID wieder her (`clubsRepo.restoreClub`), damit Historie/Session-Bezüge erhalten bleiben. *Alternative:* nativer `<dialog>` – verworfen (jsdom-Testbarkeit, eine Tonstufe genügt); neue ID beim Undo – verworfen (bricht Club-Bezüge der Schläge).

6. **Schläger-Formularzustand ist app.js-Zustand (`bagUi`).** `state.bagUi = { form: 'closed'|'add'|'edit', editingId, confirmDeleteId }` überlebt Render und Seitenwechsel. Moduswechsel (Anlegen/Bearbeiten/Abbrechen/Bestätigung) passieren in-place in der Schläger-Seite (kein `render()`, kein Draft-Überschreiben); asynchrone Render lesen `bagUi` (Modus) und den Entwurfsspeicher (Werte). *Grund:* Vertrag 11 (kein stiller Verlust); vermeidet, dass ein Add-Entwurf in eine Bearbeitung blutet.

7. **Persistenter Entwurfsspeicher in app.js, `configDraft.js` unverändert.** `render()` captured den lebenden Entwurf (über `captureConfigDraft`) in einen persistenten Store `state.configDraft` und restored daraus nach jedem Aufbau – auch über Seitenwechsel hinweg (IDs, die auf der neuen Seite fehlen, werden übersprungen). Der Store wird nur nach erfolgreichem Speichern geleert (Sync-Speichern, Club-Speichern, Autosave), nie bei Render oder Seitenwechsel. Die Sync-Draft-Behandlung bleibt zentral in `app.js`/`configDraft.js`, damit die sessionStorage-Schicht später daneben sitzen kann. *Grund:* Lead-Vorgabe; Vertrag 11. *Alternative:* Draft pro Seite wegwerfen – verworfen (verliert Eingaben beim Navigieren).

8. **Kontrast auf Token-Ebene.** `--accent` dunkler (White ≥4.5:1), `--danger` dunkler (White ≥4.5:1) plus `--danger-text` für Fehlertext auf Dunkel; neuer `--field-border` (≥3:1 auf Fläche) und `--placeholder` (≥4.5:1). Erfolg-Text nutzt `--accent-text`. Die Bag-Spec assertet ein berechnetes Paar. *Alternative:* Kontrast pro Element – verworfen (Vertrag 10: Token-Ebene); nur Schriftgewicht erhöhen – verworfen (16 px/500 ist kein „large text“, 3:1 reicht nicht).

9. **Sortierung nach angezeigter Mindestdistanz.** Die Liste sortiert aufsteigend nach `displayValue(minDistance, club.unit, unit)` (in die Anzeige-Einheit umgerechnet), bei Gleichstand nach Maxdistanz und Name – deterministisch, nicht UUID-Reihenfolge. *Grund:* gemischte Einheiten sollen visuell aufsteigend erscheinen; Vertrag/Plan „aufsteigend nach minDistance“.

## Risks / Trade-offs

- **Screen-Split ändert Spec-Selektoren:** alle Settings-Specs werden bewusst migriert (Navigation + Selektoren), Assertions nicht abgeschwächt. Die drei Sync-Szenarien des anderen Leads bleiben wortgleich und grün.
- **Undo nur im Speicher:** ein Reload innerhalb der 5 s verwirft die Undo-Möglichkeit (bewusst, Plan-Empfehlung).
- **Autosave-Debounce:** ein sehr schneller Seitenwechsel innerhalb von 400 ms könnte eine ungespeicherte Änderung verlieren; der persistente Store hält den Wert, und das Validierungstor speichert Ungültiges nie.
- **iOS-Fokus:** programmatischer Fokus nach Render ist best-effort (siehe `configDraft.js`); die Werte sind die Garantie.