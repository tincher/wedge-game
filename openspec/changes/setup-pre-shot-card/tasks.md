# Tasks

## 1. Setup-Zustand und Startwerte

- [x] 1.1 In `app.js` einen `state.setup`-Zustand (`clubId`, `rangeMin`, `rangeMax`, `mode`, `toleranceMode`, `tolerance`, `rangeBase`, `toleranceBase`, `origin`, `rangeOpened`/`toleranceOpened`/`clubOpened`) einführen und beim Laden des Setups aus `getAllSessions()` die letzte Session mit `endedAt` ermitteln; Verifikation: `app/src/ui/app.test.js` deckt die Reihenfolge „letzte Session → letzter Schläger → erster Schläger“ und den Fall eines gelöschten Schlägers ab (3 neue Tests, grün).
  - `rangeAdjusted` wird abgeleitet (`setupDiffersFromDefaults`) statt gespeichert, damit Markierung und Werte nie auseinanderlaufen. Die Offen-Zustände der Disclosures liegen ebenfalls im Modell, damit ein Re-Render sie nicht schließt.
- [x] 1.2 Reine Helfer `resolveSetupDefaults({ clubs, settings, lastSession, lastClubId })` und `setupDiffersFromDefaults(...)` in `app/src/ui/setupView.js` (exportiert) implementieren; Verifikation: Vitest in `app/src/ui/setupView.test.js` für alle drei Vorbelegungsfälle, `rangeAdjusted`-Erkennung und Toleranz-Prefill in Session-Einheit (grün).
- [x] 1.3 `handleStartSession` gegen Doppelstart absichern (`state.starting`, früher Return) und den Zustand nach Erfolg/Fehler zurücksetzen; Verifikation: Vitest mit zwei synchron ausgelösten Aufrufen erzeugt genau eine `createSession`-Interaktion (`app.test.js`, grün); zusätzlich E2E „a double tap creates exactly one session“.

## 2. Pre-Shot-Karte rendern

- [x] 2.1 `renderSetupView` auf die Kartenstruktur umbauen: Herkunft, Schlägerzeile mit „Schläger ändern“, Display-Block (Range + Einheit), Faktenzeile (Modus · Toleranz), primäre Aktion, Fuß mit `#open-sessions`/`#open-config`; Verifikation: Vitest prüft die gerenderten Rollen/Texte und dass `#start-session` sowie beide Fuß-IDs vorhanden sind (grün).
- [x] 2.2 „Schläger ändern“ als Select im Kontext der Karte: Wechsel setzt Range, Modus und Toleranz auf die Werte des gewählten Schlägers zurück und entfernt „Wie letzte Session“; Verifikation: Vitest (Wechsel aktualisiert Display-Block und `rangeAdjusted`) plus E2E-Szenario `changing the club re-seeds the card and drops the last-session origin` (grün).
- [x] 2.3 Erster-Start-Variante ohne Schläger rendern: `#start-session` mit Label „Ersten Schläger anlegen“ und Navigation zu `#/einstellungen/schlaeger`, kein Select/Range/Segment, Erklärungssatz sichtbar; Verifikation: Vitest-Markup-Test und E2E-Szenario „the first start without a club leads to the club screen“ (grün).
  - Abweichung zu `design.md` (Entscheidung 7): Design nannte `#create-club`; umgesetzt ist `#start-session` wie in `tasks.md` und im Risiko-Abschnitt („dieselbe ID für beide Zustände“). Design-Notiz angepasst.

## 3. Disclosure, Reset und Toleranz-Grammatik

- [x] 3.1 `#range-disclosure` und `#tolerance-disclosure` als Buttons mit `aria-expanded`/`aria-controls` implementieren, inklusive Fokusführung ins erste Feld beim Öffnen; Verifikation: Vitest prüft ARIA-Attribute, Fokusziel und dass der Offen-Zustand im Modell überlebt (grün).
- [x] 3.2 „angepasst · zurücksetzen“ für Range und Toleranz einbauen; Reset stellt die gespeicherte Schläger-Range bzw. den Einstellungs-Default wieder her; Verifikation: Vitest für beide Resets und das Verschwinden der Markierung, dazu E2E `range disclosure adjusts and resets the session range only` (grün).
  - Baseline der Markierung ist die Vorbelegung der Karte; „zurücksetzen“ setzt zugleich die neue Baseline (Range = Club-Range, Toleranz = Einstellungs-Default).
- [x] 3.3 `formatToleranceValue(value, unit)` mit `Intl.NumberFormat('de-DE', { maximumFractionDigits: 1 })` implementieren und die Toleranzzeile daran binden; der Session-Wert bleibt die exakte Umrechnung; Verifikation: Vitest für 5 m → „5,5 yd“, 5 yd → „5 yd“, 7,5 % → „7,5 %“ und für die unveränderte gespeicherte Toleranz; E2E bestätigt den exakten Session-Wert (grün).
- [x] 3.4 Moduswechsel absolut ↔ prozentual rechnet um oder leert das Feld, statt die Ziffer zu übernehmen; Verifikation: Vitest (5 yd → Modus prozentual ergibt keinen unveränderten Wert 5 %) und E2E `a tolerance mode switch clears the value instead of reinterpreting it` (grün).
  - Umgesetzt als „Feld leeren“ (die Spec erlaubt „umrechnen oder leeren“); ein stilles Umdeuten ist ausgeschlossen, die Karte zeigt bis zur Eingabe „Toleranz –“.

## 4. Validierung, Startzustand, Erster Start

- [x] 4.1 Inline-Validierung für Min/Max und Toleranz implementieren (`role="alert"`-Fehlerzeile, `aria-invalid`, `aria-describedby`, Fokus ins erste ungültige Feld), `window.alert` aus `setupView.js` entfernen; Verifikation: Vitest für jede Fehlerklasse (leer, 0, Min ≥ Max, nicht ganzzahlig, Komma, > 250 bei aktiver Sprache) und E2E ohne nativen Dialog (grün).
- [x] 4.2 Range-Obergrenze 1–250 bei aktiver Sprache, sonst 1–999, inklusive Hinweistext am Feld; Verifikation: Vitest für beide Sprachzustände und E2E-Szenario `voice input limits the range to 250` (grün).
- [x] 4.3 Startzustand „Startet …“ mit `disabled` und `aria-busy`, Rückkehr bei Erfolg/Fehler, `aria-describedby` der gesperrten Aktion auf die Begründung; Verifikation: Vitest (Markup und Zustandswechsel) und E2E (Doppeltipp erzeugt eine Session) (grün).
  - Gesperrt (ungültige Werte) ist als `aria-disabled="true"` umgesetzt, nicht als `disabled`: Ein Screenreader hört den Zustand, und der Tipp blendet trotzdem den Grund ein, statt ins Leere zu laufen. Nur der laufende Start ist echt `disabled`. Design-Entscheidung 6 entsprechend präzisiert.
- [x] 4.4 Einheiten programmatisch verknüpfen (Range-Einheit an Min/Max, Toleranz-Einheit an den Toleranzwert) und die Segmentauswahl als benannte Radiogruppe mit 44-px-Optionen auszeichnen; Verifikation: Vitest prüft `aria-describedby`/Gruppennamen, E2E prüft die Höhe der Optionen (grün).

## 5. Gestaltung, Reflow und Dokumentation

- [x] 5.1 `style.css`: Pre-Shot-Karte, Display-Zahl (`clamp(1.75rem, 9.5vw, 3rem)`, `tabular-nums`, Einheit in `Flag Shadow`), Faktenzeile, Disclosure-Zeilen, Fußaktionen (44 px, 12 px Abstand) und `padding-bottom: calc(16px + env(safe-area-inset-bottom))`; Verifikation: Screenshots bei 390×844, 320×700 und 390/32 px ohne Überlauf, Start-Aktion vollständig sichtbar (Pfade im Bericht).
- [x] 5.2 Fieldsets ohne `display:flex` neu aufbauen, Legenden mit `padding-inline` versehen, den toten Selektor `.mode-set legend` entfernen und `viewport-fit=cover` ergänzen; Verifikation: Legend-Rahmen schneidet den Text nicht mehr (Screenshot), `document.documentElement.scrollWidth === clientWidth` bei 320 px (grün).
  - `app/index.html` trägt jetzt `viewport-fit=cover` (nur das Viewport-Meta, sonst unverändert; Datei-Eigentum in Roadmap §5 entsprechend ergänzt). Damit greift `padding-bottom: calc(16px + env(safe-area-inset-bottom))` der Karte auf dem Gerät. Desktop-Chromium hat keine Notch, dort bleibt der Effekt 0 – der iPhone-Blick gehört zur optischen Abnahme.
- [x] 5.3 `DESIGN.md`: Pre-Shot-Karte, Segmentauswahl, Fuß-Navigation, Toleranzzeile, Display-Zahl auf der Wurzel und Safe-Area dokumentieren; Verifikation: `DESIGN.md` nennt die neuen Komponenten und keine widersprüchliche Regel mehr (insbesondere „eine primäre Aktion“ und „kein zweites Grün“).
- [x] 5.4 `configView.js` und `statsView.js`: sichtbares Label auf „Toleranz“ umstellen und den Trefferbegriff im Hinweis erklären; Verifikation: Vitest für Label/Hinweis (Meter und Prozent) und bestehende Settings-Specs bleiben grün.

## 6. E2E-Regression

- [x] 6.1 `app/e2e/setup-card.spec.js` neu schreiben: Ein-Tipp-Start aus der letzten Session, Vorbelegung ohne Historie, Range-Disclosure + Reset, Toleranz-Disclosure + exakter Anzeigewert, Inline-Validierung, Erster-Start-Pfad, 44-px-Trefferflächen, Fuß-Verankerung, 320 px/200 % ohne Überlauf; Helfer aus `app/e2e/helpers/settings.js` und `app/e2e/helpers/voiceMocks.js` verwenden; Verifikation: `cd app && npx playwright test e2e/setup-card.spec.js` — 12/12 grün.
- [x] 6.2 Bestehende Specs auf Fußaktionen und Disclosure anpassen: `session-tolerance.spec.js` (Toleranz erst über `#tolerance-disclosure`), `navigation-hub.spec.js`, `navigation.spec.js`, `clubs.spec.js`, `offline.spec.js`, `csv-export.spec.js`, `deployment.spec.js`, `session-flow.spec.js`, `session-input.spec.js`, `voice-input.spec.js`, `voice-session.spec.js`, `voice-settings.spec.js`; Verifikation: jede angefasste Spec läuft einzeln grün, keine Zusicherung wird stillschweigend entfernt.
  - Tatsächlich angepasst werden mussten: `session-tolerance.spec.js` (Disclosure vor den Feldern, read-only Wert zusätzlich geprüft), `navigation-hub.spec.js` (Kopf trägt keinen Button mehr; Titel bei 320 px vollständig statt Ellipse; Fußaktionen ≥44 px unter der Start-Aktion), `settings-index.spec.js` (Label „Toleranz“, Trefferbegriff im Hinweis) sowie `security.spec.js`, `offline.spec.js`, `navigation.spec.js`, `deployment.spec.js` (frische Installation ohne Schläger: `#start-session` statt Rollenname „Session starten“ – die Zusicherung „Setup ist gerendert“ bleibt). `clubs.spec.js`, `csv-export.spec.js`, `session-flow.spec.js`, `session-input.spec.js` und die Voice-Specs blieben unverändert grün.
- [x] 6.3 Vollständiges Gate: `cd app && npm run build && npm run test:e2e && npm test` — Build exit 0, E2E 0 failures (inklusive neuer Spec), Vitest grün.
  - E2E braucht `varlock` im PATH (`env-config.spec.js` spawnt `varlock`, der PATH dieses Sandbox-Shells enthält nur `~/.config/varlock/bin` mit literaler Tilde): mit `PATH="$HOME/.cache/varlock/bin:$PATH" XDG_CONFIG_HOME="$HOME/.cache/varlock/xdg"` läuft die Suite vollständig.

## 7. OpenSpec-Abschluss

- [x] 7.1 `openspec validate setup-pre-shot-card --strict` erfolgreich; Verifikation: Exit 0 ohne Warnungen.
- [x] 7.2 Kurzer Abgleich der geänderten Specs gegen den Code: keine Anforderung ohne Deckung, keine Deckung ohne Anforderung; Verifikation: Notiz im Change mit den geprüften Spec-Dateien und Szenarien.

## Nachweise (7.2)

Abgleich der Deltas gegen die Implementierung und die Tests:

- `specs/practice-session/spec.md` — „Session-Setup“ (Karte, Ein-Tipp-Start, letzte Session, Änderungswege, Range-Reset, read-only Toleranz, exakte Umrechnung, Startzustand, Doppeltipp) ist gedeckt durch `app/src/ui/setupView.js`, `app/src/ui/app.js#loadSetupState`/`handleStartSession`, `app/src/ui/setupView.test.js` (Vorbelegung, Format, Disclosure, Reset, Moduswechsel, Startzustand, Doppeltipp) und `app/e2e/setup-card.spec.js` (Ein-Tipp-Start, Vorbelegung ohne Historie, Range-Reset, exakter Toleranzwert, Doppeltipp).
- `specs/practice-session/spec.md` — „Gültige Eingaben vor dem Start“ (Inline-Fehler, aria-invalid, Fokus, Sperre, kein `window.alert`, 1–250/1–999, ganze Zahlen, Komma, aria-describedby): `validateSetupValues`/`parseNumberInput` plus Vitest-Fehlerklassen und E2E `inline validation…`, `voice input limits the range to 250`, `a tolerance mode switch…`.
- `specs/practice-session/spec.md` — „Setup-Zustand ist für Hilfstechnologie zugänglich“ (`aria-describedby` der Einheiten, benannter „Toleranz ändern“-Button, Radiogruppe „Modus“ mit 44-px-Optionen): Markup in `renderSetupView`, Vitest (Gruppenname, ARIA) und E2E `hit areas and the footer hold at 390 and 320 px`.
- `specs/screen-routing/spec.md` — „Einheitliche Kopfzeile mit einzeiligem Titel“ (Setup-Kopf nur Titel, 57 px, Titel vollständig ab 320 px und bei 200 % Text, Navigation im Fuß): `app/src/ui/setupView.js` (Header), `app/src/style.css` (`.setup-header`, `.setup-footer`), `app/e2e/navigation-hub.spec.js` (57 px, kein Header-Button, voller Titel bei 390/320, Fuß ≥44 px) und `app/e2e/setup-card.spec.js` (320 px/200 % ohne Überlauf).
- `specs/settings-screen/spec.md` — „Schwellen-Einheit in Label und Hinweis“ (Label „Toleranz (Meter)“/„(%)“, Trefferbegriff im Hinweis, gespeicherte Einheit + Äquivalent, Index „Yards · Toleranz 5 m“): `app/src/ui/configView.js` (`thresholdHintText`, Label), `configView.test.js` und `settings-index.spec.js`; die Index-Zusammenfassung war bereits korrekt und bleibt unverändert.
- `specs/e2e-tests/spec.md` — „E2E-Suite deckt die Pre-Shot-Karte ab“: `app/e2e/setup-card.spec.js` mit 12 Szenarien, Helfer aus `helpers/settings.js` und `helpers/voiceMocks.js`, plus die angepassten bestehenden Specs (siehe 6.2).
