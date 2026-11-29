# Design

## Context

`app/src/ui/statsView.js` rendert die Zusammenfassung aus `session`, `shots` und `settings.unit`. Die zweite Karte zeigt `Innerhalb Schwelle` mit `stats.total.withinThresholdPercent`; der Verlauf-Hub (`app/src/ui/sessionsView.js`) nennt dieselbe Kennzahl bereits `Trefferquote` und ergänzt Basis und `formatTolerance(...)` (`app/src/logic/historyStats.js`). Die Session trägt ihre eigene, unveränderliche Schwelle (`toleranceMode`, `tolerance`, `toleranceUnit`); `formatDistance` rechnet sie für die Anzeige in `settings.unit` um. Für „nur beim ersten Mal“ gibt es noch keinen Speicher.

## Goals / Non-Goals

**Goals:**
- Die Karte heißt `Trefferquote` und nennt die Schwelle in der aktiven Anzeige-Einheit, ohne eine neue Zahl zu erfinden.
- Ein einzelner deutscher Satz erklärt die Zahl beim ersten Anzeigen und bleibt danach für Screenreader verfügbar.
- Der Merker ist rein lokal, synchronisiert nicht und braucht keine Schema- oder Datenbank-Änderung.
- Altdaten ohne Schwelle bleiben ehrlich (`–`, `ohne Schwelle`) statt eine 0-%-Quote zu behaupten.

**Non-Goals:**
- Keine Änderung am Verlauf-Hub, an `computeStats`, `isWithinTolerance`, `session-tolerance`, Sync oder Export.
- Keine allgemeine Onboarding- oder Hilfe-Fläche; nur diese eine Karte.
- Keine Änderung der übrigen Abschnitt-7-Entscheidungen (Trend, „Beenden“-Bestätigung, Session-Identität, Setup/Einstellungen).

## Decisions

1. **Merken über `localStorage`, nicht über IndexedDB oder den Server.** Neuer Schlüssel `wedge.hitrateExplanationShown` mit dem Wert `1`. `app/src/ui/firstRunHints.js` kapselt Lesen und Schreiben mit `try/catch`, weil `localStorage` in privaten Kontexten oder bei vollem Speicher werfen kann. Grund: Der Hinweis ist eine reine Lesehilfe, kein Nutzerdatum; er gehört nicht in `shot-store`, `session-stats` oder den Sync-Vertrag. `localStorage` überlebt Reloads und Tabs und wird beim Löschen der App-Daten mit zurückgesetzt. *Alternative:* ein Feld an der Session oder den Settings – verworfen (Schema-/Sync-Änderung für einen einmaligen Hinweis).

2. **Der Merker wird beim ersten Rendern der Karte gesetzt.** `renderStatsView` liest den Merker, zeigt den Satz sichtbar, wenn er noch nicht gesetzt ist, und schreibt ihn danach. Grund: „beim ersten Mal“ ist ohne Zusatzinteraktion eindeutig; ein Timer oder ein Scroll-Trigger wäre unvorhersehbar und nicht testbar. Ein zweiter Render derselben Ansicht (z. B. nach einer Löschung) zeigt den Satz nicht erneut – das ist die gewünschte Einmaligkeit. *Alternative:* erst nach Verlassen der Ansicht setzen – verworfen (ein Reload würde den Satz wiederholen und den Vertrag „nur beim ersten Mal“ brechen).

3. **Der Satz bleibt als `aria-describedby` der Karte im DOM.** Die Karte wird `role="group"` mit `aria-labelledby` auf `Trefferquote`; der Satz hat eine feste ID und steht nach dem ersten Mal in einem `sr-only`-Element. Grund: Visuelles Ausblenden mit `display:none` oder Entfernen würde Screenreadern die Erklärung nehmen, obwohl die Zahl unverändert erklärungsbedürftig ist. `aria-describedby` macht den Satz zur Beschreibung der Kartengruppe, auch wenn er nicht sichtbar ist. *Alternative:* nur `title` – verworfen (Touchgeräte und Screenreader erreichen ihn nicht zuverlässig).

4. **Die Schwelle wird aus der Session gelesen und für die Anzeige umgerechnet.** Absolute Schwellen laufen durch `formatDistance(tolerance, toleranceUnit, unit)` (höchstens eine Nachkommastelle, deutsches Komma) und ergeben `innerhalb 5,5 yd`; stimmen gespeicherte und aktive Einheit überein, `innerhalb 5 yd`. Prozent ergibt `innerhalb 10 % der Ziel-Distanz` ohne Distanz-Einheit. Grund: dieselbe Umrechnungsregel wie Toleranzzeile und Schlagliste; die gespeicherte Schwelle bleibt unangetastet.

5. **Altdaten ohne Schwelle zeigen `–` und `ohne Schwelle`.** `computeStats` liefert ohne gültige Schwelle technisch `0 %`, weil jeder Vergleich gegen `NaN` falsch ist. Diese 0 % würden eine Quote behaupten, die es nicht gibt. Die Karte zeigt deshalb `–` als Wert und `ohne Schwelle` als Bezug – dieselbe Wortwahl, die `historyStats` für Legacy-Zeilen bereits nutzt (`N Schläge · ohne Schwelle`). Die Toleranzzeile darunter bleibt `Toleranz: nicht gespeichert`. Eine Erklärzeile erscheint ohne Schwelle nicht und setzt den Merker nicht.

6. **Nur die Zusammenfassung ändert sich.** Der Hub ist bereits konsistent (Label `Trefferquote`, Basis, Schwellen-Label); eine Angleichung des Schwellen-Wortlauts (`± 5,5 yd` vs. `innerhalb 5,5 yd`) wäre eine Hub-Änderung ohne Nutzen für diese Entscheidung und bleibt außer Scope. Die Zusammenfassung folgt der vom Nutzer gewählten Form „innerhalb …“.

7. **Layout bleibt im bestehenden Kartenraster.** Schwellen- und Erklärzeile sind kleine Textzeilen unter dem Wert (0,75 rem, gedämpft), ohne neue Fläche oder neues Token. Das Raster bleibt dreispaltig bei 320/390 px und einspaltig bei 200 % Text; die Zeilen brechen um, statt die Seite zu verbreitern. Die Erklärzeile ist ein `<p>` innerhalb der Karte; ihre Höhe darf die Nachbarkarten nicht verschieben, weil das Grid die Zeilenhöhe gemeinsam bestimmt.

## Risks / Trade-offs

- **Einmaligkeit hängt am Gerät:** Ein anderer Browser oder ein gelöschter `localStorage` zeigt den Satz erneut. Das ist gewollt (App-Daten löschen setzt Hinweise zurück) und kostet keine Synchronisation.
- **Zweiter Render blendet den Satz aus:** Wer die Ansicht neu rendert (z. B. durch Löschen), sieht den Satz nicht mehr. Der Merker ist bewusst an die erste Anzeige gebunden, nicht an eine Mindestdauer.
- **Kartenhöhe:** Die mittlere Karte wird höher; das Grid gleicht die Zeile aus, bei 200 % Text steht jede Karte ohnehin allein. Kein horizontaler Überlauf, aber mehr vertikaler Platz.
- **Kein Ersatz für den Hub:** Die Karte erklärt die Zahl der aktuellen Session; der session-übergreifende Vergleich bleibt Sache des Hubs.
