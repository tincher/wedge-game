# Design

## Context

Der Sessions-Hub ist heute eine Liste plus drei Kennzahlen. `computeHistoryStats` (`app/src/logic/historyStats.js`) rechnet bereits korrekt: nur abgeschlossene Sessions, jeder Schlag gegen die unveränderliche Schwelle seiner eigenen Session, Trefferquote gewichtet über bewertbare Schläge, kein cross-club Mittelwert. Die Liste bekommt ihre Zeilen aus `loadSessions()` (`app/src/ui/app.js`) mit `shotCount`, sortiert nach `startedAt`; der Klick läuft über `openSessionReview()` und setzt immer `SESSION_ENDED`. Die Kritik vom 2026-11-28 (25/40) zeigt drei Vertragslücken: der Live-Zustand fehlt, die Kennzahlen haben keinen Bezug, und die Zeile trägt kein Ergebnis. Dazu kommen zwei Layoutfehler bei 200 % Text und ein nicht lehrender Leerzustand.

## Goals / Non-Goals

**Goals:**
- Der Hub macht aus einer offenen Session einen sichtbaren, fortsetzbaren Zustand und öffnet nie eine Zusammenfassung für eine laufende Session.
- Die Kennzahlen sagen, was sie zählen (abgeschlossen), worauf sich die Quote bezieht (bewertbare Schläge) und mit welcher Schwelle sie gerechnet wurde.
- Jede abgeschlossene Zeile beantwortet „wie lief diese Session?“ ohne Öffnen; die Liste lässt sich nach Tag oder Schläger lesen.
- Der Hub bleibt bei 390 px und 200 % Text vollständig lesbar und innerhalb des Rinnenabstands.
- Der Leerzustand erklärt Session und nächsten Schritt, inklusive des Falls ohne Schläger.

**Non-Goals:**
- Keine neue Session-Entität, kein `status`-Feld, keine Migration. `endedAt == null` bleibt die Wahrheit für „läuft“.
- Keine Änderung an der Trefferquoten-Mathematik, an `session-stats`, Sync, Export oder Auto-Close.
- Kein Diagramm, keine weiteren Filter, keine persistierte Sortierung.
- Kein allgemeines Header-Redesign; nur die Reservierung der bestehenden Chevron-Spalte bei jeder Textgröße.

## Decisions

1. **Der Live-Zustand wird aus `endedAt` abgeleitet, nicht gespeichert.** `loadSessions()` liefert bereits alle Sessions; die Zeile prüft `endedAt == null` und rendert `Läuft · N Schlag/Schläge`. Ein zusätzliches Statusfeld müsste bei jedem Start/Ende/Auto-Close nachgezogen werden und könnte driften. Der 24-Stunden-Auto-Close läuft weiterhin vor jedem Laden des Hubs, sodass eine veraltete Session gar nicht erst als live erscheint.

2. **Der Hub routet selbst: offen → `#/session/<id>`, abgeschlossen → `#/statistik/<id>`.** `openSessionReview()` bleibt für den Rückblick, wird aber nur noch für `endedAt`-Zeilen aufgerufen. Die offene Zeile und das Banner rufen einen neuen Resume-Pfad auf, der `router.navigate({ view: 'session', sessionId })` verwendet. Grund: `ensureLiveSession()` existiert bereits und stellt Schläge, Numpad und Spracheingabe wieder her; der Fehler war nur die falsche Verzweigung im Hub. *Alternative:* `openSessionReview()` mit einem `resume`-Flag – verworfen, weil der Zustandsname `SESSION_ENDED` dann weiterhin lügt.

3. **Das Banner ist eine zweite Affordanz, keine zweite Wahrheit.** Die Live-Zeile bleibt einzeln fortsetzbar; das Banner `Session läuft seit HH:MM · Fortsetzen` fängt den Fall ab, in dem der Nutzer den Hub öffnet, ohne die Liste zu scannen. Bei mehreren offenen Sessions nennt das Banner die neueste, jede Zeile bleibt einzeln fortsetzbar. Die Doppelung ist bewusst: der unterbrochene Nutzer soll nicht suchen müssen. *Alternative:* nur Banner oder nur Zeile – verworfen, weil das Banner den open-only-Zustand ohne Kennzahlenzeile sonst kontextlos lässt und die Zeile den Resume-Zustand pro Session trägt.

4. **Die Kennzahlen bleiben „abgeschlossen“, und die offene Session wird daneben ausgewiesen.** Eine laufende Session in die KPI aufzunehmen würde die Summen bei jedem Schlag ändern und eine Trefferquote ohne Endstand behaupten. Deshalb: Karten zählen nur `endedAt`-Sessions; bei gemischtem Bestand steht `N abgeschlossen · M offen` über den Karten. Open-only zeigt keine KPI, aber Banner und Live-Zeile. Das ist die einzige Variante, in der Liste und Kennzahlen sichtbar reconciled sind.

5. **Der Nenner ist die Zahl der bewertbaren Schläge, nicht die aller Schläge.** `X von Y Schlägen` nutzt `Y = scorableShotCount`; Legacy-Schläge ohne Schwelle bleiben in `Schläge`, aber nicht im Nenner. Der bestehende Hinweis „Altdaten ohne Schwelle zählen nur bei den Schlägen.“ bleibt. So bleibt die Quote dieselbe gewichtete Rechnung wie heute, nur mit sichtbarer Basis.

6. **Eine Schwelle wird nur genannt, wenn sie für alle bewertbaren Sessions gilt.** Die Trefferquote prüft jeden Schlag gegen die Schwelle seiner Session. Ein einzelnes `± 5,5 yd` über gemischte Schwellen wäre eine Lüge. Deshalb zeigt die Karte `± <Wert> <Einheit>` nur bei identischem Modus, Wert und Einheit; sonst `Schwellen je Session`. *Alternative:* immer die häufigste Schwelle zeigen – verworfen (sie suggeriert eine gemeinsame Bewertung, die es nicht gibt).

7. **Das Zeilenergebnis ist die Session-Trefferquote, keine Ø-Abweichung.** `X von Y in Schwelle` nutzt dieselbe pro-Schlag-Prüfung wie die KPI und macht den Vergleich zwischen zwei Sessions ohne Öffnen möglich. Eine Ø-Abweichung pro Zeile würde Einheiten und Ziele mischen und wäre ohne den Session-Kontext schwer zu lesen. Für Legacy-Zeilen bleibt `N Schläge · ohne Schwelle`, für leere `keine Schläge`. Die Einzahl (`1 Schlag`) wird dabei korrekt gebildet.

8. **Gruppierung und Sortierung sind reine View-Ableitungen.** `Neueste` gruppiert nach lokalem Kalendertag (`Heute`, `Gestern`, `Diese Woche`, `Älter`), `Schläger` nach Schlägername; die Gruppen folgen der jeweils neuesten Session absteigend, innerhalb der Gruppe bleibt es neueste zuerst. Die Wahl lebt nur im Render und wird nicht persistiert. Grund: die Daten sind bereits vollständig geladen, und eine gespeicherte Sortierung wäre ein neuer Zustand ohne Produktnutzen. *Alternative:* serverseitige Sortierung – verworfen, der Hub ist offline-first.

9. **Der gemeinsame Header reserviert die Chevron-Spalte bei jeder Textgröße.** Die 52-px-Reservierung nur unter 390 px war der Fehler; bei 200 % Text bleibt die Breite 390 px, aber der Titel wächst. `renderViewHeader`/`.settings-header h1` reservieren deshalb immer mindestens die 44-px-Control-Breite plus kleinen Abstand. Die 52 px aus dem Kritikvorschlag werden nicht blind übernommen: „Deine Sessions“ misst bei 40 px rund 295 px, bei 390 px bleiben mit 2 × 48 px rund 294 px – die Reservierung muss knapp unter der Control-Breite plus 8 px bleiben oder der Titel muss nachweislich passen. Der Test misst die Textbox, nicht nur den Container.

10. **Die KPI-Zeile stapelt über eine rem-basierte Mindestspur, nicht über einen px-Breakpoint.** `grid-template-columns: repeat(auto-fit, minmax(min(100%, 5.5rem), 1fr))` ergibt bei 16 px drei Karten (3 × 88 px + 24 px = 288 px, passt auch bei 320 px exakt in den 288-px-Innenraum) und bei 32 px eine Spalte (3 × 176 px + 24 px = 552 px > 358 px). Ein px-Breakpoint würde die Textskalierung nicht sehen. Die Beschriftungen bekommen einen festen zweizeiligen Slot, damit ein umbrechendes Label die Werte nicht nach unten zieht; die Werte nutzen `tabular-nums`.

11. **Der Leerzustand verzweigt nach `clubs.length`, nicht nach einem neuen Screen.** Mit Schlägern: Lehrtext plus `Neue Session` als primäre Aktion. Ohne Schläger: `Lege zuerst einen Schläger an. Ohne Schläger kann keine Session starten.` und `Ersten Schläger anlegen` als primäre Aktion, die die bestehende Schläger-Seite öffnet; `Neue Session` wird nicht angeboten. Damit lernt der First-Run die Voraussetzung, bevor er in ein Setup mit unerwarteter Primäraktion läuft.

## Risks / Trade-offs

- **Zwei Resume-Affordanzen:** Banner und Live-Zeile können redundant wirken. Der Nutzen (Unterbrechung ohne Scan) wiegt schwerer; das Banner ist eine Zeile, keine Fläche.
- **Label-Umbenennung:** `Sessions` → `Abgeschlossen` bricht bestehende E2E-Assertions. Die Specs werden migriert, nicht abgeschwächt; die alte Bezeichnung war genau die unehrliche Stelle.
- **`Schwellen je Session` ist weniger konkret als eine Zahl.** Es ist die ehrliche Aussage bei gemischten Schwellen; die Detailwerte stehen in der jeweiligen Zusammenfassung.
- **Gestapelte KPI bei 200 %** schiebt die Liste weiter nach unten. Lesbarkeit und Null-Überlauf haben Vorrang; der Fuß bleibt erreichbar, weil die Seite normal scrollt.
- **Mehrere offene Sessions** sind ein Randfall (die App kann sie durch „Neue Session“ erzeugen). Das Banner nennt die neueste; die Zeilen bleiben die vollständige Wahrheit.
- **Kein Trend-Diagramm:** Die Frage „wird es besser?“ wird über Ergebnis pro Zeile und Gruppierung beantwortet, nicht über eine neue Visualisierung. Ein Chart bleibt ein möglicher Folge-Change.
