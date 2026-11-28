# Proposal

## Why

Die Impeccable-Kritik der ersten Seite (Setup, `app/src/ui/setupView.js`) bewertet **17/40 (Poor)**. Der Bildschirm funktioniert formal – Fokus, Kontrast, native Felder, ehrlicher Leerzustand –, erzählt aber nicht, was das Produkt ausmacht: Die Range, die der Nutzer gleich trainiert, ist die kleinste Information der Seite (16 px in zwei Feldern); es gibt keine Anzeige-Zahl, keine Zusammenfassung der startenden Session und keinen Ein-Tipp-Start für den Routinier. Gleichzeitig liegen Experteneinstellungen (Toleranz-Modus) auf dem kritischen Pfad, ändern still ihre Bedeutung (5 yd → 5 %), die Start-Aktion schwebt 272 px über dem Daumen (bei 320 px und im Querformat unter der Falz), und Fehler erscheinen nur als `window.alert`.

Der Change setzt die vom Nutzer gewählte Richtung um: **Hierarchie zuerst, Start-Pfad neu gedacht** – das Setup wird eine Pre-Shot-Karte, die eine Session bestätigt, statt ein Formular, das sie konfiguriert.

## What Changes

- **Pre-Shot-Karte statt Formular.** Der Setup-Screen zeigt oben Schläger und Range als Display-Zahl (5rem-Regel aus `DESIGN.md`), darunter eine einzeilige Zusammenfassung (Modus · Toleranz · Einheit) und unten die eine primäre Aktion, daumen-verankert mit `env(safe-area-inset-bottom)`. Die Kopfzeile trägt nur noch den Titel; „Sessions“ und „Einstellungen“ werden sekundäre Fußaktionen (≥44 px) unter dem Start-Button.
- **Ein-Tipp-Start mit „Wie letzte Session“.** Existiert eine abgeschlossene Session, übernimmt die Karte deren Schläger, Range, Modus und Toleranz und markiert das sichtbar. Ein Tipp startet exakt diese Session. Ohne Historie wird der zuletzt benutzte Schläger (sonst der erste) mit seiner gespeicherten Range vorbelegt. Abweichungen sind über „Schläger ändern“ bzw. „Range anpassen“ erreichbar; die angepasste Range wird als „angepasst · zurücksetzen“ markiert und ist ausdrücklich nur für diese Session gültig.
- **Experteneinstellungen hinter Disclosure, Toleranz ehrlich angezeigt.** Modus (Carry/Total) bleibt sichtbar als 44-px-Segmentauswahl; die Toleranz steht als read-only Zeile („Toleranz ±5,5 yd“) mit „ändern“, das die bisherigen Felder einblendet. Der aus den Einstellungen umgerechnete Default wird exakt (höchstens eine Nachkommastelle) angezeigt, nie gerundet auf einen anderen Wert als den gespeicherten. Ein Moduswechsel rechnet den Wert um oder leert das Feld – er deutet die Ziffer nicht still um. Das sichtbare Label heißt **„Toleranz“** (wie schon im Einstellungs-Index), nicht „Fehlschlag-Schwelle“.
- **Erster Start ohne Schläger.** Statt eines deaktivierten grünen Blocks zeigt die leere Karte eine echte primäre Aktion „Ersten Schläger anlegen“, die direkt `#/einstellungen/schlaeger` öffnet; der Satz darunter erklärt in einem Halbsatz, warum. Kein deaktiviertes Formular bleibt stehen.
- **Validierung im Feld statt `window.alert`.** Min/Max und Toleranz validieren inline: deutscher Fehlertext unter der Zeile, `aria-invalid`, Fokus im Feld, Start bis zur Korrektur gesperrt. Range ist auf 1–250 begrenzt, wenn Spracheingabe aktiv ist (die Grammatik kennt nur 1–250), sonst 1–999; Dezimalkomma wird akzeptiert oder abgewiesen, nie still zu ×10. Beim Start zeigt der Button „Startet …“, ist deaktiviert und `aria-busy`, damit ein zweiter Tipp keine zweite Session anlegt.
- **Trefferflächen und Textskalierung.** Kopf-nahe Aktionen entfallen; alle verbleibenden Ziele sind ≥44 px (Fußaktionen, Segmentzeilen, Toleranzfeld ≥88 px). Bei 320 px und bei 200 % Text skalieren Titel und Karte ohne horizontales Scrollen, ohne abgeschnittene Beschriftungen und ohne verschwindende Überschrift.
- **System-Korrekturen.** Der fehlerhafte Selektor `.mode-set legend` wird beseitigt; Fieldsets nutzen kein `display:flex` mehr (Ursache für den durch die Legende laufenden Rahmen und die 63,6-px-gestreckten Felder). Die Segmentauswahl ist die einzige Auswahlfläche ohne Grün – Grün bleibt der Start-Aktion vorbehalten. Einheiten werden programmatisch mit ihren Feldern verknüpft (`aria-describedby`), und der Grund für einen gesperrten Start ist für Screenreader erreichbar.
- **Dokumentation.** `DESIGN.md` erhält die Pre-Shot-Karte als Setup-Komponente, die Segmentauswahl und die Fuß-Navigation; die 5rem-Regel gilt damit auch auf der Wurzel.

## Capabilities

### New Capabilities

- keine

### Modified Capabilities

- `practice-session`: Session-Setup wird als Pre-Shot-Karte mit Ein-Tipp-Start aus der letzten Session, Range-Disclosure samt Reset, read-only Toleranz, Inline-Validierung, In-Flight-Zustand, 1–250-Range bei aktiver Sprache und einem echten Erster-Start-Pfad beschrieben.
- `settings-screen`: Das sichtbare Label der Schwelle heißt „Toleranz“ und der Hinweis erklärt in einem Satz, wann ein Schlag als Treffer zählt; die Semantik (`thresholdUnit`, absolut/prozentual) bleibt unverändert.
- `screen-routing`: Der Setup-Kopf trägt nur noch den Titel; „Sessions“ und „Einstellungen“ sind sekundäre Fußaktionen. Der Titel bleibt bei 320 px und 200 % Text einzeilig und lesbar (keine Ellipse als einziger Ausweg), ohne horizontales Scrollen.
- `e2e-tests`: neue Browser-Regression `app/e2e/setup-card.spec.js` für Ein-Tipp-Start, Disclosure/Reset, Inline-Validierung, Erster-Start-Pfad, Trefferflächen, Fuß-Verankerung und 320-px-/200-%-Reflow; bestehende Specs werden auf die neuen Selektoren und Fußaktionen angepasst.

## Impact

- **App:** `app/src/ui/setupView.js` (Neubau der Karte, Disclosure, Inline-Validierung, In-Flight, Erster Start), `app/src/ui/app.js` (letzte Session laden, Start-Guard, Fehler-/Startzustand, Navigation zum Schläger-Screen), `app/src/style.css` (Karte, Display-Zahl, Segmente, Disclosure, Fußaktionen, Safe-Area, Fieldset-Fix, Reflow), `app/src/ui/configView.js` und `app/src/ui/statsView.js` (Label „Toleranz“).
- **Tests:** neu `app/e2e/setup-card.spec.js`; Anpassungen in `app/e2e/session-tolerance.spec.js`, `app/e2e/navigation-hub.spec.js`, `app/e2e/navigation.spec.js`, `app/e2e/clubs.spec.js`, `app/e2e/offline.spec.js`, `app/e2e/csv-export.spec.js`, `app/e2e/deployment.spec.js`, `app/e2e/session-flow.spec.js`, `app/e2e/session-input.spec.js`, `app/e2e/voice-*.spec.js` (Selektoren/Flows); Vitest `app/src/ui/setupView.test.js` (Defaults, Validierung, Disclosure, Anzeigeformat).
- **Design:** `DESIGN.md` (Pre-Shot-Karte, Segmente, Fuß-Navigation, Toleranzzeile, Safe-Area); keine neuen Farben, ein neuer Radius bleibt aus.
- **Daten:** keine Migration, kein neues Feld. Die letzte Session wird aus vorhandenen `sessions` gelesen; gespeicherte Sessions bleiben unverändert.
- **Out of scope:** Server-Sync, Export, `session-tolerance`-Semantik, KPI-Label „Innerhalb Schwelle“ im Verlauf, ML-Ziele, Umbau der Einstellungs-Unterseiten.
