# Proposal

## Why

Die Session-Zusammenfassung sagt im Kopf nur „Session-Zusammenfassung“. Wer sie aus dem Verlauf öffnet, sieht danach nicht mehr, welche Session er gerade ansieht: Schläger, Datum und Dauer fehlen. Das ist besonders dann ein Vertrauensproblem, wenn zwei Sessions mit demselben Schläger an aufeinanderfolgenden Tagen verglichen werden. Die Kritik vom 2026-11-28 (`docs/critiques/2026-11-28-stats.md`) hat den Punkt aufgeworfen; `summary-payoff` und `tolerance-explanation` haben ihn ausdrücklich ausgeschlossen. Die Roadmap (`docs/critique-roadmap.md`, Abschnitt 7) führt ihn als offene Produktentscheidung. Der Nutzer hat sie jetzt entschieden und die Form festgelegt.

## What Changes

- **Die Session nennt sich selbst:** Direkt unter dem Seitentitel und über der Trefferquote steht eine Metazeile `Schläger · Datum · Dauer`, z. B. `7er Eisen · Sa, 28. Nov · 12 min`. Der geteilte Kopf bleibt unverändert einzeilig; er wird auch von den Einstellungen benutzt.
- **de-DE ohne neue Abhängigkeit:** Datum über `Intl.DateTimeFormat('de-DE')` (Wochentag, Tag, Monat) in der lokalen Zeitzone; Dauer aus den gespeicherten Zeitstempeln `startedAt`/`endedAt`, auf Minuten gerundet.
- **Altdaten erfinden nichts:** Fehlt der Schlägername, steht `Unbekannter Schläger` (wie im Verlauf). Fehlt oder taugt `endedAt` nicht, entfällt die Dauer – niemals `0 min`. Ungültige Zeitstempel erzeugen weder Datum noch Dauer.
- **Lesbar im engen Layout:** Lange Schlägernamen und 200 % Text brechen um, statt abgeschnitten zu werden; bei 320 px und 200 % Text entsteht kein horizontaler Überlauf. Eine Ellipse würde genau die Unterscheidungsinformation verstecken und wird bewusst nicht verwendet.
- **Zugänglicher Kontext statt Dekoration:** Die Überschrift wird über `aria-describedby` mit der Metazeile verbunden; die Metazeile trägt als Gruppe eine voll ausgeschriebene Beschreibung (`7er Eisen, Samstag, 28. November, 12 Minuten`), ohne den sichtbaren Text doppelt anzusagen.
- **Keine Schema-, Sync- oder Server-Änderung:** Schläger, Datum und Dauer werden aus der bereits geladenen Session abgeleitet.

## Capabilities

### New Capabilities

- keine

### Modified Capabilities

- `session-stats`: Die Zusammenfassung erhält eine Metazeile mit Schläger, deutschem Datum und gerundeter Dauer; Altdaten ohne Schläger/Endzeit bleiben ehrlich; die Zeile bricht im engen Layout um und beschreibt die Ansicht für Screenreader.
- `e2e-tests`: neue Playwright-Spec `app/e2e/summary-identity.spec.js` für die Metazeile, den Abgleich mit der angetippten Verlaufszeile, Altdaten/Sonderfälle, 320 px und 200 % Text sowie die zugängliche Beschreibung.

`session-history`, `shot-store`, `local-shot-log`, `session-tolerance`, `session-export`, `server-export` und `screen-routing` bleiben unberührt: keine Datenmodell-, Server-, Sync-, Export- oder Routing-Änderung. Der geteilte Kopf (`app/src/ui/viewHeader.js`) bleibt unverändert.

## Impact

- **App:** `app/src/ui/statsView.js` (Metazeile, Datums-/Dauerformatierung, ARIA), `app/src/style.css` (Metazeile, Umbruch, 320 px/200 %-Text).
- **Tests:** `app/src/ui/statsView.test.js`, neu `app/e2e/summary-identity.spec.js`; die bestehenden `summary-payoff.spec.js`, `navigation-hub.spec.js`, `history-resume.spec.js` bleiben grün.
- **Out of scope:** Jede Änderung am geteilten Kopf, Trend-Diagramm, Bestätigung für „Beenden“, Setup/Einstellungen, Datenmodell, Sync/Export sowie die übrigen Abschnitt-7-Entscheidungen.
