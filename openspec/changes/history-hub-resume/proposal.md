# Proposal

## Why

Die Design-Kritik des Sessions-Hubs (`docs/critiques/2026-11-28-sessions.md`) bewertet 25/40. Die Richtung stimmt (ruhige Flächen, eine primäre Aktion, ehrliche Statistik-Logik), aber der Hub versagt an genau der Stelle, an der er dem Nutzer helfen soll: Er unterscheidet nicht zwischen einer laufenden und einer abgeschlossenen Session und beantwortet „Wird es besser?“ nicht.

- **P0 – die offene Session ist unsichtbar und nicht fortsetzbar.** Eine Zeile mit `endedAt == null` sieht aus wie eine abgeschlossene, ihr Klick läuft über `openSessionReview` (`app/src/ui/app.js:1433`) und setzt `SESSION_ENDED`, statt `#/session/<id>` zu öffnen. Im Zustand `sessions-with-open` zeigt der Hub „Sessions 1 · Schläge 3 · 100 %“, während zwei Zeilen und fünf Schläge sichtbar sind; im Zustand open-only fehlt die Kennzahlenzeile ganz. Die unterbrochene Range-Session ist der wertvollste Datensatz auf dem Telefon, und der einzige angebotene Weg führt über „Neue Session“ in eine zweite Session.
- **P1 – die Kennzahlen haben keinen Bezug.** 390 px zeigt „Sessions 3 · Schläge 15 · 87 %“ über vier Zeilen mit 17 Schlägen; 87 % hat weder Nenner noch Schwelle. Der dritte Wert sitzt 16,8 px tiefer als die ersten beiden, weil „Innerhalb Schwelle“ in der 111,3-px-Karte umbricht und die Karte ihre Grundlinie verliert.
- **P1 – die Liste ist ein Kassenbon, keine Fortschrittsansicht.** Neun identische Zeilen zeigen Datum, Schläger, Modus, Range und Schlagzahl, aber nie das Ergebnis. Es gibt keine Tages-/Schläger-Gruppierung und keine Sortierung; um drei 9i-Sessions zu vergleichen, muss der Nutzer jede öffnen und die vorherigen Zahlen im Kopf behalten.
- **P1 – 200 % Text zerstört den Kopf und die Kennzahlen.** Bei Wurzel 32 px beginnt die `h1` bei x = 47,7, der Zurück-Chevron endet bei x = 70 (22,3 px Überlappung), und die dritte Kennzahlenkarte läuft 8,7 px über den 16-px-Rinnenabstand hinaus. Die 52-px-Reservierung existiert nur unterhalb von 390 px.
- **P2 – der Leerzustand lehrt nichts.** „Noch keine Sessions vorhanden.“ ist derselbe Satz mit und ohne Schläger; der erste Start erklärt weder Session noch nächsten Schritt.

Der Change behebt genau diese Punkte. Er ist ein zusammenhängender Vertrag über den Hub – laufende und abgeschlossene Sessions zusammenführen, den Fortschritt pro Zeile zeigen und die Kennzahlen ehrlich rahmen –, kein allgemeines Restyling.

## What Changes

- **Laufende Sessions werden zu einem eigenen Zustand.** Eine offene Zeile trägt `Läuft · N Schlag/Schläge`, ein Banner `Session läuft seit HH:MM · Fortsetzen` erscheint auch ohne abgeschlossene Session, und Zeile wie Banner öffnen `#/session/<id>`. `openSessionReview` und `SESSION_ENDED` bleiben ausschließlich abgeschlossenen Sessions vorbehalten.
- **Die Kennzahlen bekommen Scope, Basis und Schwelle.** Die Karten heißen `Abgeschlossen`, `Schläge`, `Trefferquote`; die Trefferquote nennt `X von Y Schlägen` und `± <Wert> <Einheit>` (bzw. `Schwellen je Session`, wenn die Sessions verschiedene Schwellen nutzen). Bei laufender Session zeigt eine Scope-Zeile `N abgeschlossen · M offen`. Die Werte stehen auf einer Grundlinie.
- **Jede Zeile trägt ihr Ergebnis.** Abgeschlossene Sessions zeigen `X von Y in Schwelle`, Legacy-Zeilen `N Schläge · ohne Schwelle`, leere `keine Schläge`. Die Liste gruppiert standardmäßig nach Tag (`Heute`, `Gestern`, `Diese Woche`, `Älter`) und lässt sich über ein Segment-Control `Neueste` / `Schläger` umgruppieren.
- **200 % Text bleibt lesbar.** Der gemeinsame Unterseiten-Kopf reserviert die Chevron-Spalte bei jeder Textgröße; die Kennzahlen stapeln bei 200 % einspaltig, bleiben im Rinnenabstand und erzeugen keinen horizontalen Überlauf.
- **Der Leerzustand lehrt den nächsten Schritt.** Mit Schlägern erklärt er Session und ersten Start; ohne Schläger führt `Ersten Schläger anlegen` direkt zur Schläger-Seite, und `Neue Session` wird nicht als primäre Aktion angeboten.
- **Tests decken den Vertrag ab.** Neue Playwright-Spec `app/e2e/history-resume.spec.js`; die bestehende `app/e2e/navigation-hub.spec.js` wird auf die neuen Labels/Texte migriert, ohne Assertions abzuschwächen.

## Capabilities

### New Capabilities

- keine

### Modified Capabilities

- `session-history`: Laufende Session markieren und fortsetzen, Kennzahlen-Scope/Nenner/Schwelle, Ergebnis pro Zeile, Gruppierung/Sortierung, Leerzustand mit nächstem Schritt, KPI-Layout bei 200 % Text.
- `screen-routing`: Der gemeinsame Unterseiten-Kopf reserviert die 44-px-Chevron-Spalte bei jeder Textgröße; der Titel überlappt bei 390 px und 200 % Text nicht mehr den Zurück-Button und bleibt vollständig lesbar.
- `e2e-tests`: Live-Fortsetzen, KPI-Scope/Basis/Schwelle, Zeilenergebnis, Gruppierung/Sortierung, Leerzustand und 200-%-Layout im gebauten Bundle.

`session-stats` bleibt unverändert: Die Zusammenfassung rechnet weiterhin pro Session, der Hub konsumiert nur dieselbe Schwellen-Logik. Auto-Close, Sync, Export und das Session-Datenmodell bleiben unberührt.

## Impact

- **App:** `app/src/ui/app.js` (Live-Zeile auf `#/session/<id>` routen, Banner-Ziel, `clubs`/`onCreateClub` an den Hub), `app/src/ui/sessionsView.js` (Live-Zustand, Ergebniszeile, Gruppen, Segment-Control, Leerzustand, KPI-Unterzeilen), `app/src/logic/historyStats.js` (per-Session-Ergebnis und KPI-Scope/Schwelle aus derselben Schwellen-Logik), `app/src/ui/viewHeader.js`/`app/src/style.css` (Chevron-Spalte bei jeder Textgröße, KPI-Grid, Grundlinie, Live-Markierung).
- **Tests:** `app/src/ui/sessionsView.test.js`, `app/src/logic/historyStats.test.js`, `app/src/ui/app.test.js`; neue `app/e2e/history-resume.spec.js`; Anpassung von `app/e2e/navigation-hub.spec.js`; ggf. Seed-Helfer in `app/e2e/helpers/sessionData.js`.
- **Design:** `DESIGN.md` Verlauf- und Kopfabschnitt an den neuen Vertrag anpassen (kein neues Token, keine neue Fläche).
- **Daten:** keine Migration, kein neues Feld; `endedAt` bleibt die einzige Wahrheit für „läuft“.

## Out of Scope

- Kein Trend-Diagramm und keine neue Kennzahl „Ø Abweichung“ über Sessions – die Kritik nennt das als Option, der Change beantwortet Fortschritt über das Ergebnis pro Zeile und die Gruppen.
- Keine weiteren Filter (Zeitraum, Modus, Club-Suche) und keine persistierte Sortierwahl; nur `Neueste` / `Schläger` pro Besuch.
- Keine Änderung an der 24-Stunden-Auto-Schließung, an `session-stats`, Sync, Export oder am Datenmodell.
- Keine allgemeinen Minors: Font-Stack der Controls, `:active`-Press-State, Datumsformat `Heute, 20:20`, interne Listen-Scrollhöhe, Clamp für beliebig lange Schlägernamen und der Desktop-Arial-CTA bleiben offen. Die Einzahl (`1 Schlag`) wird nur dort mitgeführt, wo die neuen Zeilentexte sie ohnehin brauchen.
