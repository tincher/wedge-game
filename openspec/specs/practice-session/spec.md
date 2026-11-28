# Practice Session Specification

## Purpose

Führt den Nutzer durch eine Übungseinheit: Schläger, Range und Modus wählen, Ziel-Distanz per Sprachansage erhalten, das tatsächliche Ergebnis erfassen, bei Bedarf korrigieren und die Session beenden – vollständig offline.

## Requirements

### Requirement: Session-Setup

Beim Öffnen der App SHALL der Nutzer einen Schläger auswählen, die Distanz-Range bestätigen oder anpassen (vorbefüllt aus der Schläger-Konfiguration), den Modus Carry oder Total wählen (Default: Carry) und die Fehlschlag-Schwelle für diese Session bestätigen oder anpassen. Die Schwelle wird aus den Einstellungen vorbefüllt (Modus und Wert); ein absoluter Wert wird in die Einheit der Session umgerechnet. Danach beginnt die Session. Die Session SHALL Schwellen-Modus, -Wert und -Einheit dauerhaft bei sich speichern; nach dem Start sind sie unveränderlich. Eine nachträgliche Anpassung der Schwelle in der Session-Zusammenfassung ist nicht vorgesehen.

#### Scenario: Session mit Standardwerten starten

- **WHEN** der Nutzer einen Schläger auswählt und ohne Änderungen bestätigt
- **THEN** startet die Session mit der konfigurierten Range des Schlägers, dem Modus Carry und der in den Einstellungen konfigurierten Fehlschlag-Schwelle

#### Scenario: Range nur für diese Session anpassen

- **WHEN** der Nutzer im Setup die Range-Werte ändert, bevor er die Session startet
- **THEN** verwendet die Session die angepasste Range, ohne die gespeicherte Schläger-Konfiguration zu verändern

#### Scenario: Schwelle nur für diese Session anpassen

- **WHEN** der Nutzer im Setup den Schwellen-Modus oder -Wert ändert, bevor er die Session startet
- **THEN** verwendet die Session die angepasste Schwelle, ohne die gespeicherten Einstellungen zu verändern

#### Scenario: Schwelle wird Teil der Session

- **WHEN** eine Session mit angepasster Schwelle gestartet und später erneut geöffnet wird
- **THEN** ist die beim Start gewählte Schwelle (Modus, Wert, Einheit) unverändert mit der Session gespeichert

#### Scenario: Absolute Schwelle folgt der Session-Einheit

- **WHEN** der Default 5 m beträgt und eine Session in der Einheit Yards gestartet wird
- **THEN** wird der absolute Schwellenwert für diese Session in Yards gespeichert (exakte Umrechnung, keine Rundung des gespeicherten Werts)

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
