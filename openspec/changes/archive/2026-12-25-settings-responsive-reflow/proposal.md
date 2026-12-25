# Proposal

## Why

Bei 320×568 und bei 200 % Text (Root 32 px) brechen der Einstellungen-Index, die Schlägerliste sowie Titel und Modellinfo in Einheit/Spracheingabe sichtbar auseinander: Das Dokument läuft horizontal über (Index 588 px bei 390 px, 326 px bei 320 px), Schlägernamen kollabieren auf 0–29 px Breite, Header-Titel liegen unter Zurück-Chevron oder Kopfaktion, und „Einheit und Schwelle“ sowie die Voice-Modellzeile werden abgeschnitten. Das widerspricht dem Produktversprechen „Lesbarkeit bei Außenlicht / große Bedienelemente“ und DESIGN.md (eine Spalte, 44-px-Trefferflächen, keine Breakpoint-Erfindung). Dieser Change ist Change 1 von 4 und behebt zuerst ausschließlich das responsive Reflow-Problem (Priority Issue 1 der Impeccable-Kritik); Copy, Systemfarben und Sync-Disclosure folgen in Changes 2–4.

## What Changes

- **Settings-Header reflowt ohne Überdeckung:** Titelreservierung und Seitenaktionen messen in `em` statt in festen Pixeln; die Header-Aktion (z. B. „+ Hinzufügen“) weicht bei Platzmangel in eine eigene Zeile unter dem Titel, statt den Titel zu überdecken. Der 44×44-px-Zurück-Chevron bleibt bei jeder Textgröße eine eigene Seitenspalte; bei 390×844 und Normalschrift bleiben 57 px (±1 px) Kopfhöhe und viewport-zentrierter Titel erhalten.
- **Settings-Index stapelt Label und Zusammenfassung:** Zeilen verwenden kein starres `white-space: nowrap` mehr für die Summe; Label und Zusammenfassung dürfen umbrechen bzw. bei Enge untereinander stehen (`min-width: 0`, Flex-Wrap), der Chevron bleibt innerhalb der Zeilenfläche.
- **Schlägerliste gibt dem Namen Vorrang:** `.club-row-name` erhält bei Platzmangel die volle Zeilenbreite und darf zweizeilig umbrechen bzw. mit Ellipse kürzen; Range und Löschen rutschen bei Enge in eine zweite Zeile. Kein 0-px-Klipping; langer Vollname bleibt über den zugänglichen Namen (z. B. `aria-label`) erreichbar.
- **Einheit und Spracheingabe bleiben lesbar:** Der Seitentitel „Einheit und Schwelle“ wird nicht mehr abgeschnitten (Reservierung/Umbruch gemäß Header-Regeln); die Voice-Modellzeile bricht Modellname/Status um, statt über den Rand zu laufen.
- **Container-/em-basierte Anpassung statt neuer Breakpoints:** Reflow nutzt `em`-basierte Container-Queries bzw. bestehende Muster (wie Hub-Karten und Schuss-Tabelle); es entsteht kein neuer Pixel-Breakpoint, keine zweite Spalte, kein Schatten/Gradient.
- **DESIGN.md eng begrenzt aktualisieren:** Die dauerhafte Header-Layoutentscheidung wird in `DESIGN.md` dokumentiert (Titelreservierung in `em`, Titelumbruch/Header-Wachstum bei 320 px/200 %, Header-Aktion in eigener Zeile unter dem Titel, 390×844-Normalzustand unverändert 57 px/zentriert). **Keine** Control-/Farb-/Token-Änderungen in `DESIGN.md` – die gehören zu Change 2 (`settings-system-controls`).
- **Neue Playwright-Spec `app/e2e/settings-responsive.spec.js`** prüft 320×568 und 390×844 mit Root 32 px über Index, Schläger, Einheit, Spracheingabe, Daten und Sync sowie die unveränderten 390-px-Header-Garantien.

Nicht in diesem Change: Copy/Fehlersprache/Jargon (Change 4), System-/Control-Farben und Schriften (Change 2), Sync-Disclosure/Sticky-Bar (Change 3), Datenmodell, Sync/Export/Schwellen-Semantik. `DESIGN.md` wird ausschließlich um die Header-Layoutregeln dieses Changes ergänzt; Control-, Farb- und Token-Regeln bleiben unangetastet (Change 2).

## Capabilities

### New Capabilities

Keine.

### Modified Capabilities

- `settings-screen`: Header-Verhalten bei 320 px/200 % Text (Titel nicht überdeckt, Aktion umbricht), Index-Zeilen mit stapelnder Zusammenfassung, lesbare Einheit-/Voice-Inhalte, kein horizontaler Overflow.
- `club-configuration`: Schlägerliste bei Platzmangel mit Vorrang für den Namen (Umbruch/Ellipse, kein 0-px-Klipping, zugänglicher Vollname, Range/Löschen in zweiter Zeile).
- `e2e-tests`: Neue Spec `app/e2e/settings-responsive.spec.js` mit Szenarien für 320×568, Root 32 px, Header-/Zeilen-/Bag-Garantien und den grünen Gesamtlauf via `cd app && npm run test:e2e`.

## Impact

- UI/Styles: `app/src/style.css` (Header, Settings-Index, Club-Liste, Voice-Modellzeile; em-/Container-Queries), ggf. `app/src/ui/viewHeader.js`, `app/src/ui/configBagView.js` (zugänglicher Vollname) und `app/src/ui/configIndexView.js` (Struktur für Umbruch).
- Tests: neue Datei `app/e2e/settings-responsive.spec.js`; bestehende Specs `settings-index.spec.js`, `bag-screen.spec.js`, `settings-build-stamp.spec.js` bleiben grün.
- Keine Änderungen an IndexedDB-Schema, Sync/Export, Schwellenlogik, `errors.json` oder i18n-Katalogen.
- `DESIGN.md`: begrenzte Aktualisierung der Layout-/Header-Sektion (Titelreservierung in `em`, Titelumbruch und Header-Wachstum bei 320 px/200 %, Header-Aktion in eigener Zeile, 390×844-Normalzustand 57 px/zentriert); keine Control-/Farb-/Token-Änderungen.
- Spätere Migration: Change 4 (`settings-copy-and-spec`) benennt die Gruppe „Einheit und Schwelle“ in „Einheit und Toleranz“ um. Dieser Change nutzt den heutigen Titel und die neuen Test-/Spec-Referenzen werden in Change 4 migriert.
