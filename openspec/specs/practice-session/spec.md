# Practice Session Specification

## Purpose

Führt den Nutzer durch eine Übungseinheit: Schläger, Range und Modus wählen, Ziel-Distanz per Sprachansage erhalten, das tatsächliche Ergebnis erfassen, bei Bedarf korrigieren und die Session beenden – vollständig offline.

## Requirements

### Requirement: Session-Setup

Beim Öffnen der App SHALL der Nutzer eine Pre-Shot-Karte sehen, die die startende Session in einem Blick zusammenfasst: Schläger, aktive Range in der Anzeige-Einheit als Display-Zahl, Modus Carry oder Total und die Toleranz. Die Karte SHALL genau eine primäre Aktion am unteren Ende der Spalte führen, die die Session startet; sie MUST ohne Scrollen erreichbar sein, solange die Karte vollständig sichtbar ist, und SHALL `env(safe-area-inset-bottom)` berücksichtigen.

Die Karte SHALL mit den Werten der zuletzt abgeschlossenen Session vorbelegt sein (Schläger, Range, Modus, Toleranz) und diese Herkunft sichtbar ausweisen (z. B. „Wie letzte Session“). Existiert keine abgeschlossene Session, SHALL der zuletzt benutzte Schläger vorbelegt werden, ersatzweise der erste konfigurierte Schläger, jeweils mit seiner gespeicherten Range und dem Modus Carry. Ein Tipp auf die primäre Aktion SHALL die angezeigte Session starten, ohne weiteren Bestätigungsschritt.

Schläger, Range, Modus und Toleranz SHALL über benannte Änderungswege erreichbar sein („Schläger ändern“, „Range anpassen“, Segmentauswahl, „Toleranz ändern“). Die Range-Felder SHALL erst nach dem Öffnen von „Range anpassen“ sichtbar sein und mit der Range des gewählten Schlägers vorbelegt werden; eine geänderte Range SHALL als „angepasst“ markiert, mit „zurücksetzen“ auf die gespeicherte Schläger-Range rückführbar und ausdrücklich als nur für diese Session gültig gekennzeichnet sein. Die Toleranz SHALL als read-only Zeile mit Wert und Einheit erscheinen; ihre Felder (Modus und Wert) werden erst über „ändern“ eingeblendet.

Die Toleranz wird aus den Einstellungen vorbefüllt; ein absoluter Wert wird für die Session exakt in die Anzeige-Einheit umgerechnet und mit höchstens einer Nachkommastelle angezeigt, sodass die angezeigte Zahl dem gespeicherten Session-Wert entspricht. Ein Wechsel des Toleranz-Modus SHALL den Wert ausdrücklich umrechnen oder das Feld leeren; er MUST die Ziffer nicht stillschweigend mit neuer Bedeutung versehen. Die Session SHALL Toleranz-Modus, -Wert und -Einheit dauerhaft bei sich speichern; nach dem Start sind sie unveränderlich. Eine nachträgliche Anpassung der Toleranz in der Session-Zusammenfassung ist nicht vorgesehen.

Beim Start SHALL die primäre Aktion in einen sichtbaren Startzustand wechseln (deaktiviert, `aria-busy`, Beschriftung „Startet …“), bis die Session angelegt und die erste Ziel-Distanz angesagt ist. Ein zweiter Tipp währenddessen MUST keine zweite Session anlegen.

#### Scenario: Session mit Standardwerten starten

- **WHEN** der Nutzer das Setup öffnet und ohne Änderungen die primäre Aktion tippt
- **THEN** startet die Session mit der vorbelegten Range, dem Modus Carry und der in den Einstellungen konfigurierten Toleranz

#### Scenario: Ein-Tipp-Start mit den Werten der letzten Session

- **WHEN** eine abgeschlossene Session mit Schläger „Eisen 7“, Range 130–145 yd, Modus Carry und Toleranz 5 yd existiert und der Nutzer das Setup öffnet
- **THEN** zeigt die Karte „Eisen 7“, „130–145 yd“, „Carry“, „Toleranz ±5 yd“ und „Wie letzte Session“, und ein Tipp auf „Session starten“ startet genau diese Session

#### Scenario: Erster Start ohne Historie

- **WHEN** kein Schläger konfiguriert ist
- **THEN** zeigt die Karte keine deaktivierte Session-Aktion, sondern die primäre Aktion „Ersten Schläger anlegen“, die `#/einstellungen/schlaeger` öffnet, sowie einen Satz, der den Grund nennt

#### Scenario: Vorbelegung ohne abgeschlossene Session

- **WHEN** Schläger konfiguriert sind, aber keine abgeschlossene Session existiert
- **THEN** ist der erste konfigurierte Schläger mit seiner gespeicherten Range und dem Modus Carry vorbelegt, und die Karte weist keine Herkunft „Wie letzte Session“ aus

#### Scenario: Range nur für diese Session anpassen

- **WHEN** der Nutzer „Range anpassen“ öffnet, Min/Max ändert und die Session startet
- **THEN** verwendet die Session die angepasste Range, die Karte zeigt „angepasst · zurücksetzen“, und die gespeicherte Schläger-Konfiguration bleibt unverändert

#### Scenario: Angepasste Range zurücksetzen

- **WHEN** der Nutzer eine angepasste Range mit „zurücksetzen“ zurückführt
- **THEN** zeigen Min/Max und Karte wieder die gespeicherte Range des Schlägers, und „angepasst“ verschwindet

#### Scenario: Schwelle nur für diese Session anpassen

- **WHEN** der Nutzer „Toleranz ändern“ öffnet, Modus oder Wert ändert und die Session startet
- **THEN** verwendet die Session die angepasste Toleranz, ohne die gespeicherten Einstellungen zu verändern

#### Scenario: Angezeigter Toleranz-Default entspricht dem gespeicherten Wert

- **WHEN** die Einstellungen 5 m speichern und die Anzeige-Einheit Yards ist
- **THEN** zeigt die Toleranzzeile den exakt umgerechneten Wert mit höchstens einer Nachkommastelle (5,5 yd), und die gestartete Session speichert genau diesen Wert – nicht die gerundete Anzeige 5 yd

#### Scenario: Moduswechsel deutet den Wert nicht um

- **WHEN** die Toleranz absolut 5 yd ist und der Nutzer den Modus auf prozentual wechselt
- **THEN** wird der Wert ausdrücklich umgerechnet oder das Feld geleert, und die Ziffer 5 erscheint nicht unverändert als „5 %“

#### Scenario: Schwelle wird Teil der Session

- **WHEN** eine Session mit angepasster Toleranz gestartet und später erneut geöffnet wird
- **THEN** ist die beim Start gewählte Toleranz (Modus, Wert, Einheit) unverändert mit der Session gespeichert

#### Scenario: Absolute Schwelle folgt der Session-Einheit

- **WHEN** der Default 5 m beträgt und eine Session in der Einheit Yards gestartet wird
- **THEN** wird die absolute Toleranz für diese Session in Yards gespeichert (exakte Umrechnung, keine Rundung des gespeicherten Werts)

#### Scenario: Start ist gegen Doppeltipp geschützt

- **WHEN** der Nutzer „Session starten“ tippt, während die Ziel-Ansage noch läuft
- **THEN** ist die Aktion deaktiviert und mit `aria-busy` markiert, und es entsteht genau eine Session

### Requirement: Ziel-Auswahl und -Ansage

Die App SHALL die Ziel-Distanz gleichverteilt zufällig (uniform random) als ganze Zahl aus der aktiven Range ziehen, sofern kein adaptives Modell aktiv ist (vgl. Capability `model-guided-targets`). Die Ansage erfolgt per Sprachausgabe (TTS) auf Deutsch und zusätzlich visuell.

#### Scenario: Ziel-Distanz liegt in der Range

- **WHEN** die App eine Ziel-Distanz aus der Range 60–110 ansagt
- **THEN** liegt die angesagte Zahl zwischen 60 und 110 (einschließlich) und wird visuell angezeigt und per TTS angesagt

#### Scenario: TTS nicht verfügbar

- **WHEN** die Sprachausgabe auf dem Gerät fehlschlägt oder nicht verfügbar ist
- **THEN** zeigt die App die Ziel-Distanz weiterhin visuell an und der Spielflow bleibt vollständig nutzbar

### Requirement: Ergebniserfassung mit Bestätigung

Die App SHALL die Eingabe der tatsächlichen Distanz über eine numerische Eingabe ermöglichen. Zusätzlich SHALL die App während der gesamten Session kontinuierlich auf gesprochene Distanzen hören. Nach Erkennung eines Werts oder nach einer manuellen Eingabe wartet die App 3 Sekunden auf eine Korrektur; bei Stille wird der Schlag mit Ziel-Distanz, Ist-Distanz, Einheit, Modus und Zeitpunkt automatisch gespeichert.

#### Scenario: Eingabe bestätigen speichert den Schlag

- **WHEN** die App das Ziel 80 ansagt, der Nutzer "dreiundsiebzig" sagt und 3 Sekunden still bleibt
- **THEN** wird der Schlag mit Ziel-Distanz 80 und Ist-Distanz 73 gespeichert

#### Scenario: Eingabe korrigieren verwirft den Entwurf

- **WHEN** die App den Wert 73 angesagt hat und der Nutzer während der Korrektur-Phase auf "Korrigieren" tippt
- **THEN** wird der aktuelle Entwurf verworfen und eine neue Eingabe ist möglich

#### Scenario: Manuelle Eingabe speichert Schlag

- **WHEN** der Nutzer im Ergebnis-Schritt 73 über das Numpad eingibt und 3 Sekunden keine weitere Eingabe erfolgt
- **THEN** wird der Schlag mit Ist-Distanz 73 gespeichert

### Requirement: Fortlaufender Spielflow

Nach dem Speichern eines Schlags SHALL die App unmittelbar die nächste Ziel-Distanz ansagen und die Spracherkennung fortsetzen, ohne dass Schläger, Range oder Modus erneut gewählt oder ein Button gedrückt werden muss.

#### Scenario: Nächster Schlag in derselben Session

- **WHEN** ein Schlag durch Auto-Bestätigung gespeichert wurde
- **THEN** sagt die App eine neue Ziel-Distanz an und das Mikrofon bleibt aktiv

### Requirement: Automatischer Wechsel in den Eingabe-Modus

Nach der Ansage einer Ziel-Distanz SHALL die App automatisch in den Ergebnis-Erfassungs-Modus wechseln und die Spracherkennung aktivieren. Der "Eingeben"-Button bleibt als manuelle Alternative sichtbar.

#### Scenario: Ziel-Ansage aktiviert Eingabe-Modus

- **WHEN** die App eine neue Ziel-Distanz angesagt hat
- **THEN** ist die Spracherkennung aktiv und der Nutzer kann sofort eine Distanz sprechen

#### Scenario: Manuelle Eingabe über "Eingeben"-Button

- **WHEN** der Nutzer nach einer Ziel-Ansage den "Eingeben"-Button tippt
- **THEN** zeigt die App das Numpad an und die Spracherkennung läuft parallel

### Requirement: Session jederzeit über Button beenden

Die App SHALL in jedem Zustand der laufenden Session einen „Beenden“-Button anbieten, über den der Nutzer die Session abschließen kann. Der Button SHALL im Kopf der Session rechts als sekundäre Aktion mit mindestens 44 px Trefferfläche stehen und MUST NOT im unteren Aktionsblock der Schlag-Schleife liegen, damit ein Tipp auf die primäre Aktion („Weiter“, „Bestätigen“) die Session nicht beenden kann. Die Trefferzahl SHALL im Kopf sichtbar bleiben. Beim Beenden wird die laufende Aufnahme gestoppt.

#### Scenario: Beenden während Spracherkennung

- **WHEN** der Nutzer während der Korrektur-Phase „Beenden“ tippt
- **THEN** wird der aktuelle Entwurf verworfen, die Aufnahme gestoppt und die Session beendet

#### Scenario: Beenden im Eingabemodus

- **WHEN** die Session im Eingabemodus (`awaiting-result`) ist
- **THEN** steht `#end-session` im Kopf oben rechts, „Weiter“ ist die primäre Aktion am unteren Ende, und „Beenden“ ist nicht Teil des unteren Aktionsblocks

#### Scenario: Fehlgriff auf der primären Aktion beendet nichts

- **WHEN** der Nutzer im Eingabemodus die primäre Aktion „Weiter“ tippt
- **THEN** wechselt die Session in den Bestätigungs-Countdown und bleibt geöffnet

#### Scenario: Beenden im Countdown

- **WHEN** der Nutzer während des Bestätigungs-Countdowns „Beenden“ im Kopf tippt
- **THEN** wird die Session beendet und die Zusammenfassung angezeigt

#### Scenario: Kopf-Aktion ist ausreichend groß

- **WHEN** der Test die laufende Session bei 390×844 öffnet
- **THEN** ist `#end-session` mindestens 44 px hoch, liegt vollständig im Kopf und ist vom unteren Aktionsblock getrennt

### Requirement: Session beenden

Die App SHALL das Beenden der laufenden Session ermöglichen und dabei den Endzeitpunkt speichern. Nach dem Beenden wird die Zusammenfassung gemäß Capability `session-stats` angezeigt.

#### Scenario: Session ordentlich beenden

- **WHEN** der Nutzer "Session beenden" wählt
- **THEN** wird die Session mit Endzeitpunkt abgeschlossen und die Session-Statistik angezeigt

### Requirement: Verwaiste Sessions werden nach 24 Stunden geschlossen

Die App SHALL beim Start und vor jedem Laden der Sessions-Übersicht jede Session ohne `endedAt` schließen, deren letzte Aktivität mehr als 24 Stunden zurückliegt. Letzte Aktivität ist der späteste `createdAt` ihrer Schläge, ersatzweise `startedAt`. `endedAt` SHALL genau dieser Zeitpunkt sein, nicht der Zeitpunkt des App-Starts, damit die Historie den tatsächlichen Zeitraum zeigt. Jüngere offene Sessions SHALL unverändert bleiben und per Reload oder Deep-Link fortsetzbar sein. Das Schließen MUST lokal ohne Netzwerk erfolgen und die Session wie eine regulär beendete behandeln: `syncStatus` wird `pending`, Statistik, Export und Kennzahlen verhalten sich unverändert. Sessions ohne verwertbaren Zeitstempel SHALL unangetastet bleiben; Schläge ohne gültiges `createdAt` werden ignoriert. Ein Deep-Link auf `#/session/<id>` einer so geschlossenen Session SHALL auf ihre Zusammenfassung umleiten.

#### Scenario: Alte Session wird zum Zeitpunkt der letzten Aktivität geschlossen

- **WHEN** eine offene Session seit 25 Stunden keinen Schlag mehr hat und die App startet
- **THEN** wird `endedAt` auf den Zeitpunkt des letzten Schlags gesetzt, die Session zählt als abgeschlossen und erscheint in der Sessions-Liste wie eine regulär beendete Session

#### Scenario: Alte Session ohne Schläge nutzt den Startzeitpunkt

- **WHEN** eine offene Session ohne Schläge vor 25 Stunden gestartet wurde
- **THEN** wird `endedAt` auf `startedAt` gesetzt und die Session als leere abgeschlossene Session geführt

#### Scenario: Junge offene Session bleibt offen

- **WHEN** eine offene Session ihre letzte Aktivität vor 23 Stunden hatte
- **THEN** bleibt `endedAt` leer, die Session zählt nicht in den Verlaufs-Kennzahlen und ein Reload oder Deep-Link setzt sie fort

#### Scenario: Ungültige Zeitstempel bleiben unangetastet

- **WHEN** eine offene Session weder ein gültiges `startedAt` noch einen Schlag mit gültigem `createdAt` besitzt
- **THEN** bleibt sie offen und wird nicht automatisch geschlossen

#### Scenario: Schließen funktioniert offline

- **WHEN** die App im Flugmodus startet und eine verwaiste Session existiert
- **THEN** wird sie lokal geschlossen, und der nächste Sync überträgt sie mit gesetztem `endedAt`

#### Scenario: Geschlossene Session ist nicht mehr fortsetzbar

- **WHEN** der Test `#/session/<id>` einer automatisch geschlossenen Session öffnet
- **THEN** zeigt die App `#/statistik/<id>` statt einer laufenden Session

### Requirement: Vollständiger Offline-Betrieb

Der gesamte Spielflow (Setup, Ansage, Erfassung, Beenden) MUST ohne Netzwerkverbindung funktionieren, sobald die App einmal geladen und vom Service-Worker gecacht wurde. Für iOS/Safari ist dafür ein sicherer Kontext (HTTPS) erforderlich, damit der Service-Worker überhaupt registriert wird. Der Service-Worker SHALL mit `updateViaCache: 'none'` registriert werden, damit iOS `sw.js` bei Update-Checks nicht aus dem HTTP-Cache bezieht.

#### Scenario: Spielen im Flugmodus

- **WHEN** das Gerät im Flugmodus ist und der Nutzer eine komplette Session durchspielt
- **THEN** werden alle Schläge lokal gespeichert und keine Funktion ist eingeschränkt

#### Scenario: iOS erfordert HTTPS für Service-Worker

- **WHEN** die App auf einem iPhone über HTTP (nicht localhost) geöffnet wird
- **THEN** registriert Safari keinen Service-Worker und der Offline-Betrieb steht nicht zur Verfügung

### Requirement: Kaltstart der Home-Screen-PWA im Flugmodus nach Neustart

Die App-Shell (HTML, JS-Bundle, CSS, Manifest, Icons) MUST beim Kaltstart der installierten iPhone-PWA vollständig aus dem Service-Worker-Precache geladen werden – auch wenn die App zuvor aus dem Task-Manager entfernt und das Gerät neu gestartet wurde und keine Netzwerkverbindung besteht. Der Service Worker SHALL dazu als einzelne, importScripts-freie Datei ausgeliefert werden (iOS cached importScripts in PWAs nicht zuverlässig), und die Start-URL (`/`) SHALL explizit in der Precache-Liste enthalten sein.

#### Scenario: Flugmodus nach App-Kill und Gerät-Neustart

- **WHEN** die PWA einmal geladen und vom Service-Worker gecacht wurde, die App danach komplett beendet und das iPhone neu gestartet wurde, und das Gerät anschließend im Flugmodus ist
- **THEN** lädt die App beim Öffnen über den Home-Bildschirm die App-Shell aus dem Precache und der Spielflow ist uneingeschränkt nutzbar

#### Scenario: Service-Worker-Datei ohne externe Importe

- **WHEN** `dist/sw.js` nach dem Build inspiziert wird
- **THEN** enthält die Datei kein `importScripts` und lädt die Workbox-Runtime inline (`inlineWorkboxRuntime: true`)

#### Scenario: Start-URL im Precache

- **WHEN** der generierte Service Worker die Precache-Liste enthält
- **THEN** ist sowohl `index.html` als auch `/` (die `start_url` aus dem Manifest) als Precache-Eintrag vorhanden

### Requirement: Gültige Eingaben vor dem Start

Die Karte SHALL Min/Max und Toleranz vor dem Start validieren und Fehler inline an der betroffenen Zeile zeigen: deutscher Text, `aria-invalid` am Feld, Fokus im Feld, und die primäre Aktion bleibt gesperrt, bis der Fehler behoben ist. `window.alert` MUST NOT zur Validierung verwendet werden. Die Range MUST ganzzahlig und `Min < Max` sein; beide Werte MUST größer als 0 sein. Ist Spracheingabe aktiv, MUST die Range innerhalb von 1–250 liegen (die Grammatik der Spracherkennung kennt nur diese Zahlen); ist sie aus, gilt 1–999. Die absolute Toleranz MUST eine ganze Zahl größer als 0 sein, die prozentuale eine Dezimalzahl größer als 0. Ein Dezimalkomma SHALL als Dezimaltrennzeichen akzeptiert oder mit Fehler abgewiesen werden; es MUST NOT stillschweigend entfernt werden („12,5“ darf nicht zu 125 werden). Ein nicht erreichbarer Grund für eine gesperrte Aktion SHALL über `aria-describedby` mit der Aktion verknüpft sein.

#### Scenario: Ungültige Range zeigt Inline-Fehler

- **WHEN** der Nutzer Min 200 und Max 150 eingibt und „Session starten“ tippt
- **THEN** erscheint ein Fehlertext unter der Range-Zeile, beide Felder sind als ungültig markiert, der Fokus steht im betroffenen Feld, und es startet keine Session

#### Scenario: Range über 250 bei aktiver Sprache

- **WHEN** Spracheingabe aktiv ist und der Nutzer Max 300 eingibt
- **THEN** zeigt die Karte einen Fehler, der die Obergrenze 250 nennt, und der Start bleibt gesperrt

#### Scenario: Dezimalkomma wird nicht stillschweigend entfernt

- **WHEN** der Nutzer im prozentualen Toleranzfeld „12,5“ eingibt
- **THEN** wird der Wert als 12,5 übernommen oder mit einem Inline-Fehler abgewiesen, nie als 125 gespeichert

### Requirement: Setup-Zustand ist für Hilfstechnologie zugänglich

Die Karte SHALL ihre Einheiten programmatisch mit den zugehörigen Feldern verknüpfen (Range-Einheit mit Min/Max, Toleranz-Einheit mit dem Toleranzwert), sodass Screenreader „Min, 120 Yards“ statt „Min“ lesen. Die read-only Toleranzzeile SHALL als Text mit zugänglichem Namen verfügbar sein, und „ändern“ SHALL ein benannter Button sein, der die Felder einblendet und den Fokus in das erste Feld setzt. Die Segmentauswahl für Carry/Total SHALL als Radiogruppe mit zugänglichem Gruppennamen und genau einem ausgewählten Zustand erscheinen, und jede Option SHALL eine Trefferfläche von mindestens 44 px Höhe haben.

#### Scenario: Einheiten werden mitgelesen

- **WHEN** ein Screenreader das Setup mit Anzeige-Einheit Yards liest
- **THEN** nennt er die Range-Felder mit der Einheit Yards und den Toleranzwert mit seiner Einheit

#### Scenario: Segmentauswahl ist bedienbar

- **WHEN** der Nutzer die Carry/Total-Auswahl per Tastatur oder Screenreader bedient
- **THEN** ist genau eine Option ausgewählt, die Gruppe trägt den Namen „Modus“, und jede Option ist mindestens 44 px hoch
