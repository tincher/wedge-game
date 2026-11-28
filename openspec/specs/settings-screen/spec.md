# settings-screen Specification

## Purpose

Die Einstellungen als Einstiegs-Index mit einer Unterseite je Gruppe (Schläger, Einheit und Schwelle, Spracheingabe, Daten, Sync): Der Nutzer sieht beim Öffnen die richtige Gruppe mit ihrer Wert-Zusammenfassung, ändert Einheit/Schwelle/Sprache per Autosave mit Validierungstor, speichert Sync explizit und exportiert Daten – ohne stillen Entwurfsverlust, mit sichtbarem Build-Stempel und reload-sicheren Entwürfen (Secret nie persistiert).

## Requirements

### Requirement: Einstellungs-Index mit Gruppenzeilen

Die App SHALL die Einstellungen als Index aus Gruppenzeilen öffnen: Schläger, Einheit und Schwelle, Spracheingabe, Daten und Sync. Jede Zeile SHALL eine Wert-Zusammenfassung und einen Chevron tragen und zu ihrer Unterseite führen. Der Index SHALL keinen Speichern-Button enthalten und am Ende einen Footer-Platzhalter (`#settings-footer`) bereitstellen. Die Schläger-Zusammenfassung nennt Anzahl und gesamte Range in der Anzeige-Einheit; Einheit und Schwelle nennt Anzeige-Einheit und Schwellenwert getrennt (z. B. „Yards · Toleranz 5 m“); Spracheingabe und Sync nennen An/Aus. Die Zusammenfassung MUST den gespeicherten Zustand zeigen, nie den Entwurf. Weicht ein Sync-Entwurf vom gespeicherten Zustand ab, SHALL die Sync-Zeile zusätzlich „Ungespeicherte Änderung“ anzeigen.

#### Scenario: Index zeigt Gruppen mit Zusammenfassung

- **WHEN** der Nutzer die Einstellungen öffnet
- **THEN** sieht er eine Liste von Gruppenzeilen mit Wert-Zusammenfassung und Chevron, ohne Speichern-Button

#### Scenario: Schläger-Zusammenfassung aktualisiert sich

- **WHEN** der Nutzer einen Schläger anlegt oder löscht und zum Index zurückkehrt
- **THEN** zeigt die Schläger-Zeile die neue Anzahl und Range

#### Scenario: Sync-Zeile zeigt den gespeicherten Zustand plus Entwurfshinweis

- **WHEN** der Nutzer den Sync-Schalter umlegt, ohne zu speichern, und zum Index zurückkehrt
- **THEN** nennt die Sync-Zusammenfassung weiterhin den gespeicherten Zustand („Aus“) und die Zeile zeigt zusätzlich „Ungespeicherte Änderung“

#### Scenario: Nach dem Speichern verschwindet der Hinweis

- **WHEN** der Nutzer den Sync-Entwurf erfolgreich speichert und zum Index zurückkehrt
- **THEN** nennt die Sync-Zusammenfassung „An“ und „Ungespeicherte Änderung“ ist nicht mehr sichtbar

### Requirement: Navigation und Zurück-Ziel

Die App SHALL jede Gruppe als eigene Unterseite mit einem Zurück-Button zum Index öffnen. Der Zurück-Button SHALL ein kompakter, einzeiliger 44×44-px-Chevron (`←`) mit dem zugänglichen Namen „Zurück“ sein; er MUST bei 390 px Breite nicht umbrechen. Der Titel (`h1`) SHALL auf allen Einstellungs-Screens horizontal exakt zentriert und einzeilig bleiben; die Kopfzeile SHALL auf allen fünf Screens dieselbe Höhe (57 px, ±1 px) haben. Der Zurück-Button des Index SHALL zum Ausgangspunkt der Einstellungen führen: wurde die Einstellungen aus der Statistik geöffnet, landet der Nutzer wieder in der Statistik; aus der Sessions-Liste wieder in der Sessions-Liste; aus dem Setup im Setup. Der Zurück-Button einer Unterseite SHALL immer zum Index führen, nie direkt zum Setup.

#### Scenario: Aus der Statistik geöffnet kehrt zur Statistik zurück

- **WHEN** der Nutzer die Einstellungen aus der Statistik öffnet und im Index Zurück tippt
- **THEN** landet er wieder in der Statistik, nicht im Setup

#### Scenario: Aus der Sessions-Liste geöffnet kehrt zur Liste zurück

- **WHEN** der Nutzer die Einstellungen aus der Sessions-Liste öffnet und im Index Zurück tippt
- **THEN** landet er wieder in der Sessions-Liste, nicht im Setup

#### Scenario: Unterseite kehrt zum Index zurück

- **WHEN** der Nutzer eine Unterseite (z. B. Einheit und Schwelle) öffnet und Zurück tippt
- **THEN** landet er im Einstellungs-Index

#### Scenario: Header bleibt bei 390 px einzeilig und zentriert

- **WHEN** der Nutzer bei 390×844 die Screens Einstellungen, Einheit und Schwelle, Spracheingabe, Daten, Sync und Schläger öffnet
- **THEN** ist die Kopfzeile jeweils 57 px (±1 px) hoch, der Zurück-Chevron einzeilig und der Titel-Mittelpunkt innerhalb von 1 px um die Viewport-Mitte

### Requirement: Autosave für Einheit, Schwelle und Sprache

Die App SHALL Änderungen an Anzeige-Einheit, Fehlschlag-Schwelle (Modus und Wert) und Spracheingabe automatisch nach kurzer Verzögerung (Debounce, etwa 400 ms) speichern, ohne Speichern-Button. Nach erfolgreichem Speichern SHALL eine sichtbare „Gespeichert“-Rückmeldung in einer `aria-live="polite"`-Zeile erscheinen. Die Index-Zusammenfassung SHALL die gespeicherte Änderung beim Zurücknavigieren anzeigen.

#### Scenario: Einheit ändern speichert automatisch mit Rückmeldung

- **WHEN** der Nutzer Einheit und Schwelle öffnet, die Einheit ändert und zurückgeht
- **THEN** ist die Änderung gespeichert, die Zusammenfassung aktualisiert, und eine Gespeichert-Rückmeldung (aria-live polite) war sichtbar

#### Scenario: Schwelle ändern speichert ohne Button

- **WHEN** der Nutzer einen gültigen Schwellenwert eingibt und die Debounce-Verzögerung verstreicht
- **THEN** ist der Wert gespeichert und die Gespeichert-Rückmeldung sichtbar, ohne dass ein Speichern-Button geklickt wurde

### Requirement: Schwellen-Validierung vor dem Speichern

Die App SHALL die Fehlschlag-Schwelle pro Modus validieren, bevor ein Wert `settingsRepo` erreicht: absolut eine ganze Zahl größer als 0, prozentual eine Dezimalzahl größer als 0. Leere, 0 oder ungültige Werte MUST nie persistiert werden. Ungültige Eingabe SHALL im Feld bleiben, einen deutschen Inline-Fehler am Feld zeigen, `aria-invalid` setzen und den Fokus im Feld behalten; solange der Wert ungültig ist, SHALL kein Autosave stattfinden. Die Semantik der Schwelle (absolut in `thresholdUnit`, prozentual als Anteil) bleibt durch `session-tolerance` bestimmt und wird hier nicht geändert.

#### Scenario: Leere oder 0 Schwelle bleibt erhalten und wird nicht gespeichert

- **WHEN** die Fehlschlag-Schwelle leer oder 0 ist
- **THEN** bleibt die Eingabe erhalten, ein deutscher Inline-Fehler steht am Feld, aria-invalid ist gesetzt und der Fokus liegt im Feld

#### Scenario: Nicht-ganzzahlige absolute Schwelle wird abgewiesen

- **WHEN** der Nutzer im absoluten Modus einen nicht-ganzzahligen Wert eingibt
- **THEN** zeigt die App einen deutschen Inline-Fehler, setzt aria-invalid und speichert den Wert nicht

#### Scenario: Prozentuale Schwelle erlaubt Dezimalwerte

- **WHEN** der Nutzer im prozentualen Modus 7.5 eingibt
- **THEN** wird der Wert gespeichert, ohne Fehlermeldung

### Requirement: Einheit ändert nur die Anzeige-Einheit

Die App SHALL bei einer Änderung der Anzeige-Einheit ausschließlich `state.settings.unit` schreiben. Gespeicherte Sessions und ihre Toleranzen MUST unverändert bleiben (unveränderliche Sessions, Umrechnung nur bei der Erstellung). Die Schläger-Anzeige SHALL in der neuen Einheit umgerechnet erscheinen, ohne die gespeicherten Schläger-Werte zu verändern.

#### Scenario: Einheitwechsel schreibt nur die Einheit

- **WHEN** der Nutzer die Anzeige-Einheit von Yards auf Meter ändert
- **THEN** ist nur `settings.unit` geändert; gespeicherte Sessions, Schläger und Toleranzen bleiben unverändert

### Requirement: Spracheingabe-Status folgt dem Schalter

Die App SHALL den Status neben dem Spracheingabe-Schalter korrekt anzeigen: ist die Spracheingabe ausgeschaltet, MUST der Status „Deaktiviert“ lauten, nie „Bereit“. Der Modell-Download-Fortschritt SHALL nur die Statuszeile (`#voice-status`) in-place aktualisieren und den Rest der Einstellungen weder blockieren noch neu aufbauen.

#### Scenario: Ausschalten zeigt Deaktiviert

- **WHEN** Spracheingabe ausgeschaltet wird
- **THEN** zeigt der Status neben dem Schalter Deaktiviert, nie Bereit

#### Scenario: Download baut die Seite nicht neu auf

- **WHEN** das Sprachmodell im Hintergrund lädt und Fortschritt meldet
- **THEN** bleibt der Rest der Einstellungen-Seite unverändert (gleiche Knoten), nur die Statuszeile aktualisiert sich

### Requirement: Sync speichert nur explizit

Die App SHALL die Sync-Einstellungen (Toggle, URL, Secret, Speichermodus, Frist) nur über den expliziten „Speichern“-Button persistieren; ein Umlegen des Schalters allein MUST nichts speichern. Der „Speichern“-Button SHALL in einer Sticky-Leiste am unteren Viewport-Rand liegen, mindestens 44 px hoch sein und ohne Scrollen sichtbar sein. Weicht der Formularzustand von den gespeicherten Werten ab, SHALL eine `role="status"`-Zeile mit `aria-live="polite"` „Ungespeicherte Änderungen“ anzeigen; nach erfolgreichem Speichern SHALL dieselbe Zeile „Gespeichert“ anzeigen und den Fokus erhalten. Ein fehlgeschlagener Verbindungstest SHALL die getippte URL und den Fokus behalten und nichts persistieren; ein erfolgreicher Verbindungstest SHALL ebenfalls nichts persistieren. Die Statuszeilen `#sync-test-result` und `#sync-status` SHALL immer gerendert und in-place aktualisiert werden, ohne Full-Render-Fallback; `#sync-test-result` SHALL `role="status"` mit `aria-live="polite"` tragen, damit ein Fehlschlag angesagt wird.

#### Scenario: Fehlgeschlagener Test behält URL und Fokus

- **WHEN** der Nutzer eine URL tippt und der Verbindungstest fehlschlägt
- **THEN** bleiben die getippte URL und der Fokus erhalten, und es wird nichts gespeichert

#### Scenario: Erfolgreicher Test speichert nicht

- **WHEN** der Verbindungstest erfolgreich ist
- **THEN** wird nichts persistiert; erst „Speichern“ schreibt die Sync-Einstellungen

#### Scenario: Umlegen ohne Speichern markiert den Entwurf

- **WHEN** der Nutzer „Sync aktivieren“ umlegt
- **THEN** zeigt die Live-Zeile „Ungespeicherte Änderungen“, der Speichern-Button ist ohne Scrollen sichtbar, und IndexedDB enthält weiterhin den alten Wert

#### Scenario: Speichern bestätigt in einer Live-Region

- **WHEN** der Nutzer den Sync-Entwurf speichert
- **THEN** zeigt die Live-Zeile „Gespeichert“, der Fokus liegt auf dieser Zeile, und IndexedDB enthält den neuen Wert

### Requirement: Daten-Export in den Einstellungen

Die App SHALL die CSV-Exporte auf der Daten-Unterseite beheimaten: „Alle exportieren“ (`#export-all-csv`) immer, „Vom Server exportieren“ (`#export-server-csv`) nur bei konfiguriertem Sync. Die zugehörigen aria-live-Hinweise (`#export-all-notice`, `#export-server-notice`) SHALL erhalten bleiben. Die Export-Semantik bleibt durch `session-export` und `server-export` bestimmt.

#### Scenario: Alle-Export liegt auf der Daten-Seite

- **WHEN** der Nutzer die Daten-Unterseite öffnet
- **THEN** ist „Alle exportieren“ sichtbar; „Vom Server exportieren“ nur bei konfiguriertem Sync

### Requirement: Löschen mit Bestätigung und Rückgängig

Die App SHALL das Löschen eines Schlägers als ruhige Zeilenaktion ausführen: eine In-App-Bestätigung (kein `window.confirm`), die den Schläger beim Namen nennt und Löschen/Abbrechen anbietet. Löschbestätigung und Bearbeitungsformular SHALL sich gegenseitig ausschließen: das Öffnen der Bestätigung schließt eine offene Bearbeitung (und hebt deren Zeilenhervorhebung auf), das Öffnen von Bearbeiten/Anlegen schließt die Bestätigung. Die Bestätigung SHALL mit Escape schließen (gleichbedeutend mit Abbrechen) und den Fokus auf den Löschen-Button der betroffenen Zeile zurückgeben. Nach dem Löschen SHALL eine Rückgängig-Snackbar (etwa 5 s, nur im Speicher) den Schläger wiederherstellen können. Ein Leerzustand SHALL mit Erklärung und CTA erscheinen, wenn keine Schläger vorhanden sind.

#### Scenario: Bestätigung nennt den Schläger

- **WHEN** der Nutzer Löschen für einen Schläger antippt
- **THEN** erscheint eine In-App-Bestätigung, die den Schlägernamen nennt, mit Löschen und Abbrechen

#### Scenario: Escape schließt die Bestätigung

- **WHEN** die Löschbestätigung offen ist und der Nutzer Escape drückt
- **THEN** ist die Bestätigung geschlossen, nichts wurde gelöscht, und der Fokus liegt auf dem Löschen-Button der Zeile

#### Scenario: Bestätigung und Bearbeitung koexistieren nicht

- **WHEN** eine Bearbeitung offen ist und der Nutzer für einen anderen Schläger Löschen antippt
- **THEN** schließt das Bearbeitungsformular, und nur die Bestätigung für den angetippten Schläger ist sichtbar

#### Scenario: Rückgängig stellt den Schläger wieder her

- **WHEN** der Nutzer nach dem Löschen innerhalb des Undo-Fensters Rückgängig tippt
- **THEN** ist der Schläger wieder in der Liste

### Requirement: Trefferflächen, Kürzung und zugängliche Namen

Die App SHALL Trefferflächen von mindestens 44×44 px mit mindestens 12 px Abstand bereitstellen. Die Toggle-Zeilen für Spracheingabe und Sync SHALL mindestens 44 px hoch sein und als ganze Zeile schaltbar sein; der Schalter MUST `role="switch"` und ein zu seinem Zustand passendes `aria-checked` tragen (die visuelle Checkbox-Optik bleibt). Die Aktionen des Schläger-Formulars SHALL je mindestens 44 px hoch sein und ohne umbrechende Beschriftung auskommen (gestapelt, primäre Aktion unten und volle Breite). Lange Schlägernamen SHALL mit Ellipse gekürzt werden, sodass bei 390 px Breite kein horizontaler Scroll entsteht (`document.scrollWidth === document.clientWidth`). Der zugängliche Name jedes Zeilen-Buttons SHALL den Schlägernamen enthalten. Distanzangaben SHALL tabellarische Ziffern (`tabular-nums`) nutzen.

#### Scenario: Kein horizontaler Scroll bei langem Namen

- **WHEN** ein Schläger einen sehr langen Namen hat und die Seite bei 390 px Breite betrachtet wird
- **THEN** ist der Name gekürzt und `document.scrollWidth` gleich `document.clientWidth`

#### Scenario: Zeilen-Button nennt den Schläger

- **WHEN** ein Screenreader die Schlägerzeilen liest
- **THEN** enthält der zugängliche Name jedes Zeilen-Buttons den Schlägernamen

#### Scenario: Schalter sind 44 px hoch und melden sich als switch

- **WHEN** die Screens Spracheingabe und Sync bei 390 px gerendert werden
- **THEN** ist jede Toggle-Zeile mindestens 44 px hoch, und der Schalter ist mit `role="switch"` und einem zum Zustand passenden `aria-checked` erreichbar

#### Scenario: Bearbeiten-Aktionen bleiben einzeilig

- **WHEN** die Bearbeitung eines Schlägers bei 390 px geöffnet ist
- **THEN** sind „Abbrechen“ und „Änderungen speichern“ je mindestens 44 px hoch, ohne umbrechende Beschriftung

### Requirement: Kein stiller Entwurfsverlust

Die App SHALL Benutzereingaben (Entwürfe) über Render und Seitenwechsel hinweg erhalten. Ein Schläger-Speichern SHALL keinen Schwellen-Entwurf verwerfen; ein Einheitwechsel SHALL keinen neuen Schläger-Entwurf löschen; Zurück SHALL keine Änderung fallen lassen. Entwürfe SHALL nur nach erfolgreichem Speichern geleert werden, nie bei Render oder Seitenwechsel. `app/src/ui/configDraft.js` bleibt unverändert; die Sync-Draft-Behandlung bleibt zentral.

#### Scenario: Schläger-Speichern verwirft keinen Schwellen-Entwurf

- **WHEN** der Nutzer eine Schwelle tippt und danach einen Schläger speichert
- **THEN** bleibt der Schwellen-Entwurf erhalten

#### Scenario: Einheitwechsel löscht keinen Schläger-Entwurf

- **WHEN** der Nutzer einen neuen Schläger tippt und die Einheit ändert
- **THEN** bleibt der Schläger-Entwurf erhalten

#### Scenario: Zurück lässt keine Änderung fallen

- **WHEN** der Nutzer eine Änderung tippt und zurück navigiert
- **THEN** ist die Änderung beim erneuten Öffnen der Seite noch vorhanden oder gespeichert

### Requirement: Sichtbarer Build-Stempel

Die App SHALL im Footer des Einstellungs-Index (`#settings-footer`) den Build-Stempel der tatsächlich laufenden Shell als ruhige Zeile (`#build-stamp`) anzeigen: „Build: <kurzer Git-HEAD> <UTC-Build-Zeit>“. Der Stempel SHALL zur Build-Zeit erzeugt werden (`vite.config.js`, Define `__WEDGE_BUILD__`) und ohne Zutun sichtbar sein; ohne Define (Entwicklung, Vitest) zeigt er `dev`. Der Stempel SHALL mindestens 12 px groß und weiterhin leise (gedämpfte Farbe) sein. Zusätzlich SHALL derselbe Stempel einmal beim Start in die Konsole geschrieben werden, damit ein Gerät mit veralteter precache-Shell in einem Blick erkennbar ist.

#### Scenario: Footer zeigt den laufenden Build

- **WHEN** der Nutzer die Einstellungen öffnet
- **THEN** ist im Footer des Index eine sichtbare Build-Zeile mit kurzem Git-HEAD und UTC-Build-Zeit vorhanden

#### Scenario: Stempel folgt dem ausgelieferten Build

- **WHEN** ein neuer Build ausgeliefert und die App neu geladen wird
- **THEN** nennt der Footer den HEAD des neuen Builds statt des alten

### Requirement: Entwürfe überleben einen Reload, Secret nie persistiert

Die App SHALL Settings-Entwürfe zusätzlich zum In-Memory-Schutz (`configDraft.js`) in `sessionStorage` spiegeln (`settingsDraftStorage.js`, Präfix `wedge.draft.`, ein id-keyed Eintrag pro Scope), damit ein Reload oder iOS-Tab-Restore sie wiederherstellt. Die Spiegelung SHALL die Felder von Einheit und Schwelle, Spracheingabe, Sync und Daten umfassen und über Seitenwechsel hinweg mergen. Das Sync-Secret (`#settings-sync-secret`) MUST nie persistiert werden – weder Wert noch Feld-ID noch Fokus. Der Spiegel SHALL nach einem erfolgreichen expliziten Speichern (Sync) bzw. Autosave (Einheit/Schwelle/Sprache) für die gespeicherten Felder geleert werden, beim Verlassen des Einstellungsbereichs vollständig; `pagehide` SHALL ausstehende Änderungen sichern, aber nie leeren.

#### Scenario: Entwurf überlebt einen Reload

- **WHEN** der Nutzer eine Server-URL und eine Schwelle eingibt und die Seite neu lädt
- **THEN** zeigen Sync und Einheit und Schwelle die getippten Werte statt der gespeicherten

#### Scenario: Secret wird nie gespeichert

- **WHEN** der Nutzer ein Sync-Secret tippt
- **THEN** enthält der sessionStorage-Eintrag weder den Wert noch die Feld-ID noch den Fokus des Secrets, und nach einem Reload zeigt das Feld den gespeicherten Wert

#### Scenario: Speichern leert den Entwurf

- **WHEN** der Nutzer die Sync-Einstellungen erfolgreich speichert
- **THEN** ist der gespeicherte Entwurf dieser Felder entfernt und ein Reload zeigt die gespeicherten Werte

#### Scenario: Verlassen leert den Entwurf

- **WHEN** der Nutzer mit einer ungespeicherten Änderung den Einstellungsbereich verlässt
- **THEN** ist der Entwurf verworfen und ein erneutes Öffnen zeigt die gespeicherten Werte

#### Scenario: Autosave hinterlässt keinen veralteten Entwurf

- **WHEN** eine Schwelle per Autosave gespeichert wurde
- **THEN** überlebt kein älterer Schwellen-Entwurf einen Reload

### Requirement: Fokus nach Navigation und Speichern

Die App SHALL nach einer Navigation innerhalb der Einstellungen den Fokus auf die Überschrift (`h1`, `tabindex="-1"`) des neuen Screens setzen. Nach dem Speichern eines Schlägers SHALL der Fokus auf der gespeicherten Zeile liegen; nach dem Speichern der Sync-Einstellungen auf der „Gespeichert“-Zeile; nach dem Löschen auf der Rückgängig-Aktion und nach dem Rückgängigmachen auf der wiederhergestellten Zeile. Hintergrund-Renders (Auto-Sync, Modell-Download) MUST den Fokus nicht verschieben.

#### Scenario: Unterseite fokussiert ihre Überschrift

- **WHEN** der Nutzer vom Index die Gruppe Einheit und Schwelle öffnet
- **THEN** ist `document.activeElement` die Überschrift „Einheit und Schwelle“

#### Scenario: Zurück fokussiert die Index-Überschrift

- **WHEN** der Nutzer von einer Unterseite zum Index zurückkehrt
- **THEN** ist `document.activeElement` die Überschrift „Einstellungen“

#### Scenario: Schläger-Speichern fokussiert die Zeile

- **WHEN** der Nutzer einen Schläger anlegt oder bearbeitet und speichert
- **THEN** liegt der Fokus auf dem Zeilen-Button des gespeicherten Schlägers

### Requirement: Schwellen-Einheit in Label und Hinweis

Die App SHALL die absolute Toleranz weiterhin in `thresholdUnit` speichern (Semantik unverändert, `session-tolerance`). Das sichtbare Label SHALL **„Toleranz“** heißen und die Einheit ausgeschrieben nennen (z. B. „Toleranz (Meter)“, im Prozent-Modus „(%)“). Der Hinweis SHALL in einem Satz erklären, wann ein Schlag als Treffer zählt, dann die gespeicherte Einheit nennen und das auf höchstens eine Nachkommastelle gerundete Äquivalent in der aktiven Anzeige-Einheit angeben, wenn diese abweicht. Die Index-Zusammenfassung SHALL Anzeige-Einheit und Toleranz getrennt ausweisen (z. B. „Yards · Toleranz 5 m“).

#### Scenario: Label und Hinweis erklären die gespeicherte Einheit

- **WHEN** die Anzeige-Einheit Yards ist und Einheit und Schwelle geöffnet wird
- **THEN** lautet das Label „Toleranz (Meter)“, und der Hinweis erklärt den Trefferbegriff, nennt Meter als gespeicherte Einheit sowie das Äquivalent in Yards (5,5 yd)

#### Scenario: Prozent-Modus bleibt bei Prozent

- **WHEN** der Nutzer den Modus prozentual wählt
- **THEN** lautet das Label „Toleranz (%)“, und der Hinweis nennt den Anteil der Ziel-Distanz ohne Distanz-Einheit

#### Scenario: Index trennt Anzeige-Einheit und Toleranz

- **WHEN** der Nutzer den Index mit Anzeige-Einheit Yards und absoluter Toleranz 5 m öffnet
- **THEN** lautet die Zusammenfassung „Yards · Toleranz 5 m“

#### Scenario: Trefferbegriff wird erklärt

- **WHEN** der Nutzer die Unterseite „Einheit und Schwelle“ öffnet
- **THEN** steht im Hinweis ein Satz, der sagt, dass ein Schlag als Treffer zählt, wenn seine Abweichung höchstens der Toleranz entspricht

### Requirement: Build-Stempel folgt dem gebauten Commit auch ohne Git-Metadaten

Der Build-Stempel (`__WEDGE_BUILD__`, angezeigt als `#build-stamp`) SHALL aus folgender Rangfolge entstehen: (1) `WEDGE_BUILD_STAMP` aus der Build-Umgebung, getrimmt und unverändert als Stempel übernommen; (2) sonst `<kurzer Git-HEAD> <UTC-Build-Zeit>` aus dem Checkout; (3) sonst `unknown`. Ein leerer oder nur aus Leerzeichen bestehender `WEDGE_BUILD_STAMP` MUST wie „nicht gesetzt“ behandelt werden. Damit nennt der Footer auch in einem Container-Build, dessen Kontext kein `.git` enthält, den Commit, aus dem das Image gebaut wurde.

Ein Web-Image-Build ohne Stempel MUST abbrechen, bevor `npm run build` läuft, sofern `WEDGE_ALLOW_UNSTAMPED=1` den ungestempelten Build nicht ausdrücklich erlaubt. Die Abbruchmeldung MUST `scripts/docker-build.sh`, `WEDGE_ALLOW_UNSTAMPED` und die Folge nennen: Der Footer zeigt „Build: unknown“, das Image ist keinem Commit zuzuordnen, und veraltete precaches sind nicht mehr vom aktuellen Build zu unterscheiden. `scripts/docker-build.sh` MUST `WEDGE_ALLOW_UNSTAMPED=0` explizit exportieren, ohne git-Checkout warnen und ebenfalls abbrechen, sofern `WEDGE_ALLOW_UNSTAMPED=1` den Build nicht bewusst erlaubt. Das Stempelformat und die Anzeige im Footer („Build: <Stempel>“, ≥12 px, gedämpft, zusätzlich einmal in der Konsole) bleiben unverändert.

#### Scenario: Build-Env gewinnt gegen den Git-Fallback

- **WHEN** der Build mit `WEDGE_BUILD_STAMP="deadbeef 2026-11-28T00:00:00Z"` ausgeführt wird
- **THEN** enthält das gebaute Bundle genau diesen Stempel, und der Footer zeigt „Build: deadbeef 2026-11-28T00:00:00Z“ – auch wenn im Build-Kontext ein anderer HEAD oder gar kein `.git` vorhanden ist

#### Scenario: Ohne Env-Wert bleibt der lokale Git-Fallback

- **WHEN** `npm run build` ohne `WEDGE_BUILD_STAMP` ausgeführt wird
- **THEN** besteht der Stempel aus dem kurzen HEAD des Checkouts und der UTC-Build-Zeit

#### Scenario: Container-Build ohne Stempel wird abgelehnt

- **WHEN** ein Docker-Build ohne `WEDGE_BUILD_STAMP` und ohne `WEDGE_ALLOW_UNSTAMPED=1` läuft (Kontext ohne `.git`)
- **THEN** bricht der Build mit Exit 1 ab, bevor `npm run build` das Bundle erzeugt, und die Meldung nennt `sh scripts/docker-build.sh`, `WEDGE_ALLOW_UNSTAMPED=1` sowie „Build: unknown“ und die nicht mehr unterscheidbaren veralteten precaches

#### Scenario: Container ohne Stempel und ohne Git bleibt „unknown“

- **WHEN** ein Docker-Build ohne `WEDGE_BUILD_STAMP`, aber mit `WEDGE_ALLOW_UNSTAMPED=1` läuft (Kontext ohne `.git`)
- **THEN** bricht der Build nicht ab, warnt vor dem bewusst ungestempelten Image, und der Footer zeigt „Build: unknown <UTC-Build-Zeit>“

#### Scenario: Wrapper ohne git bricht ohne Opt-in ab

- **WHEN** `sh scripts/docker-build.sh` in einem Checkout ohne git-Metadaten läuft und `WEDGE_ALLOW_UNSTAMPED` nicht 1 ist
- **THEN** warnt das Skript, dass nicht gestempelt werden kann, und bricht ab, ohne `docker compose build` aufzurufen
