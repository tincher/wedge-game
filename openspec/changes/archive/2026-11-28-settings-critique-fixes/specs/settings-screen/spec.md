# Settings Screen Specification

## MODIFIED Requirements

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

Die App SHALL jede Gruppe als eigene Unterseite mit einem Zurück-Button zum Index öffnen. Der Zurück-Button SHALL ein kompakter, einzeiliger 44×44-px-Chevron (`←`) mit dem zugänglichen Namen „Zurück“ sein; er MUST bei 390 px Breite nicht umbrechen. Der Titel (`h1`) SHALL auf allen Einstellungs-Screens horizontal exakt zentriert und einzeilig bleiben; die Kopfzeile SHALL auf allen fünf Screens dieselbe Höhe (57 px, ±1 px) haben. Der Zurück-Button des Index SHALL zum Ausgangspunkt der Einstellungen führen: wurde die Einstellungen aus der Statistik geöffnet, landet der Nutzer wieder in der Statistik; wurde sie aus dem Setup geöffnet, im Setup. Der Zurück-Button einer Unterseite SHALL immer zum Index führen, nie direkt zum Setup.

#### Scenario: Aus der Statistik geöffnet kehrt zur Statistik zurück

- **WHEN** der Nutzer die Einstellungen aus der Statistik öffnet und im Index Zurück tippt
- **THEN** landet er wieder in der Statistik, nicht im Setup

#### Scenario: Unterseite kehrt zum Index zurück

- **WHEN** der Nutzer eine Unterseite (z. B. Einheit und Schwelle) öffnet und Zurück tippt
- **THEN** landet er im Einstellungs-Index

#### Scenario: Header bleibt bei 390 px einzeilig und zentriert

- **WHEN** der Nutzer bei 390×844 die Screens Einstellungen, Einheit und Schwelle, Spracheingabe, Daten, Sync und Schläger öffnet
- **THEN** ist die Kopfzeile jeweils 57 px (±1 px) hoch, der Zurück-Chevron einzeilig und der Titel-Mittelpunkt innerhalb von 1 px um die Viewport-Mitte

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

### Requirement: Sichtbarer Build-Stempel

Die App SHALL im Footer des Einstellungs-Index (`#settings-footer`) den Build-Stempel der tatsächlich laufenden Shell als ruhige Zeile (`#build-stamp`) anzeigen: „Build: <kurzer Git-HEAD> <UTC-Build-Zeit>“. Der Stempel SHALL zur Build-Zeit erzeugt werden (`vite.config.js`, Define `__WEDGE_BUILD__`) und ohne Zutun sichtbar sein; ohne Define (Entwicklung, Vitest) zeigt er `dev`. Der Stempel SHALL mindestens 12 px groß und weiterhin leise (gedämpfte Farbe) sein. Zusätzlich SHALL derselbe Stempel einmal beim Start in die Konsole geschrieben werden, damit ein Gerät mit veralteter precache-Shell in einem Blick erkennbar ist.

#### Scenario: Footer zeigt den laufenden Build

- **WHEN** der Nutzer die Einstellungen öffnet
- **THEN** ist im Footer des Index eine sichtbare Build-Zeile mit kurzem Git-HEAD und UTC-Build-Zeit vorhanden

#### Scenario: Stempel folgt dem ausgelieferten Build

- **WHEN** ein neuer Build ausgeliefert und die App neu geladen wird
- **THEN** nennt der Footer den HEAD des neuen Builds statt des alten

## ADDED Requirements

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

Die App SHALL die absolute Fehlschlag-Schwelle weiterhin in `thresholdUnit` speichern (Semantik unverändert, `session-tolerance`). Das Label SHALL die Einheit ausgeschrieben nennen (z. B. „Fehlschlag-Schwelle (Meter)“, im Prozent-Modus „(%)“). Der Hinweis SHALL die gespeicherte Einheit erklären und das gerundete Äquivalent in der aktiven Anzeige-Einheit nennen, wenn diese abweicht. Die Index-Zusammenfassung SHALL Anzeige-Einheit und Toleranz getrennt ausweisen (z. B. „Yards · Toleranz 5 m“).

#### Scenario: Label und Hinweis erklären die gespeicherte Einheit

- **WHEN** die Anzeige-Einheit Yards ist und Einheit und Schwelle geöffnet wird
- **THEN** lautet das Label „Fehlschlag-Schwelle (Meter)“, und der Hinweis nennt Meter als gespeicherte Einheit sowie das Äquivalent in Yards

#### Scenario: Prozent-Modus bleibt bei Prozent

- **WHEN** der Nutzer den Modus prozentual wählt
- **THEN** lautet das Label „Fehlschlag-Schwelle (%)“, und der Hinweis nennt den Anteil der Ziel-Distanz ohne Distanz-Einheit

#### Scenario: Index trennt Anzeige-Einheit und Toleranz

- **WHEN** der Nutzer den Index mit Anzeige-Einheit Yards und absoluter Schwelle 5 m öffnet
- **THEN** lautet die Zusammenfassung „Yards · Toleranz 5 m“
