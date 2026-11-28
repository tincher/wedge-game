## Context

Das Setup ist heute ein Formular (`app/src/ui/setupView.js`): Titel + zwei Kopfaktionen, Schläger-Select, Min/Max, zwei Fieldsets (Carry/Total, Toleranz), ein großer Button. Der State kommt aus `app.js` (`state.clubs`, `state.settings`), der Start läuft über `handleStartSession` (TTS → `createSession` → Route `#/session/<id>`). `sessions` und `shots` liegen bereits lokal in IndexedDB; `getAllSessions()` liefert alles, was für eine „letzte Session“ nötig ist. `units.js` stellt `convert`/`displayValue` bereit; `displayValue` rundet ganzzahlig und ist damit für die Toleranz-Anzeige zu grob.

Der Change berührt nur die Setup-Ansicht und ihre Copy. `session-tolerance` (Semantik), Sync, Export und die Session-Ansicht bleiben unangetastet.

## Goals / Non-Goals

**Goals:**
- Die Range ist der Blickfang der Seite (Display-Zahl mit Einheit), die startende Session ist in einem Blick prüfbar.
- Ein Tipp startet die zuletzt gespielte Session; jede Abweichung ist ein benannter, umkehrbarer Schritt.
- Die Toleranz ist sichtbar, aber nicht im Weg; ihr angezeigter Wert ist der gespeicherte Wert.
- Fehler und Startzustand sind sichtbar, fokussierbar und für Screenreader benannt.

**Non-Goals:**
- Kein neues Datenfeld, keine Migration, keine Änderung an `session-tolerance`, `shot-sync`, Export oder Statistik-Berechnung.
- Keine Änderung der Session-Ansicht, der Einstellungs-Unterseiten (außer Copy der Toleranz) oder des Verlaufs.
- Kein Icon-System, keine Illustration, keine neue Schrift.

## Decisions

### 1. Karte statt Formular; Navigation in den Fuß

Die Karte ist eine `<section class="pre-shot">` mit vier Zonen: Herkunft („Wie letzte Session“), Schläger + Range als Display-Block, Faktenzeile (Modus · Toleranz · Einheit), primäre Aktion; darunter ein Fuß mit „Sessions“ und „Einstellungen“.

- **Warum:** DESIGN.md verlangt eine primäre Aktion am unteren Ende („The Thumb Reaches It“) und Zahlen als einzige Display-Elemente („The Number Speaks“). Beides fehlt heute auf der Wurzel. Der Kopf verliert seine zwei Aktionen, damit der Titel bei 320 px nicht mehr zu „Neue …“ schrumpft.
- **Alternative verworfen:** Kopfaktionen behalten und nur den Titel kürzen – löst weder Daumen-Erreichbarkeit noch die 34-px-Trefferflächen.
- **IDs bleiben:** `#open-sessions`, `#open-config`, `#start-session` (Label bleibt „Session starten“, solange kein Start läuft), damit bestehende Specs und Muskelgedächtnis nicht brechen.

### 2. Startwerte aus der letzten abgeschlossenen Session

`app.js` lädt beim Setup-Render zusätzlich die letzte Session mit `endedAt` (sortiert nach `startedAt`, neueste zuerst) und übergibt sie als `lastSession`. Vorbelegung in dieser Reihenfolge:

1. `lastSession`, wenn ihr Schläger noch existiert → Schläger, `rangeMin/rangeMax`, `mode`, `toleranceMode`, `tolerance` (in Session-Einheit) und das sichtbare Merkmal „Wie letzte Session“.
2. sonst der in der letzten Session benutzte Schläger mit seiner gespeicherten Range und `carry`.
3. sonst der erste konfigurierte Schläger, `carry`, Toleranz aus den Einstellungen.

Der Zustand der Karte lebt in `app.js` (`state.setup`: `clubId`, `rangeMin`, `rangeMax`, `mode`, `toleranceMode`, `tolerance`, `rangeAdjusted`, `toleranceOpened`), nicht im DOM – ein Re-Render (z. B. Online-Status) darf die Auswahl nicht verlieren.

- **Warum:** Der Routinier trainiert denselben Schläger; die Auswahl „irgendein Schlüssel sortiert zuerst“ ist die einzige Stelle, an der die App heute Willkür zeigt.
- **Alternative verworfen:** „Letzte Session wiederholen“ als zusätzlicher Button – zwei Startaktionen nebeneinander verletzen die Eine-Stimme-Regel und sind langsamer als eine vorbelegte Karte.

### 3. Disclosure für Range und Toleranz

Range-Felder und Toleranz-Felder liegen in aufklappbaren Regionen, gesteuert durch Buttons mit `aria-expanded`/`aria-controls` (`#range-disclosure`, `#tolerance-disclosure`), nicht durch `<details>` (Styling- und Fokus-Kontrolle, konsistentes Verhalten in Safari). Die Faktenzeile zeigt immer die aktiven Werte. „angepasst · zurücksetzen“ erscheint, sobald Range oder Toleranz von der Vorbelegung abweichen; „zurücksetzen“ stellt die Schläger-Range bzw. die Einstellungs-Toleranz wieder her.

- **Warum:** Die Toleranz ist der einzige Expertenwert auf der Seite; sie entscheidet über die Trefferquote und gehört nicht in den ersten Blick, aber auch nicht weg.
- **Alternative verworfen:** Toleranz komplett in die Einstellungen verschieben – nimmt eine bestehende Produktfähigkeit (session-eigene Toleranz) aus dem Startpfad und erfordert einen Einstellungsbesuch mitten im Ablauf.

### 4. Toleranz-Anzeige: exakt statt geglättet

Neue reine Funktion `formatToleranceValue(value, unit)` (in `logic/units.js` oder `setupView.js`): `Intl.NumberFormat('de-DE', { maximumFractionDigits: 1 })` auf den exakt umgerechneten Wert, Einheit angehängt. Der gespeicherte Session-Wert bleibt die exakte Umrechnung (`convert`, unverändert). Nur die Anzeige bekommt höchstens eine Nachkommastelle. Ein Moduswechsel (absolut ↔ prozentual) ruft `convert` mit dem Zielkontext auf bzw. leert den Wert, wenn keine sinnvolle Umrechnung möglich ist; die Ziffer bleibt nie unverändert stehen.

- **Warum:** Heute zeigt die Karte „5 yd“, die Session speichert 5,468 yd – ein stiller 9-%-Versatz gegen das Prinzip „ehrliche Daten“. `displayValue` (ganzzahlig) ist für Distanzen am Ziel gedacht, nicht für Toleranzen.
- **Alternative verworfen:** Anzeige auf ganze Zahlen runden und den gespeicherten Wert mitrunden – verändert die Toleranz still und bricht `session-tolerance`.

### 5. Segmentauswahl statt loser Radiopunkte

Carry/Total wird eine zweizeilige Segmentgruppe: native `<input type="radio">` bleiben die Semantik (Radiogruppe, Tastatur, Screenreader), werden aber visuell durch eine 44-px-Zeile je Option ersetzt (`label` als Trefferfläche, Input visuell verborgen, Fokusring über `:focus-visible` auf der Zeile). Der ausgewählte Zustand ist eine Tonstufe (`Rope Line`-Fläche, weißer Text), **kein Grün**.

- **Warum:** Die 19,6-px-Zeilen und der weiße Punkt des nicht gewählten Radios lesen sich falsch („weiß = gewählt“), und ein grüner Radiopunkt neben dem grünen Startbutton verletzt die Eine-Stimme-Regel.
- **Alternative verworfen:** `<select>` für Carry/Total – versteckt die einzige Modusentscheidung hinter einem Picker und macht sie nicht auf einen Blick lesbar.

### 6. Inline-Validierung und Startzustand

Validierung passiert beim Tippen auf die primäre Aktion und bei `input` nach dem ersten Fehler. Fehler sind `<p class="error" role="alert">` mit `id`, das Feld bekommt `aria-invalid="true"` und `aria-describedby` auf Fehler + Einheitenhinweis; der Fokus geht ins erste ungültige Feld. Die primäre Aktion ist gesperrt, solange der Kartenzustand ungültig ist, und trägt `aria-describedby` auf die Fehler-/Hinweiszeile. Gesperrt heißt `aria-disabled="true"` (nicht `disabled`): der Tipp bleibt möglich und blendet den Grund ein, statt ins Leere zu laufen; Screenreader hören den Zustand. Beim Start setzt `app.js` `state.starting = true`, die Aktion ist dann echt `disabled`, trägt `aria-busy="true"` und das Label „Startet …“; `handleStartSession` kehrt sofort zurück, wenn `state.starting`. Nach Erfolg oder Fehler wird der Zustand zurückgesetzt.

- **Warum:** `window.alert` ist im installierten PWA mit Origin-Präfix, nicht stylebar, blockiert Timer und liefert Screenreadern keinen Feldbezug.
- **Alternative verworfen:** Validierung erst im `handleStartSession` belassen und nur den Alert durch ein Banner ersetzen – der Fehler bliebe ohne Feldbezug.

### 7. Erster Start ohne Schläger

Ohne Schläger rendert die Karte keinen deaktivierten Startbutton, sondern dieselbe primäre Aktionsfläche mit „Ersten Schläger anlegen“ (`#start-session`, gleiche ID wie im Normalfall – nur Label und Ziel unterscheiden sich), die `router.navigate({ view: 'config', configScreen: 'clubs' })` ausführt; darunter ein Satz („Ohne Schläger kann keine Session starten.“) und die Fußaktionen. Select, Range-Felder, Segmente und Toleranzzeile entfallen in diesem Zustand.

- **Warum:** Der heutige 50-%-grüne Block ist der visuelle Schwerpunkt einer Seite, auf der nichts möglich ist, und der Ausweg ist ein 34-px-Button in der Ecke. Diese Änderung macht aus dem Leerzustand eine Handlung.
- **Alternative verworfen:** Onboarding-Modal – unterbricht den Offline-Flow und ist für ein persönliches Werkzeug zu schwer.

### 8. Reflow und System-Korrekturen

- Display-Zahl: `font-size: clamp(1.75rem, 9.5vw, 3rem)`, `white-space: nowrap`, `tabular-nums`, Einheit eine Stufe kleiner in `Flag Shadow`.
- Kopf: nur Titel, `min-height: 57px`; bei 200 % Text darf die Kopfzeile auf Inhaltshöhe wachsen (kein Clipping), der Titel bleibt vollständig.
- Fieldsets: `display: flex` entfernt; Inhalte in `.field-row`-Divs, Legenden mit `padding-inline: 8px`, damit der Rahmen die Legende nicht durchschneidet. Der tote Selektor `.mode-set legend` wird durch `.mode-select legend` ersetzt (bzw. entfällt mit dem Umbau).
- Fußaktionen: 44 px hoch, 12 px Abstand zur primären Aktion, `padding-bottom: calc(16px + env(safe-area-inset-bottom))`.
- `viewport-fit=cover` im Viewport-Meta ergänzen.

## Risks / Trade-offs

- **Die vorbelegte „letzte Session“ startet versehentlich die falsche Konfiguration** → Herkunft, Schläger, Range und Toleranz stehen als Text auf der Karte; ein Tipp startet nur, was sichtbar ist. Der Merker „Wie letzte Session“ ist die einzige Vorbelegung, die still wechseln könnte, deshalb ist sie benannt.
- **Zwei Startaktionen (Karte ohne/mit Schläger) könnten Specs verwirren** → dieselbe ID `#start-session` wird für beide Zustände verwendet, nur Label und Ziel unterscheiden sich; das ist in der Spec als Erster-Start-Pfad festgehalten.
- **Toleranz hinter Disclosure könnte unentdeckt bleiben** → die Faktenzeile nennt immer „Toleranz ±…“, der Button heißt „ändern“.
- **Anzeige mit einer Nachkommastelle (5,5 yd) wirkt ungewohnt** → der Einstellungs-Hinweis nennt die gespeicherte Einheit und das Äquivalent; die Session speichert exakt diesen Wert.
- **Bestehende E2E-Specs brechen an Kopfaktionen/Disclosure** → IDs bleiben; die Spec-Anpassungen sind Teil der Tasks, nicht ein Nachgedanke.
- **Clamp-Schriftgröße kann bei 200 % Text kleiner wirken als die Umgebung** → die Karte bleibt lesbar und ohne Überlauf; die Zahl ist der Blickfang, nicht die größte Schrift der App.

## Migration Plan

Keine Datenmigration. Ausrollbar als normales App-Update; Rollback ist ein Revert der View-/CSS-Änderungen, gespeicherte Sessions bleiben unverändert. `dist`/PWA-Precache wird durch den Build neu gestempelt (`scripts/docker-build.sh`), keine Serveränderung.

## Open Questions

Keine offenen Fragen: Die Richtung (Pre-Shot-Karte, Ein-Tipp-Start, Toleranz hinter Disclosure) ist entschieden; verbleibende Detailfragen (exakte Copy) ändern weder Specs noch Aufwand.
