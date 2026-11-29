# Roadmap: Kritik-Sweep 2026-11-28 → vier OpenSpec-Changes

Stand: 2026-11-29. Dieses Dokument ist der Einstieg für eine frische Session ohne Vorwissen. Es beschreibt, was am 2026-11-28 passiert ist, welche vier Changes daraus entstanden sind, in welcher Reihenfolge sie umgesetzt wurden, wo sie kollidierten, welche Entscheidungen bewusst offen bleiben und mit welchen Kommandos der Abschluss belegt wird. Alle vier Changes sind implementiert, getestet und am 2026-11-29 archiviert.

Branch: `merry-mongoose` (Worktree `/home/joel/.local/share/opencode/worktree/f750b495e65fd30b4c09d651dd9d306ad7fbe684/merry-mongoose`). Die Implementierungs- und Archiv-Commits liegen lokal, **nichts ist gepusht** (kein Upstream). Die Archiv-Runde änderte nur OpenSpec-Specs, die Change-Ordner und diese Roadmap.

## 1. Ziel und Stand

Vier Screens, die bis dahin **noch nie** kritisiert worden waren, wurden mit Impeccable 4.11.1 bei 390×844 (DPR 2, iPhone-Klasse, dunkel) im geseedeten, gebauten Bundle untersucht. Aus jedem Bericht entstand genau ein OpenSpec-Change, der die P0-/P1-Befunde in Anforderungen, Szenarien und Tasks übersetzt.

| Schritt | Commit | Inhalt |
| --- | --- | --- |
| Kritik erfasst | `de5c50f` | vier Berichte + [`docs/critiques/README.md`](critiques/README.md) |
| Changes vorgeschlagen | `7ecda3c`, `de0d8a6`, `7667e33`, `947b407` | `startup-failure-recovery`, `session-target-context`, `summary-payoff`, `history-hub-resume` |

Alle vier Changes sind **implementiert, getestet und am 2026-11-29 archiviert** (99/99 Tasks): `summary-payoff` `4c7a389`…`2f08e12`, `history-hub-resume` `4cd6a91`…`3799107`, `session-target-context` `cf3b514`…`eee932a`, `startup-failure-recovery` `2865726`…`d673e84`. `openspec validate --all --strict` ist grün. Der nächste Schritt ist keine Implementierung mehr; offen sind nur die Produktentscheidungen aus Abschnitt 7.

## 2. Scope-Entscheidung

Der Nutzer hat den Sweep **strikt auf nie kritisierte Screens** begrenzt:

- **Setup** (17/40) und **Einstellungen** (18/40 alte Seite, 27/40 redesignete Seite) wurden bewusst ausgeschlossen. Beide waren bereits Gegenstand eigener Kritik- und Change-Runden.
- Deshalb gibt es in `docs/critiques/` **weder einen Setup- noch einen Einstellungs-Bericht** und **keinen Change** für sie. Das ist keine Lücke, sondern die Entscheidung.
- Eine neue Session soll diesen „fehlenden“ Change **nicht nachträglich anlegen**. Wenn Setup/Einstellungen erneut angefasst werden sollen, ist das eine neue Nutzerentscheidung (siehe Abschnitt 7).
- Die ältere Setup-Spur bleibt separat: [`docs/setup-critique-roadmap.md`](setup-critique-roadmap.md).

## 3. Ergebnis-Tabelle

| Screen | Score /40 | Bericht | Change | Capabilities | P0 / P1 | Tasks | Validierung |
| --- | --- | --- | --- | --- | --- | --- | --- |
| App-Shell & Startup | 20/40 | [app-shell-startup](critiques/2026-11-28-app-shell-startup.md) | [`startup-failure-recovery`](../openspec/changes/archive/2026-11-29-startup-failure-recovery/proposal.md) | `app-startup`, `e2e-tests` | 0 / 3 (+2 P2) | 29 | `--strict` grün, 29/29, archiviert 2026-11-29 |
| Laufende Session | 22/40 | [session](critiques/2026-11-28-session.md) | [`session-target-context`](../openspec/changes/archive/2026-11-29-session-target-context/proposal.md) | `practice-session`, `e2e-tests` | 0 / 4 (+1 P2) | 23 | `--strict` grün, 23/23, archiviert 2026-11-29 |
| Session-Zusammenfassung | 19/40 | [stats](critiques/2026-11-28-stats.md) | [`summary-payoff`](../openspec/changes/archive/2026-11-29-summary-payoff/proposal.md) | `session-stats`, `e2e-tests` | 2 / 3 | 21 | `--strict` grün, 21/21, archiviert 2026-11-29 |
| Sessions (Verlauf-Hub) | 25/40 | [sessions](critiques/2026-11-28-sessions.md) | [`history-hub-resume`](../openspec/changes/archive/2026-11-29-history-hub-resume/proposal.md) | `session-history`, `screen-routing`, `e2e-tests` | 1 / 3 (+1 P2) | 26 | `--strict` grün, 26/26, archiviert 2026-11-29 |

Summe: **99/99 Tasks**, davon 3 P0-Befunde in zwei Changes. Alle vier Changes sind am 2026-11-29 archiviert; die Commit-Bereiche stehen in Abschnitt 1. Der letzte verifizierte Gate-Stand auf dem letzten Implementierungs-Commit: `npm test` 523/523, `npm run test:e2e` 182 passed/3 skipped; `openspec validate --all --strict` war vor der Archivierung 24/24 grün.

## 4. Die vier Changes

Jeder Abschnitt nennt das Problem (aus dem Bericht belegt), die priorisierten Befunde, die tragenden Entscheidungen aus `design.md`, den ausdrücklichen Nicht-Scope und das E2E-Gate. Details stehen in den verlinkten Dateien; hier steht nur, was eine neue Session vor dem Start wissen muss.

### 4.1 `summary-payoff` — 19/40, zwei P0

**Problem.** Die Zusammenfassung hat genau eine Aufgabe: ehrliche Daten und ein sicherer Blick auf den einzelnen Schlag. Beides war messbar verletzt. Eine in Metern gespeicherte Session (Ziel 60 m, Ist 70 m, Schwelle 5 m) las sich bei Anzeige-Einheit Yards als `60 yd / 70 yd`, die Toleranz als `5 yd` statt 5,5 yd — drei still falsche Zahlen auf dem Daten-Screen. Gleichzeitig standen 12 rote „Löschen“-Buttons à 76,9×32 px nur 4,2 px neben „Bearbeiten“; ein Klick löschte den Schlag ohne Dialog, Snackbar oder Rückweg. Die Schlagliste hatte keine CSS-Regel (16 px/700, 1 px Polster, 36 px Zeilen), brach bei 320 px die Einheit ab und zwang bei 200 % Text das Layout auf 634 px (Browser zoomt auf ~0,61×). Der Editor war ein weißes natives 13,33-px-Zahlenfeld.

**P0/P1-Befunde**

- **P0:** Schläge werden mit der falschen Einheit neu beschriftet (keine Umrechnung in der Zeile; Toleranz falsch gerundet).
- **P0:** Ein-Tipp-Löschen ist permanent, 32 px hoch und vom Bearbeiten-Knopf kaum getrennt.
- **P1:** Kein Urteil pro Schlag — die 83 % sind nicht auf die zwei Fehlschläge zurückführbar.
- **P1:** Die Tabelle ist browser-, nicht designgestylt und kollabiert bei 320 px / 200 % Text.
- **P1:** Der Inline-Editor ist ein Rohfeld mit iOS-Zoom, ohne Einheit, ohne sichtbare Validierung.

**Tragende Entscheidungen (`design.md`)**

1. Umrechnung **nur bei der Darstellung**, nie bei der Speicherung; gespeicherte Messdaten bleiben unverändert.
2. Neuer `formatDistance` (de-DE, höchstens eine Nachkommastelle) nur für die Toleranz; Zeilen und Ø-Abweichung bleiben ganzzahlig über `displayValue`.
3. Urteil exakt über `isWithinTolerance`; die sichtbare Abweichung wird aus den **angezeigten** Werten gebildet, der Unter-1-Einheit-Fall dezimal ausgeschrieben.
4. Marke trägt Text (`✓`/`×` plus Screenreader-Text), Farbe ist nur Verstärkung.
5. Löschen wandert in den Editor; Undo nutzt die bestehende `.undo-snackbar` (ca. 5 s) und `restoreShot` mit derselben ID und demselben `syncStatus`.
6. Editor als eigene Unterzeile (kein Zellersatz), Validierung statt stillem No-Op, Rückrechnung in die gespeicherte Einheit.
7. Reflow über eine `em`-Container-Query, nicht über einen px-Breakpoint.

**Ausdrücklich außer Scope:** Vergleich mit der letzten Session, Sortieren/Filtern/Bulk-Löschen, Session-Identität im Kopf, Umbenennen/Erklären von „Innerhalb Schwelle“, Leerzustand und CSV-Button bei leerer Session, by-Club-Redundanz, Sync einer Löschung zum Server.

**Tasks:** 21 in 7 Gruppen. **E2E-Gate:** neue Spec `app/e2e/summary-payoff.spec.js` (Metern-in-Yards, Urteil an der Schwelle, Löschen/Undo, Editor, 320 px und 200 % Text); bestehende `navigation-hub.spec.js`, `session-tolerance.spec.js`, `csv-export.spec.js`, `security.spec.js`, `setup-card.spec.js` bleiben grün. Kein Server involviert.

### 4.2 `history-hub-resume` — 25/40, ein P0

**Problem.** Der Hub wirkt ruhig und diszipliniert, beantwortet aber „Wird es besser?“ nicht und verbirgt den wertvollsten Datensatz. Eine offene Session sieht aus wie eine abgeschlossene; ihr Klick lief über `openSessionReview()` und setzte `SESSION_ENDED`. Gemessen: KPI „Sessions 1 · Schläge 3 · 100 %“ über zwei sichtbaren Zeilen mit fünf Schlägen; im Open-only-Zustand fehlte die KPI-Zeile ganz. Die Liste zeigte neun identische Zeilen ohne Ergebnis, Gruppierung oder Sortierung. Bei 200 % Text überlappte der Titel den Chevron um 22,3 px, die dritte KPI-Karte lief 8,7 px über den 16-px-Rinnenabstand.

**P0/P1-Befunde**

- **P0:** Die offene Session ist unsichtbar und nicht fortsetzbar; die Zeile öffnet eine Review einer laufenden Session.
- **P1:** KPI ohne Scope, Nenner und Schwelle; der dritte Wert sitzt 16,8 px tiefer als die ersten beiden.
- **P1:** Die Liste ist ein Kassenbon — kein Ergebnis pro Zeile, keine Tages-/Schläger-Gruppen, keine Sortierung.
- **P1:** 200 % Text zerstört Kopf und KPI-Raster (Überlappung, Überlauf).
- **P2:** Der Leerzustand ist ein grauer Satz ohne Lehre und ohne ersten Schritt (mit/ohne Schläger identisch).

**Tragende Entscheidungen (`design.md`)**

1. Live-Zustand wird aus `endedAt == null` **abgeleitet**, kein neues Feld, keine Migration; der 24-h-Auto-Close bleibt die einzige Schließlogik.
2. Der Hub routet selbst: offen → `#/session/<id>`, abgeschlossen → `#/statistik/<id>`; `openSessionReview` bleibt nur für `endedAt`-Zeilen.
3. Zwei Resume-Affordanzen (Live-Zeile **und** Banner) sind bewusst; das Banner nennt die neueste offene Session.
4. KPI zählen nur abgeschlossene Sessions; bei gemischtem Bestand steht `N abgeschlossen · M offen` darüber.
5. Nenner ist `scorableShotCount`, nicht alle Schläge; Legacy-Schläge bleiben in „Schläge“, nicht in der Quote.
6. Eine Schwelle wird nur genannt, wenn Modus, Wert und Einheit für alle bewertbaren Sessions gleich sind; sonst `Schwellen je Session`.
7. Zeilenergebnis ist die Session-Trefferquote (`X von Y in Schwelle`), keine Ø-Abweichung.
8. Gruppierung/Sortierung sind reine View-Ableitungen (`Neueste`/`Schläger`), nicht persistiert.
9. Der gemeinsame Kopf reserviert die Chevron-Spalte bei **jeder** Textgröße; die 52 px aus dem Kritikvorschlag werden nicht blind übernommen, sondern gemessen.
10. KPI-Raster rem-basiert (`minmax(min(100%, 5.5rem), 1fr)`), damit 320/390 px drei Spalten und 200 % eine Spalte ergeben.
11. Der Leerzustand verzweigt nach `clubs.length`; ohne Schläger führt `Ersten Schläger anlegen` zur Schläger-Seite, `Neue Session` entfällt.

**Ausdrücklich außer Scope:** Trend-Diagramm und Ø-Abweichung über Sessions, weitere Filter, persistierte Sortierung, Änderungen an Auto-Close/`session-stats`/Sync/Export/Datenmodell sowie die allgemeinen Minors (Font-Stack der Controls, `:active`-Press-State, Datumsformat, interne Listen-Scrollhöhe, Clamp für lange Schlägernamen, Desktop-Arial-CTA).

**Tasks:** 26 in 6 Gruppen. **E2E-Gate:** neue Spec `app/e2e/history-resume.spec.js` (Live-Zeile/Banner → `#/session/<id>` mit `endedAt: null`, KPI-Scope/Basis/Schwelle, Zeilenergebnis, Gruppen, Leerzustand, 200 %-Layout mit neun Zeilen); `navigation-hub.spec.js` wird migriert, nicht abgeschwächt; Fixture-Helfer in `app/e2e/helpers/sessionData.js`.

### 4.3 `session-target-context` — 22/40, vier P1

**Problem.** Die laufende Session ist die stärkste Fläche im Produkt — ein Ziel, ein Numpad, eine Aktion im Daumenbereich —, verschweigt aber genau die zwei Dinge, aus denen eine Range-Session besteht. Das Ziel wurde nur im unerreichbaren `announcing`-Zweig gerendert; der erste Zifferntipp ersetzte die Vorbelegung, und im Countdown fehlte das Ziel ganz (kein Ziel-Knoten, ~400 px Leerraum). Die 80-px-Zahl war unbeschriftet (`labels: []`) und wechselte still die Bedeutung. Der Voice-Status war der letzte DOM-Knoten (y 808, 14 px) und lag bei 375×667 und 320×568 unter der Falz. Nach dem Speichern änderte sich nur `0 Schläge` → `1 Schläge`; es gab kein Urteil und kein Undo, „Beenden“ beendete mit einem Tipp.

**P0/P1-Befunde**

- **P1:** Das Ziel fehlt im einzigen Entscheidungsmoment (Countdown).
- **P1:** Die große Zahl ist unbeschriftet und bedeutet je nach Zustand etwas anderes.
- **P1:** Der Voice-Status ist der leiseste und auf kleinen Telefonen der unsichtbarste Teil einer Voice-first-Fläche.
- **P1:** Kein Urteil pro Schlag, kein Undo nach dem 3-s-Fenster.
- **P2:** Bei 375×667, 320×568 und 200 % Text rutscht die primäre Aktion unter die Falz.

**Tragende Entscheidungen (`design.md`)**

1. Zwei **permanente** Slots: kleine Ziel-Zeile über der großen Ist-Zahl; kein Zustandswechsel ändert mehr die Bedeutung der Zahl.
2. Die Vorbelegung bleibt (das physische Modell „am Ziel starten und nudgen“ wird gelobt), wird aber als `Ziel übernommen` benannt; `C` leert nur noch die Ist-Eingabe.
3. Voice-Status in den Display-Block, mit `role="status"`/`aria-live="polite"`, reservierter Höhe und pulsierendem Punkt; `Sprache bereit` unterscheidet „aus“ von „an, aber idle“.
4. Urteil **und** Undo bleiben bis zum nächsten Schlag sichtbar — kein 2-/5-s-Timer, weil die Antwort nicht verschwinden darf, bevor der Schläger weggelegt ist.
5. Urteil exakt über `isWithinTolerance`; nur die angezeigte Abweichung wird gerundet.
6. Undo löscht genau einen Schlag, stellt Ziel und Ist wieder her und sagt das Ziel erneut an; ein neues Ziel wird erst beim nächsten Speichern gezogen.
7. `#undo-shot` kehrt mit definiertem Fenster zurück (nur nach einem gespeicherten Schlag, nicht im Countdown). Das ist bewusst **kein** Widerspruch zur alten „kein toter Undo-Code“-Entscheidung.
8. Layout: Zahl gegen Viewport-Höhe deckeln, Numpad mit `max-height`, primäre Aktion über `env(safe-area-inset-bottom)` verankern.

**Ausdrücklich außer Scope:** Bestätigung für „Beenden“, Plural `1 Schläge`, Verb „Weiter“, `aria-label` für `⌫`/`C`, nächster-Schritt-Text bei Voice-Fehler, visueller Countdown-Balken, Setup/Statistik/Bearbeiten-Tabelle, Toleranz-/Sync-/Export-Semantik, Font-Befund (Arial vs. `system-ui`).

**Tasks:** 23 in 6 Gruppen. **E2E-Gate:** neue Spec `app/e2e/session-target.spec.js` (Ziel in Numpad und Countdown, benannte Vorbelegung, Urteil, Undo mit Store-Prüfung, Voice-Status bei 390/375/320, CTA bei 375/320/200 %); Anpassung von `navigation-hub.spec.js` (die drei „kein `#undo-shot`“-Assertions), `session-input.spec.js`, ggf. `session-flow.spec.js`.

**Besonderheit:** Die alte E2E-Anforderung „Undo ist aus der Session-Ansicht entfernt“ wird per `REMOVED`/`ADDED` ersetzt, weil OpenSpec kein einzelnes Szenario aus einer MODIFIED-Anforderung streichen kann. Alle übrigen Szenarien bleiben erhalten; das Undo-Verhalten prüft die neue Spec.

### 4.4 `startup-failure-recovery` — 20/40, kein P0, drei P1

**Problem.** Der Normalfall ist gut: Offline ist als normal gerahmt, die Boot-Zeile springt nicht, alle Aktionen sind mindestens 44 px. Sobald etwas schiefgeht, hört das Produkt auf, wie es selbst zu sprechen. Der Startfehler zeigte `Cannot read properties of undefined (reading 'open')` in einer deutschen Oberfläche — genau auf der Fläche für „IndexedDB nicht verfügbar“. Der Watchdog war eine 12-px-Zeile mit „Erneut laden“ bei y 28,8 auf 568 px (obere 13 %), 495 px leer darunter, und ein zweiter Versuch wiederholte unverändert dieselben 10 s. „Wird vorbereitet …“ konnte nie scheitern, weil `getStatusInfo()` nur `pending` kannte. Der globale Sync-Banner war randlos, rot und nicht schließbar, obwohl die Meldung ausdrücklich sagt, dass die Daten lokal bleiben.

**P0/P1-Befunde**

- **P1:** Der Startfehler druckt eine rohe englische Engine-Zeichenkette als Primärtext.
- **P1:** Der Boot-Watchdog ist eine Sackgasse mit der Aktion außerhalb der Daumenzone.
- **P1:** „Wird vorbereitet …“ kann dauerhaft stehen bleiben und eine Offline-Fähigkeit behaupten, die es nicht gibt.
- **P2:** Der Sync-Banner ist randlos, rot, nicht schließbar und keine Live-Region.
- **P2:** Die Startfehler-Wiederholung liegt im 34-px-Home-Indikator-Bereich.

**Tragende Entscheidungen (`design.md`)**

1. Drei Startfehler-Klassen (Speicher nicht verfügbar / Gerätespeicher voll / unerwartet), jede mit deutscher Ursache, Handlung und derselben Aktion; roher Text nur hinter „Technische Details“.
2. Ein gemeinsames Muster (Überschrift, Ursache, Handlung, eine primäre Aktion, optionale Details), aber **keine** gemeinsame Komponente: `boot.js` bleibt klassisch und importfrei.
3. Watchdog eskaliert über einen Versuchszähler in `sessionStorage` (`wedge.bootReloads`), gelöscht bei `wedge:booted`.
4. `--safe-bottom` als CSS-Token, damit Playwright `34px` setzen und die Aktion messen kann, ohne ein iPhone zu emulieren.
5. 15-s-Frist für „Wird vorbereitet …“, aber nur ohne laufende (`installing`/`waiting`) Registrierung; eine abgelehnte Registrierung führt sofort in den Fehlerzustand.
6. Severity folgt der Fehlerart: Sync-Fehler neutral mit Amber-Akzent, Daten-/Ladefehler behalten Gefahr-Rot.
7. Statuszeile und Banner werden einmal erzeugt und **in-place** gepatcht; nur echte Änderungen werden angesagt, ein Dismiss merkt die konkrete Meldung.

**Ausdrücklich außer Scope:** Setup-Redesign, Statuszeilen-Typografie (12 px bleibt), Hilfe-/Diagnose-Screen, In-App-Anleitung für Service-Worker-Registrierung, Klassifikation der übrigen `state.error`-Banner, Sync-/Export-/Löschsemantik, Fortschrittsindikator in der Boot-Zeile, Wortmarke/Icon, 480-px-Spalte.

**Tasks:** 29 in 7 Gruppen. **E2E-Gate:** neue Spec `app/e2e/startup-recovery.spec.js` (Fehlerklassen, Watchdog-Fläche plus Eskalation und Safe-Area, Status-Timeout/Wiederholung, Sync-Banner mit Raster/Rolle/Dismiss/Retry, stabile Live-Regionen); `startup.spec.js` und die 401-Copy in `sync.spec.js` werden angepasst, ohne Zusicherungen abzuschwächen.

## 5. Empfohlene Reihenfolge

| # | Change | Warum jetzt |
| --- | --- | --- |
| 1 | `summary-payoff` | Behebt die zwei schwersten Fehler (falsche Einheiten, unwiderrufliches Löschen) auf dem Daten-Screen; Dateisatz ist isoliert (`statsView`, `units`, `stats`, `shotsRepo`) und führt die Undo-Snackbar ein, die spätere Changes nicht neu erfinden müssen. |
| 2 | `history-hub-resume` | Zweiter P0: eine unterbrochene Session darf nicht in eine zweite Session forken. Berührt `app.js`-Routing und `sessionsView`, aber nicht die Statistik-Dateien aus Change 1. |
| 3 | `session-target-context` | Nur P1, aber die meistgenutzte Fläche. Muss **nach** Change 2 kommen, weil beide `app/e2e/navigation-hub.spec.js` anfassen; so wird die Undo-Assertion einmal auf dem finalen Labelstand umgeschrieben. |
| 4 | `startup-failure-recovery` | Kein P0, betrifft nur Fehlerpfade. Fasst mit `renderStatus`/`ensureStatusBar` und dem Banner denselben zentralen Render-Pfad in `app.js` an wie die Changes davor — zuletzt minimiert Rebases. |

**Warum nicht `startup` vorziehen?** Es ist fachlich unabhängig, aber technisch der invasivste Eingriff in `app.js` (Status- und Banner-Render, den jede Ansicht durchläuft). Ihn zwischen Change 1 und 2 zu legen, würde Change 2 und 3 auf einem bewegten Render-Pfad aufsetzen. Umgekehrt gilt: Wenn nur wenig Zeit ist, ist `startup` der legitimste Kandidat zum Verschieben, weil kein P0 daran hängt.

**Warum `summary` vor `history`?** Beide sind P0. `summary` verfälscht aktiv Zahlen und erlaubt Datenverlust mit einem Daumentipp auf dem Screen, dessen einzige Aufgabe Ehrlichkeit ist; der Fix ist kleiner und lokal. `history` ist danach der zweite, ebenso harte P0-Fall.

## 6. Abhängigkeiten und Kollisionen

Alle vier Changes sind funktional unabhängig — keiner setzt einen anderen voraus. Die Kollisionen sind **Datei- und Assertion-Ebene**, nicht Semantik.

### 6.1 Datei-Eigentum

| Bereich | `summary-payoff` | `history-hub-resume` | `session-target-context` | `startup-failure-recovery` |
| --- | --- | --- | --- | --- |
| `app/src/ui/app.js` | Lösch-Snapshot, Undo, Fokus | Hub-Routing, `clubs`/`onCreateClub` | `lastSavedShot`, `#undo-shot`, In-Place-Updates | Status-/Banner-Zustand, Live-Regionen |
| `app/src/style.css` | `.shots-table`, Editor, Snackbar | Kopf, KPI-Grid, Live-Zeile, Gruppen | Ziel-Zeile, Urteil, Voice, Höhen-Deckelung | `--safe-bottom`, Fehlerflächen, Banner, Status |
| Views | `statsView.js` | `sessionsView.js`, `viewHeader.js` | `sessionView.js` | `boot.js`, `main.js`, `index.html` |
| Logik/Repo | `units.js`, `stats.js`, `shotsRepo.js` | `historyStats.js` | `sessionMachine.js` | `syncService.js` (nur Copy) |
| E2E | neu `summary-payoff.spec.js` | neu `history-resume.spec.js` | neu `session-target.spec.js` | neu `startup-recovery.spec.js` |

`app.js` und `style.css` sind die heißesten Dateien: **eine Session pro Change, strikt sequenziell**, keine Parallelisierung über diese vier Changes hinweg.

### 6.2 `navigation-hub.spec.js`: zwei Changes, eine Datei

- `history-hub-resume` migriert die KPI-Labels (`Sessions` → `Abgeschlossen`, `Innerhalb Schwelle` → `Trefferquote`), die Basis/Schwelle und den Leerzustand (Task 5.3).
- `session-target-context` ersetzt die drei „kein `#undo-shot`“-Assertions durch „`#undo-shot` liegt in `.shot-feedback` nach einem gespeicherten Schlag“ (Task 5.2).
- Das sind **verschiedene Assertions**, aber dieselbe Datei. Deshalb: `history-hub-resume` zuerst, `session-target-context` danach; beim Rebase beide Änderungen behalten, keine Assertion löschen, um grün zu werden.
- Der Consolidator hat einen Label-Konflikt bereits entschärft: Die `e2e-tests`-Delta-Spec von `session-target-context` prüft die **Kartenbeschriftungen bewusst nicht** („Hier zählen nur die Werte, damit die Umbenennung der Karten nicht zwei Changes gegeneinander stellt“). Diese Neutralisierung nicht rückgängig machen.

### 6.3 `startup` vs. `history`: kein Overlap (geprüft)

- `startup-failure-recovery` besitzt `.status-bar`, `.error-banner` und `--safe-bottom`.
- `history-hub-resume` besitzt den gemeinsamen Unterseiten-Kopf (`viewHeader.js`, Chevron-Reservierung) und das KPI-Grid (`.stat-card`).
- Keine gemeinsame Regel, kein gemeinsames Markup. Beide `design.md` halten das ausdrücklich fest. Die Reihenfolge zwischen ihnen ist daher frei; empfohlen bleibt `history` vor `startup` (siehe Abschnitt 5).

### 6.4 `.shot-verdict`: gleicher Klassenname, absichtlich verschiedenes Verhalten

| Ort | Copy | Undo-Muster |
| --- | --- | --- |
| Laufende Session (`session-target-context`) | `✓ Innerhalb · 2 yd`, `– 7 yd daneben` | **Inline, persistent** bis zum nächsten Schlag: `#undo-shot` im `.shot-feedback`-Block. |
| Zusammenfassung (`summary-payoff`) | `✓ 2 yd zu kurz`, `× 8 yd zu weit` in der Ergebnis-Spalte | **5-s-Snackbar** (`.undo-snackbar`) nach Löschen aus dem Editor. |

Das ist **kein Duplikat und kein Fehler**: Die Session beantwortet „war der gerade gespeicherte Schlag im Ziel?“ und muss korrigierbar bleiben, solange der Nutzer den Schläger noch in der Hand hat. Die Zusammenfassung ist eine Audit-Tabelle, in der eine gelöschte Zeile kurz wiederherstellbar sein muss. Nicht vereinheitlichen, ohne den Nutzer zu fragen. Auch die Marken unterscheiden sich bewusst (`–` in der Session, `×` in der Tabelle).

## 7. Offene Produktentscheidungen (keine Tasks)

Diese Punkte haben die Berichte aufgeworfen, die Changes aber **bewusst vertagt**. Sie sind Entscheidungen, keine vergessenen Tasks. Wer sie anfasst, holt zuerst die Nutzerentscheidung ein und schreibt dann ggf. einen eigenen Change.

| Entscheidung | Warum offen | Hängt an | Optionen |
| --- | --- | --- | --- |
| **Trend-Diagramm / club-übergreifende Baseline** | `history-hub-resume` beantwortet Fortschritt über Zeilenergebnis + Gruppen; ein Chart ist ein eigener Change. `summary-payoff` verweist den Vergleich mit der letzten Session ausdrücklich an den Hub. | `session-history`, `session-stats` | Kompakter 6-Session-Trend im Hub; Vergleich nur gegen dieselbe Schläger-Serie; gepoolte Quote behalten oder pro Schläger aufteilen. |
| **Bestätigung für „Beenden“** | `session-target-context` löst den gemeldeten Fehler über Undo, nicht über einen Dialog; die Abruptheit bleibt offen. | `practice-session` | Bestätigen ab `Schläge > 0`; „Session fortsetzen“ in der Zusammenfassung; oder bewusst so lassen. |
| **Session-Identität in der Zusammenfassung** | Entschieden und umgesetzt am 2026-11-29 mit der vom Nutzer gewählten Form: Metazeile `Schläger · Datum · Dauer` direkt unter dem Titel und über der Trefferquote; deutsches Datum, gerundete Dauer, ehrliche Altdaten, Umbruch statt Ellipse, beschreibende Referenz für Screenreader. Der geteilte Kopf bleibt unverändert. [Change](../openspec/changes/summary-session-identity/proposal.md), Commits `13748b9`…`c67a459`. | `session-stats` | erledigt |
| **Einsteiger-Erklärung von „Innerhalb Schwelle“** | Entschieden und umgesetzt am 2026-11-29 mit der vom Nutzer gewählten Form: Label „Trefferquote“, Schwellenwert in der Karte, ein Erklärsatz nur beim ersten Mal, lokal gemerkt, SR-Ziel bleibt im DOM. [Archiv](../openspec/changes/archive/2026-11-29-tolerance-explanation/proposal.md), Commits `446d991`…`7e6da63`. | `session-stats` | erledigt |
| **Setup/Einstellungen erneut kritisieren?** | Beide waren nicht Teil des Sweeps (17/40 bzw. 18/40 alt, 27/40 redesignet) und haben bereits eigene Runden. Es gibt hier keine Berichte und keine Changes. | neuer Sweep | Nichts tun; gezielter Folge-Sweep; oder nur die in den alten Runden offenen Minors abarbeiten. |

## 8. Arbeitsweise für die neue Session

- **Ein Change pro Session.** `/opsx-apply <change>` (bzw. die Skill `openspec-apply-change`) liest `proposal.md`, `design.md`, `tasks.md` und die Delta-Specs. Arbeite die Task-Gruppen in Reihenfolge ab; ticke eine Task erst nach ihrer Verifikation.
- **Spec-first bei Abweichung.** Wenn die Umsetzung inhaltlich abweicht (z. B. Undo doch mit Timer, Löschen doch in der Ruhezeile), erst die Delta-Spec ändern, dann implementieren. Keine stillen Vertragsänderungen.
- **E2E ist Pflicht, nicht optional.** Jeder Change legt eine neue Playwright-Spec an (Dateiname steht in `tasks.md`), und `cd app && npm run test:e2e` muss **inklusive dieser Spec** grün sein. Bestehende Assertions werden migriert, nie gelöscht oder abgeschwächt, nur um grün zu werden.
- **Kein Framework.** `app/` bleibt Vanilla JS mit Vite. Keine neuen Laufzeit-Abhängigkeiten ohne Not.
- **Deutsche UI-Copy.** Tonalität wie im Bestand: knapp, handlungsorientiert, keine Engine-Texte, keine HTTP-Codes im Lead. Einheiten bleiben an der Zahl (`112 yd`, nicht `112` / `yd`).
- **390×844, mobile-first, ein Daumen.** Jede neue Fläche muss bei 390×844, 320×568 und 200 % Wurzel-Schrift ohne horizontalen Überlauf funktionieren; Trefferflächen ≥44 px; primäre Aktion im unteren Drittel und über `env(safe-area-inset-bottom)`.
- **Offline-first.** Keine neuen Netzabhängigkeiten; der Service Worker und der Precache bleiben unangetastet, außer ein Change sagt es ausdrücklich.
- **Server nur mit `varlock run --`.** Diese vier Changes sind App-only; es ist kein Serverkommando nötig. Falls doch eins läuft (z. B. pytest im Gesamt-Gate), dann aus dem Repo-Root mit `varlock run --`.
- **Commits.** Klein und fokussiert, ein Commit pro kohärentem Schritt, deutsche Messages im Stil `feat(app): …`, `test(e2e): …`, `docs(openspec): …`. Nicht pushen. Den Pre-Commit-Hook nicht mit `WEDGE_SKIP_LEAK_SCAN=1` umgehen.
- **Sub-Sessions** laufen ausschließlich mit `opencode-go/deepseek-v4.1-flash`; jedes andere Modell nur nach ausdrücklicher Freigabe.
- **Kein Code in diesem Dokument-Commit.** Die Roadmap ist Navigation, keine Implementierung.

## 9. Verifikation

### Pflicht-Gates

```bash
# Artefakte (jederzeit, vor und nach der Umsetzung)
openspec validate --all --strict

# Unit-Tests (Vitest, schnell)
cd app && npm test

# Build + Browser-Regression (der eigentliche Abschluss)
cd app && npm run build && npm run test:e2e
```

Pro Change gilt das finale Gate aus `tasks.md`:

```bash
cd app && npm run build && npm test && npm run test:e2e
openspec validate <change> --strict
```

Für die vier Changes ist **kein** Serverlauf erforderlich. Nur falls das Gesamt-Gate ihn mitnimmt:

```bash
varlock run -- uv run --project server pytest -q
```

### Optionale Re-Kritik (nur bei visueller Abnahme)

```bash
export IMPECCABLE_HOME=/home/joel/.cache/opencode/tmp/opencode/impeccable-home
cd app && npm run build        # Harness rendert das vorhandene dist, baut nicht selbst

node /home/joel/.cache/opencode/tmp/opencode/wedge-sweep/capture-b1.mjs  --port 4311
node /home/joel/.cache/opencode/tmp/opencode/wedge-sweep/capture-b1b.mjs --port 4313
node /home/joel/.cache/opencode/tmp/opencode/wedge-sweep/capture-b2.mjs  --port 4321
node /home/joel/.cache/opencode/tmp/opencode/wedge-sweep/capture-b3.mjs  --port 4331
node /home/joel/.cache/opencode/tmp/opencode/wedge-sweep/capture-b3-extra.mjs   # nutzt fest 4332
node /home/joel/.cache/opencode/tmp/opencode/wedge-sweep/capture-b4.mjs  --port 4244
node /home/joel/.cache/opencode/tmp/opencode/wedge-sweep/capture-b5.mjs  --port 4255
node /home/joel/.cache/opencode/tmp/opencode/wedge-sweep/capture-b6.mjs  --port 4266
```

Jeder Lauf mit `--port` braucht einen **eigenen Port**; `capture-b3-extra.mjs` ist fest auf 4332 gelegt. Die Batches decken ab: `b1`/`b1b` App-Shell, Setup, Status und Fehlerflächen; `b2` Session und Zusammenfassung; `b3`/`b3-extra` Verlauf-Hub; `b4` Einstellungen/Schläger; `b5` Einheit/Sprache; `b6` Daten/Sync. Screenshots und Metriken liegen **außerhalb des Repos** (siehe Abschnitt 10) und können veraltet sein; vor einer Re-Kritik `app/dist` frisch bauen.

## 10. Evidenz

| Was | Wo |
| --- | --- |
| Berichte + Übersicht | `docs/critiques/README.md` und die vier `docs/critiques/2026-11-28-*.md`-Berichte |
| Screenshots | `/home/joel/.cache/opencode/tmp/opencode/wedge-sweep/captures/` mit den Batches `b1`, `b1b`, `b2`, `b3`, `b3-extra`, `b4`, `b5`, `b6` |
| Metriken | `/home/joel/.cache/opencode/tmp/opencode/wedge-sweep/metrics/*.json` (`b1`, `b1b`, `b2`, `b3`, `b3-extra`, `b4`, `b5`, `b6`, `detect-*.json`) |
| Harness | `/home/joel/.cache/opencode/tmp/opencode/wedge-sweep/capture-b*.mjs`, `lib/`, `manifest.json`, `README.md` |
| Impeccable-Engine | `IMPECCABLE_HOME=/home/joel/.cache/opencode/tmp/opencode/impeccable-home` |

**Wichtige Einordnung:** Alle vier Kritiken liefen im **degraded single-context mode** (kein Sub-Agent-Tool); die Berichte tragen den Hinweis oben. Der Impeccable-Detektor fand **kaum etwas**: 0 Findings für App-Shell/Startup, 0 für die Zusammenfassung, 0 für den Verlauf; die Session hatte genau 1 Finding (`overused-font`, Arial). Die Befunde sind also **gemessene visuelle Evidenz** (Screenshots, DOM-Messungen, `getComputedStyle`, `boundingBox`, Kontrastwerte) und keine Detektor-Ausgabe. Wo eine Aussage nur visuell belegt ist, steht das im Bericht.

**Bekannte Lücke der Ablage:** Die Berichte zu Session und Zusammenfassung verweisen auf `captures/b2-extra/` und `measure-b2.json` (375×667, 320×568, 200 %-Text, 1280). Diese Dateien liegen im Harness-Verzeichnis **heute nicht** vor; vorhanden sind der `b2`-Batch und `metrics/b2.json`. Die betroffenen Messwerte stehen weiterhin im Berichtstext, sind aber nicht mehr direkt nachprüfbar. `b3-extra` und `b1b` sind vorhanden.

## 11. Startprompt für die neue Session

```text
Lies docs/critique-roadmap.md vollständig. Implementiere zuerst `summary-payoff`
(P0: Einheiten-Wahrheit in der Schlagliste/Toleranz und sicheres Löschen mit
Rückgängig) nach openspec/changes/summary-payoff/tasks.md, design.md und den
Delta-Specs. Fasse keinen der anderen drei Changes an.

Gate: `cd app && npm run build && npm test && npm run test:e2e` grün, inklusive
der neuen `app/e2e/summary-payoff.spec.js`; `openspec validate summary-payoff
--strict` grün; alle Tasks abgehakt. Danach stopp und melde den Commit, bevor
der nächste Change beginnt.
```

## 12. Commit-Referenzen und Definition of Done

| Commit | Inhalt |
| --- | --- |
| `de5c50f` | `docs(critique): erfasse Start-, Session-, Zusammenfassungs- und Verlaufs-Kritik` — vier Berichte + README |
| `7ecda3c` | `docs(openspec): schlage startup-failure-recovery vor` |
| `de0d8a6` | `docs(openspec): schlage session-target-context vor` |
| `7667e33` | `docs(openspec): schlage summary-payoff vor` |
| `947b407` | `docs(openspec): schlage history-hub-resume vor` |
| *(dieser Commit)* | `docs: Roadmap für die Kritik-Changes` — diese Datei |

**Definition of Done (gesamte Roadmap):** Alle 99 Tasks der vier Changes sind abgehakt, die vier neuen Playwright-Specs existieren und laufen grün, `cd app && npm run build && npm test && npm run test:e2e` ist auf dem letzten Commit grün, alle vier Changes sind mit `openspec validate --strict` validiert und archiviert (Haupt-Specs aktualisiert), und keine der fünf Entscheidungen aus Abschnitt 7 wurde ohne den Nutzer umgesetzt.
