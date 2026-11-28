# Tasks

## 1. Setup-Zustand und Startwerte

- [ ] 1.1 In `app.js` einen `state.setup`-Zustand (`clubId`, `rangeMin`, `rangeMax`, `mode`, `toleranceMode`, `tolerance`, `rangeAdjusted`, `toleranceBase`) einführen und beim Laden des Setups aus `getAllSessions()` die letzte Session mit `endedAt` ermitteln; Verifikation: `app/src/ui/app.test.js` deckt die Reihenfolge „letzte Session → letzter Schläger → erster Schläger“ und den Fall eines gelöschten Schlägers ab.
- [ ] 1.2 Reine Helfer `resolveSetupDefaults({ clubs, settings, lastSession })` und `setupDiffersFromDefaults(...)` in `app/src/ui/setupView.js` (exportiert) implementieren; Verifikation: Vitest in `app/src/ui/setupView.test.js` für alle drei Vorbelegungsfälle, `rangeAdjusted`-Erkennung und Toleranz-Prefill in Session-Einheit.
- [ ] 1.3 `handleStartSession` gegen Doppelstart absichern (`state.starting`, früher Return) und den Zustand nach Erfolg/Fehler zurücksetzen; Verifikation: Vitest mit zwei synchron ausgelösten Aufrufen erzeugt genau eine `createSession`-Interaktion.

## 2. Pre-Shot-Karte rendern

- [ ] 2.1 `renderSetupView` auf die Kartenstruktur umbauen: Herkunft, Schlägerzeile mit „Schläger ändern“, Display-Block (Range + Einheit), Faktenzeile (Modus · Toleranz), primäre Aktion, Fuß mit `#open-sessions`/`#open-config`; Verifikation: Vitest prüft die gerenderten Rollen/Texte und dass `#start-session` sowie beide Fuß-IDs vorhanden sind.
- [ ] 2.2 „Schläger ändern“ als Select im Kontext der Karte: Wechsel setzt Range, Modus und Toleranz auf die Werte des gewählten Schlägers zurück und entfernt „Wie letzte Session“; Verifikation: Vitest (Wechsel aktualisiert Display-Block und `rangeAdjusted`) plus E2E-Szenario im neuen Spec.
- [ ] 2.3 Erster-Start-Variante ohne Schläger rendern: `#start-session` mit Label „Ersten Schläger anlegen“ und Navigation zu `#/einstellungen/schlaeger`, kein Select/Range/Segment, Erklärungssatz sichtbar; Verifikation: Vitest-Markup-Test und E2E-Szenario „Erster Start führt zum Schläger-Screen“.

## 3. Disclosure, Reset und Toleranz-Grammatik

- [ ] 3.1 `#range-disclosure` und `#tolerance-disclosure` als Buttons mit `aria-expanded`/`aria-controls` implementieren, inklusive Fokusführung ins erste Feld beim Öffnen; Verifikation: Vitest prüft ARIA-Attribute und Fokusziel.
- [ ] 3.2 „angepasst · zurücksetzen“ für Range und Toleranz einbauen; Reset stellt die gespeicherte Schläger-Range bzw. den Einstellungs-Default wieder her; Verifikation: Vitest für beide Resets und das Verschwinden der Markierung.
- [ ] 3.3 `formatToleranceValue(value, unit)` mit `Intl.NumberFormat('de-DE', { maximumFractionDigits: 1 })` implementieren und die Toleranzzeile daran binden; der Session-Wert bleibt die exakte Umrechnung; Verifikation: Vitest für 5 m → „5,5 yd“, 5 yd → „5 yd“, 7,5 % → „7,5 %“ und für die unveränderte gespeicherte Toleranz.
- [ ] 3.4 Moduswechsel absolut ↔ prozentual rechnet um oder leert das Feld, statt die Ziffer zu übernehmen; Verifikation: Vitest (5 yd → Modus prozentual ergibt keinen unveränderten Wert 5 %) und E2E im neuen Spec.

## 4. Validierung, Startzustand, Erster Start

- [ ] 4.1 Inline-Validierung für Min/Max und Toleranz implementieren (`role="alert"`-Fehlerzeile, `aria-invalid`, `aria-describedby`, Fokus ins erste ungültige Feld), `window.alert` aus `setupView.js` entfernen; Verifikation: Vitest für jede Fehlerklasse (leer, 0, Min ≥ Max, nicht ganzzahlig, Komma, > 250 bei aktiver Sprache) und E2E ohne nativen Dialog.
- [ ] 4.2 Range-Obergrenze 1–250 bei aktiver Sprache, sonst 1–999, inklusive Hinweistext am Feld; Verifikation: Vitest für beide Sprachzustände und E2E-Szenario „Range über 250 bei aktiver Sprache“.
- [ ] 4.3 Startzustand „Startet …“ mit `disabled` und `aria-busy`, Rückkehr bei Erfolg/Fehler, `aria-describedby` der gesperrten Aktion auf die Begründung; Verifikation: Vitest (Markup und Zustandswechsel) und E2E (Doppeltipp erzeugt eine Session).
- [ ] 4.4 Einheiten programmatisch verknüpfen (Range-Einheit an Min/Max, Toleranz-Einheit an den Toleranzwert) und die Segmentauswahl als benannte Radiogruppe mit 44-px-Optionen auszeichnen; Verifikation: Vitest prüft `aria-describedby`/Gruppennamen, E2E prüft die Höhe der Optionen.

## 5. Gestaltung, Reflow und Dokumentation

- [ ] 5.1 `style.css`: Pre-Shot-Karte, Display-Zahl (`clamp(1.75rem, 9.5vw, 3rem)`, `tabular-nums`, Einheit in `Flag Shadow`), Faktenzeile, Disclosure-Zeilen, Fußaktionen (44 px, 12 px Abstand) und `padding-bottom: calc(16px + env(safe-area-inset-bottom))`; Verifikation: Screenshots bei 390×844, 320×700 und 390/32 px ohne Überlauf, Start-Aktion vollständig sichtbar.
- [ ] 5.2 Fieldsets ohne `display:flex` neu aufbauen, Legenden mit `padding-inline` versehen, den toten Selektor `.mode-set legend` entfernen und `viewport-fit=cover` ergänzen; Verifikation: Legend-Rahmen schneidet den Text nicht mehr (Screenshot), `document.documentElement.scrollWidth === clientWidth` bei 320 px.
- [ ] 5.3 `DESIGN.md`: Pre-Shot-Karte, Segmentauswahl, Fuß-Navigation, Toleranzzeile, Display-Zahl auf der Wurzel und Safe-Area dokumentieren; Verifikation: `DESIGN.md` nennt die neuen Komponenten und keine widersprüchliche Regel mehr (insbesondere „eine primäre Aktion“ und „kein zweites Grün“).
- [ ] 5.4 `configView.js` und `statsView.js`: sichtbares Label auf „Toleranz“ umstellen und den Trefferbegriff im Hinweis erklären; Verifikation: Vitest für Label/Hinweis (Meter und Prozent) und bestehende Settings-Specs bleiben grün.

## 6. E2E-Regression

- [ ] 6.1 `app/e2e/setup-card.spec.js` neu schreiben: Ein-Tipp-Start aus der letzten Session, Vorbelegung ohne Historie, Range-Disclosure + Reset, Toleranz-Disclosure + exakter Anzeigewert, Inline-Validierung, Erster-Start-Pfad, 44-px-Trefferflächen, Fuß-Verankerung, 320 px/200 % ohne Überlauf; Helfer aus `app/e2e/helpers/settings.js` und `app/e2e/helpers/voiceMocks.js` verwenden; Verifikation: `cd app && npx playwright test e2e/setup-card.spec.js` grün.
- [ ] 6.2 Bestehende Specs auf Fußaktionen und Disclosure anpassen: `session-tolerance.spec.js` (Toleranz erst über `#tolerance-disclosure`), `navigation-hub.spec.js`, `navigation.spec.js`, `clubs.spec.js`, `offline.spec.js`, `csv-export.spec.js`, `deployment.spec.js`, `session-flow.spec.js`, `session-input.spec.js`, `voice-input.spec.js`, `voice-session.spec.js`, `voice-settings.spec.js`; Verifikation: jede angefasste Spec läuft einzeln grün, keine Zusicherung wird stillschweigend entfernt.
- [ ] 6.3 Vollständiges Gate: `cd app && npm run build && npm run test:e2e && npm test` — Build exit 0, E2E 0 failures (inklusive neuer Spec), Vitest grün.

## 7. OpenSpec-Abschluss

- [ ] 7.1 `openspec validate setup-pre-shot-card --strict` erfolgreich; Verifikation: Exit 0 ohne Warnungen.
- [ ] 7.2 Kurzer Abgleich der geänderten Specs gegen den Code: keine Anforderung ohne Deckung, keine Deckung ohne Anforderung; Verifikation: Notiz im Change mit den geprüften Spec-Dateien und Szenarien.
