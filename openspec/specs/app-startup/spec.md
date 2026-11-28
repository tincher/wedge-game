# app-startup Specification

## Purpose
Sorgt dafür, dass die App vom ersten Moment an etwas Ehrliches zeigt – eine Ladezeile, eine verständliche Fehlermeldung statt einer leeren Fläche – und dass der Start nicht mehr Code lädt, als der sichtbare Screen braucht.

## Requirements

### Requirement: Sichtbarer Inhalt vor dem ersten Render

Die App SHALL bereits vor dem Ausführen des App-Moduls sichtbaren Inhalt ausliefern: eine Statuszeile und eine knappe Ladezeile („Wird geladen …“) innerhalb des App-Containers. Dieser Inhalt SHALL aus dem ausgelieferten HTML stammen und MUST NOT von JavaScript abhängen. Sobald der erste Screen gerendert ist, SHALL die Boot-Anzeige vollständig ersetzt werden; ein Flackern oder doppelter Inhalt MUST nicht entstehen.

#### Scenario: Kaltstart zeigt sofort eine Ladezeile

- **WHEN** die App geladen wird und das App-Modul noch nicht ausgeführt wurde
- **THEN** zeigt der App-Container eine Ladezeile und die Statuszeile, nicht eine leere Fläche

#### Scenario: Boot-Anzeige verschwindet mit dem ersten Screen

- **WHEN** `initApp` das Setup gerendert hat
- **THEN** ist die Boot-Anzeige nicht mehr im DOM und das Setup ist vollständig sichtbar

#### Scenario: Ohne JavaScript bleibt die Erklärung

- **WHEN** JavaScript deaktiviert ist
- **THEN** erklärt die Seite weiterhin, dass Wedge Game JavaScript benötigt

### Requirement: Fehlgeschlagener Start wird erklärt

Bleibt der erste Render aus, SHALL die App nach einer festen Wartezeit (etwa 10 s) die Ladezeile durch eine verständliche Fehlermeldung ersetzen und eine Aktion „Erneut laden“ anbieten. Schlägt `initApp` mit einem Fehler fehl, SHALL die App eine gestaltete Fehlerfläche mit einer deutschen Ursachenzeile, einer deutschen Handlungszeile und derselben Aktion rendern. Die Fehlerfläche MUST den technischen Fehlertext (`error.message`) nicht als Primärtext zeigen; er SHALL ausschließlich hinter einem Disclosure „Technische Details“ als Text (nicht als Markup) stehen. Die Fehlerfläche MUST NOT eine dauerhafte Ladeanzeige hinterlassen.

Die Ursachenzeile SHALL den Fehler in genau eine dieser Klassen einordnen:

- fehlender oder blockierter IndexedDB-Speicher: „Der Speicher der App ist nicht verfügbar.“ mit der Handlungszeile „Schließe den Privatmodus oder gib Speicher frei und lade die App neu.“
- `QuotaExceededError`: „Der Gerätespeicher ist voll.“ mit der Handlungszeile „Gib Speicher frei und lade die App neu.“
- jede andere Ursache: „Ein unerwarteter Fehler ist aufgetreten.“ mit der Handlungszeile „Lade die App neu. Bleibt der Fehler, öffne Wedge Game außerhalb des Privatmodus.“

Die Überschrift „Die App konnte nicht gestartet werden.“ und die Aktion „Erneut laden“ bleiben in allen drei Klassen unverändert.

#### Scenario: Ausbleibender Start zeigt Wiederholen

- **WHEN** das App-Modul nicht geladen oder nicht ausgeführt wird und 10 s vergehen
- **THEN** steht „Die App konnte nicht geladen werden.“ mit einer Aktion „Erneut laden“ auf dem Screen

#### Scenario: Startfehler wird als Fläche gezeigt

- **WHEN** `initApp` mit einem Fehler ablehnt
- **THEN** erscheint eine Fehlerfläche mit deutscher Ursachenzeile, deutscher Handlungszeile und „Erneut laden“, und kein Fehlertext wird als Markup interpretiert

#### Scenario: Erfolgreicher Start setzt den Wachhund zurück

- **WHEN** der erste Screen erfolgreich gerendert wurde
- **THEN** löst der Wachhund keine Fehlermeldung mehr aus, auch wenn er später feuert

#### Scenario: Fehlender Speicher nennt den Privatmodus

- **WHEN** `window.indexedDB` fehlt oder die Datenbank mit einem blockierten Speicherfehler ablehnt
- **THEN** zeigt die Fehlerfläche „Der Speicher der App ist nicht verfügbar.“ und „Schließe den Privatmodus oder gib Speicher frei und lade die App neu.“

#### Scenario: Voller Speicher nennt das Freigeben

- **WHEN** der Start mit einem `QuotaExceededError` ablehnt
- **THEN** zeigt die Fehlerfläche „Der Gerätespeicher ist voll.“ und „Gib Speicher frei und lade die App neu.“

#### Scenario: Unbekannter Fehler bleibt deutsch

- **WHEN** der Start mit einem Fehler ohne bekannte Klasse ablehnt
- **THEN** zeigt die Fehlerfläche „Ein unerwarteter Fehler ist aufgetreten.“, und der rohe Fehlertext erscheint nur nach dem Öffnen von „Technische Details“

#### Scenario: Roher Fehlertext ist nie die Primärzeile

- **WHEN** die Fehlerfläche für einen Fehler mit englischer `error.message` gerendert wird
- **THEN** enthält die sichtbare Ursachenzeile keinen englischen Engine-Text, und `details` mit der Zusammenfassung „Technische Details“ enthält die Meldung als Textknoten

### Requirement: Statuszeile nennt keinen technischen Zustand

Die Statuszeile SHALL in allen Zuständen eine Aussage über die App machen, nicht über ihre Initialisierung: bereit „Offline-fähig“, offline „Offline – App funktioniert lokal weiter“, in Vorbereitung „Wird vorbereitet …“, nach gescheiterter Einrichtung „Offline-Modus konnte nicht eingerichtet werden.“. Sie SHALL `role="status"` mit `aria-live="polite"` behalten, als ein einziger Knoten über Renders und Screen-Wechsel hinweg bestehen und ihre Zustände ohne vollständigen Neuaufbau aktualisieren.

Der Vorbereitungszustand MUST zeitlich begrenzt sein. Eine abgelehnte Service-Worker-Registrierung oder eine abgelehnte `navigator.serviceWorker.ready`-Zusage SHALL sofort in den Fehlerzustand wechseln. Ohne aktive, installierende oder wartende Registrierung SHALL die Statuszeile nach 15 s in den Fehlerzustand wechseln. Existiert eine installierende oder wartende Registrierung, SHALL „Wird vorbereitet …“ bestehen bleiben und die Prüfung erneut angesetzt werden. Der Fehlerzustand SHALL den Hinweis „Die App funktioniert weiter, ist aber nicht offline verfügbar.“ und die Aktion „Erneut versuchen“ zeigen; die Aktion setzt die Statuszeile auf „Wird vorbereitet …“ zurück und startet die Registrierung erneut. Wird ein Worker aktiv, SHALL die Statuszeile wieder „Offline-fähig“ zeigen.

#### Scenario: Vorbereitung klingt nicht nach Technik

- **WHEN** die App online ist, aber der Service Worker noch nicht bereit ist
- **THEN** lautet der Status „Wird vorbereitet …“ und nicht „Initialisieren …“

#### Scenario: Offline-Zustand bleibt unverändert

- **WHEN** das Gerät offline geht
- **THEN** lautet der Status weiterhin „Offline – App funktioniert lokal weiter“ und wird ohne Voll-Render aktualisiert

#### Scenario: Abgelehnte Registrierung endet im Fehlerzustand

- **WHEN** die Service-Worker-Registrierung ablehnt
- **THEN** zeigt die Statuszeile „Offline-Modus konnte nicht eingerichtet werden.“, den Hinweis „Die App funktioniert weiter, ist aber nicht offline verfügbar.“ und „Erneut versuchen“, statt dauerhaft „Wird vorbereitet …“ zu zeigen

#### Scenario: Hängende Registrierung endet nach 15 s

- **WHEN** online keine Registrierung aktiv, installierend oder wartend ist und 15 s vergehen
- **THEN** wechselt die Statuszeile in den Fehlerzustand

#### Scenario: Laufende Installation bleibt in Vorbereitung

- **WHEN** nach 15 s eine installierende oder wartende Registrierung existiert
- **THEN** bleibt „Wird vorbereitet …“ stehen, und die Statuszeile meldet keinen Fehler

#### Scenario: Wiederholen versucht die Einrichtung erneut

- **WHEN** der Fehlerzustand sichtbar ist und „Erneut versuchen“ geklickt wird
- **THEN** zeigt die Statuszeile wieder „Wird vorbereitet …“, und die Registrierung wird erneut gestartet

#### Scenario: Aktiver Worker ersetzt den Fehlerzustand

- **WHEN** nach dem Fehlerzustand ein Worker aktiv wird
- **THEN** zeigt die Statuszeile „Offline-fähig“

### Requirement: Startgewicht folgt dem sichtbaren Bedarf

Der Setup-Screen SHALL ohne aktivierte Spracheingabe weder das ASR-/Vosk-Codebündel noch das Sprachmodell anfordern. Der Sprach-Stack SHALL erst geladen werden, wenn Spracheingabe aktiviert ist oder eine Session mit aktivierter Sprache startet. Aktivieren der Sprache SHALL den Stack laden und den Modell-Download weiterhin nur nach ausdrücklichem Wunsch starten. Das Vorwärmen des Stacks MUST die TTS-Ansage beim Session-Start nicht verzögern; die Ansage läuft vor dem Warten auf den Stack.

#### Scenario: Setup lädt kein Vosk

- **WHEN** die App mit deaktivierter Spracheingabe auf `/` geöffnet wird
- **THEN** entstehen keine Anfragen an das `vosk-browser`-Bündel und keine Anfrage an die Modell-Datei

#### Scenario: Aktivieren lädt den Stack

- **WHEN** der Nutzer die Spracheingabe in den Einstellungen aktiviert
- **THEN** wird der Sprach-Stack geladen, der Modell-Download startet nur nach Zustimmung, und der Fortschritt bleibt sichtbar

#### Scenario: Ansage bleibt in der Nutzer-Geste

- **WHEN** der Nutzer eine Session mit aktivierter Sprache startet
- **THEN** beginnt die Ziel-Ansage, bevor auf das Laden des Sprach-Stacks gewartet wird, und die Aufnahme startet danach

### Requirement: Boot-Fehler ist eine handlungsfähige Fläche

Der Boot-Watchdog SHALL den Ladezustand nach Ablauf der Wartezeit durch eine vollflächige Fehlerfläche ersetzen, nicht durch eine Statuszeile: eine Überschrift „Die App konnte nicht geladen werden.“, eine Ursachenzeile „Die App wurde nicht rechtzeitig geladen. Prüfe deine Verbindung und lade neu.“, ein Disclosure „Details“ mit Verbindungszustand und Versuchszahl sowie die primäre Aktion „Erneut laden“. Die Aktion MUST bei 320×568 und 390×844 vollständig sichtbar und im unteren Drittel der Fläche liegen.

Jeder Klick auf „Erneut laden“ SHALL einen Versuchszähler in `sessionStorage` erhöhen. Ab dem zweiten Fehlschlag SHALL die Ursachenzeile eskalieren: „Auch nach dem Neuladen wurde die App nicht geladen. Öffne sie mit Internetverbindung, damit sie sich speichern kann, und lade danach neu.“ Nach einem erfolgreichen Start (`wedge:booted`) SHALL der Zähler gelöscht sein.

Fehlerflächen SHALL ihre Aktion mindestens 16 px oberhalb des Home-Indikators halten. Dafür SHALL die Unterkante `calc(16px + var(--safe-bottom))` betragen, wobei `--safe-bottom` auf `env(safe-area-inset-bottom, 0px)` verweist. Das gilt für die Watchdog-Fläche und die Startfehler-Fläche aus `main.js` gleichermaßen.

#### Scenario: Watchdog wird zur Fehlerfläche

- **WHEN** das App-Modul nie rendert und die Wartezeit abläuft
- **THEN** zeigt `#boot` eine Überschrift „Die App konnte nicht geladen werden.“, die Ursachenzeile, „Details“ und den Button „Erneut laden“, und die Ladezeile „Wird geladen …“ ist verschwunden

#### Scenario: Aktion liegt bei 320 px im unteren Drittel

- **WHEN** die Watchdog-Fehlerfläche bei 320×568 gerendert wird
- **THEN** liegt die Oberkante des Buttons „Erneut laden“ unterhalb von 378 px und der Button ist vollständig im Viewport

#### Scenario: Zweiter Fehlschlag eskaliert

- **WHEN** die Watchdog-Fläche erscheint, der Nutzer „Erneut laden“ klickt und die App erneut nicht rendert
- **THEN** lautet die Ursachenzeile „Auch nach dem Neuladen wurde die App nicht geladen. Öffne sie mit Internetverbindung, damit sie sich speichern kann, und lade danach neu.“

#### Scenario: Erfolgreicher Start löscht den Versuchszähler

- **WHEN** die App nach einem oder mehreren Watchdog-Fehlschlägen erfolgreich rendert
- **THEN** ist der `sessionStorage`-Eintrag für die Versuchszahl entfernt, und ein späterer Fehlschlag beginnt wieder mit der Basiserklärung

#### Scenario: Safe-Area hält die Aktion frei

- **WHEN** `--safe-bottom` auf 34 px gesetzt ist und eine Fehlerfläche bei 390×844 gerendert wird
- **THEN** endet der Button „Erneut laden“ mindestens 50 px über der Viewport-Unterkante, auf der Watchdog- und auf der Startfehler-Fläche

### Requirement: Sync-Fehler ist ein ruhiger, schließbarer Hinweis

Ein reiner Sync-Fehler SHALL als Hinweis im 16-px-Raster erscheinen, nicht randlos über die volle Viewport-Breite. Er SHALL die neutrale Fläche mit `--warning`-Akzent verwenden; die Gefahr-Fläche bleibt Fehlern vorbehalten, die den Datenzugriff betreffen. Der Hinweis SHALL `role="alert"` tragen, die Meldung „Sync abgelehnt: Server-URL und Secret prüfen. Daten bleiben lokal.“ zeigen, den HTTP-Code nicht im Meldungstext führen und die Aktionen „Erneut synchronisieren“ sowie „Schließen“ anbieten. „Erneut synchronisieren“ SHALL einen Sync auslösen; „Schließen“ SHALL nur die aktuell angezeigte Meldung ausblenden. Ein neuer Sync-Fehler SHALL nach dem Schließen wieder erscheinen.

#### Scenario: Sync-Fehler sitzt im Raster und ist nicht rot

- **WHEN** ein Sync mit 401 ablehnt und der Setup-Screen gerendert wird
- **THEN** hat der Hinweis links und rechts mindestens 16 px Abstand zum Viewport-Rand und verwendet nicht die Gefahr-Hintergrundfarbe

#### Scenario: Meldung führt mit der Handlung

- **WHEN** der Sync-Hinweis erscheint
- **THEN** lautet sein Text „Sync abgelehnt: Server-URL und Secret prüfen. Daten bleiben lokal.“, und er enthält weder „401“ noch eine englische Fehlermeldung

#### Scenario: Schließen entfernt den Hinweis

- **WHEN** der Sync-Hinweis sichtbar ist und „Schließen“ geklickt wird
- **THEN** ist der Hinweis nicht mehr im DOM, und die übrige Seite bleibt unverändert

#### Scenario: Neuer Fehler erscheint nach dem Schließen wieder

- **WHEN** der Hinweis geschlossen wurde und ein weiterer Sync mit 401 ablehnt
- **THEN** erscheint der Hinweis erneut mit derselben Meldung

#### Scenario: Erneut synchronisieren startet einen Sync

- **WHEN** der Sync-Hinweis sichtbar ist und „Erneut synchronisieren“ geklickt wird
- **THEN** geht genau ein weiterer `POST /api/sync` an den konfigurierten Server

#### Scenario: Datenfehler bleibt eine Gefahr-Fläche

- **WHEN** ein Daten-/Ladefehler (nicht Sync) als Banner erscheint
- **THEN** behält der Banner die Gefahr-Hintergrundfarbe und wird nicht als Sync-Hinweis gestaltet

### Requirement: Live-Regionen melden nur echte Änderungen

Statuszeile und Fehlerbanner SHALL bei einem Render oder Screen-Wechsel ohne Zustandsänderung nicht neu erzeugt werden. Die Statuszeile MUST über Navigation hinweg derselbe DOM-Knoten bleiben; ihr Text SHALL nur geschrieben werden, wenn sich der Zustand ändert. Der Fehlerbanner SHALL bei unveränderter Meldung stehen bleiben und nicht ersetzt werden; `role="alert"` SHALL nur für eine neu eingefügte Meldung wirken. Eine unveränderte Statuszeile MUST bei einem Screen-Wechsel nicht erneut angesagt werden.

#### Scenario: Statuszeile überlebt den Screen-Wechsel

- **WHEN** die App vom Setup in die Einstellungen und zurück navigiert
- **THEN** ist `document.querySelector('.status-bar')` derselbe Knoten wie vor der Navigation

#### Scenario: Unveränderter Zustand wird nicht erneut angesagt

- **WHEN** die Statuszeile „Offline-fähig“ zeigt und ein Screen-Wechsel ohne Statusänderung gerendert wird
- **THEN** ändert sich der Textknoten der Statuszeile nicht

#### Scenario: Neuer Fehler wird angesagt

- **WHEN** ein neuer Sync-Fehler eintrifft
- **THEN** wird der Hinweis mit `role="alert"` neu in das DOM eingefügt

#### Scenario: Gleicher Fehler wird bei einem Render nicht erneut angesagt

- **WHEN** derselbe Sync-Fehler bereits angezeigt wird und ein unrelated Render läuft
- **THEN** bleibt derselbe Banner-Knoten im DOM, und es wird kein zweiter `role="alert"`-Knoten eingefügt
