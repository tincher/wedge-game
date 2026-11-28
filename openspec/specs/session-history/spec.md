# Session History Specification

## Purpose

Übersicht über alle bisherigen Sessions, damit der Nutzer nachträglich auf den Rückblick (Statistik und Schläge) jeder Session zugreifen kann – auch lange nach dem Beenden.

## Requirements

### Requirement: Sessions-Übersicht

Die App SHALL eine Übersicht aller lokal gespeicherten Sessions anzeigen. Jeder Eintrag zeigt Startzeitpunkt, Schlägername, Modus (Carry/Total) und die Range der Session. Eine abgeschlossene Session (`endedAt` gesetzt) zeigt zusätzlich ihr Ergebnis: `X von Y in Schwelle` (X = Schläge innerhalb der session-eigenen Schwelle, Y = bewertbare Schläge) oder `N Schlag/Schläge · ohne Schwelle`, wenn keine bewertbaren Schläge existieren; eine abgeschlossene Session ohne Schläge zeigt `keine Schläge`. Eine offene Session (`endedAt == null`) zeigt `Läuft · N Schlag/Schläge` und darf nicht als abgeschlossen erscheinen; die Einzahl lautet `1 Schlag`, die Mehrzahl `N Schläge`. Die Liste ist standardmäßig nach Startzeitpunkt absteigend sortiert und nach lokalem Kalendertag gruppiert: `Heute`, `Gestern`, `Diese Woche`, `Älter`. Ein Segment-Control mit den Optionen `Neueste` und `Schläger` wechselt die Gruppierung; `Schläger` gruppiert nach Schlägername, sortiert die Gruppen nach ihrer jeweils neuesten Session absteigend und die Zeilen innerhalb einer Gruppe neueste zuerst. `Neueste` ist beim Öffnen aktiv; die Wahl wird nicht persistiert. Bei ausgeschaltetem Sync oder Speichermodus "local first" sind das alle bisherigen Sessions; im Modus "minimal local" können synced Sessions jenseits der Aufbewahrungsfrist nach erfolgreichem Server-Kontakt lokal entfernt werden (Capability `shot-sync`) und erscheinen dann nicht mehr in der Übersicht. Die Ergebnis-, Gruppen- und Sortiertexte MUST vollständig lokal ohne Netzwerk berechnet werden.

#### Scenario: Übersicht listet alle Sessions

- **WHEN** der Nutzer die Sessions-Übersicht öffnet und 3 abgeschlossene Sessions existieren
- **THEN** werden alle 3 Sessions angezeigt, nach Startzeitpunkt absteigend sortiert, jeweils mit Datum, Schläger, Modus, Range und ihrem Ergebnis `X von Y in Schwelle`

#### Scenario: Ergebnis pro abgeschlossener Session

- **WHEN** eine abgeschlossene Session 8 von 10 bewertbaren Schlägen innerhalb der Schwelle hat und eine andere abgeschlossene Session ohne gültige Schwelle 3 Schläge besitzt
- **THEN** zeigt die erste Zeile `8 von 10 in Schwelle` und die zweite `3 Schläge · ohne Schwelle`

#### Scenario: Offene Session bleibt sichtbar und markiert

- **WHEN** eine frische offene Session mit 2 Schlägen und eine abgeschlossene Session existieren
- **THEN** zeigt die offene Zeile `Läuft · 2 Schläge` und die abgeschlossene Zeile ihr Ergebnis; beide bleiben in derselben Übersicht sichtbar

#### Scenario: Gruppierung Neueste

- **WHEN** Sessions aus heute, gestern, dieser Woche und älter existieren und der Hub geöffnet wird
- **THEN** ist `Neueste` aktiv und die Liste zeigt die Gruppen `Heute`, `Gestern`, `Diese Woche`, `Älter` in dieser Reihenfolge, innerhalb jeder Gruppe neueste zuerst

#### Scenario: Sortierung Schläger

- **WHEN** der Nutzer im Segment-Control `Schläger` wählt
- **THEN** gruppiert die Liste nach Schlägername, die Gruppe mit der neuesten Session steht oben, und innerhalb jeder Gruppe bleibt die Reihenfolge neueste zuerst

#### Scenario: Keine Sessions vorhanden

- **WHEN** der Nutzer die Sessions-Übersicht öffnet und noch keine Session gespeichert wurde
- **THEN** erscheint der Lehr-Leerzustand gemäß Requirement `Leerzustand mit nächstem Schritt` statt einer Liste

#### Scenario: Aufbewahrung entfernt alte synced Sessions

- **WHEN** der Speichermodus "minimal local" ist und eine synced Session nach erfolgreichem Server-Kontakt jenseits der Frist liegt
- **THEN** erscheint diese Session nicht mehr in der Übersicht; alle übrigen Sessions bleiben unverändert sichtbar

### Requirement: Kennzahlen im Verlauf

Die Sessions-Übersicht SHALL oberhalb der Liste eine Kennzahlenzeile mit drei Karten zeigen, sobald mindestens eine abgeschlossene Session (`endedAt` gesetzt) existiert:

| Karte | Wert | Regel |
| --- | --- | --- |
| Abgeschlossen | Anzahl | abgeschlossene Sessions |
| Schläge | Summe | Schläge dieser abgeschlossenen Sessions |
| Trefferquote | Prozent | gewichteter Anteil der Schläge innerhalb der Schwelle ihrer eigenen Session |

Die Karte `Trefferquote` SHALL unter dem Prozentwert die Basis als `X von Y Schlag/Schlägen` (X = Schläge innerhalb, Y = bewertbare Schläge) und die Schwelle als `± <Wert> <Einheit>` zeigen, wenn alle bewertbaren abgeschlossenen Sessions dieselbe Schwelle (Modus, Wert und Einheit) verwenden; verwenden sie unterschiedliche Schwellen, SHALL sie `Schwellen je Session` zeigen. Ohne bewertbare Schläge SHALL der Wert `–` und die Basis `keine bewertbaren Schläge` sein. Jeder Schlag MUST gegen die unveränderliche Schwelle seiner Session (`toleranceMode`, `tolerance`, `toleranceUnit`) geprüft werden, nie gegen die aktuelle Einstellung. Die Quote SHALL über alle bewertbaren Schläge gewichtet sein (`round(innerhalb / bewertbar × 100)`), nicht als Mittel der Session-Prozente. Sessions ohne gültige Schwelle (Altdaten) SHALL bei `Abgeschlossen` und `Schläge` mitzählen, aber nicht in die Quote eingehen; nur wenn solche Schläge existieren, SHALL unter den Karten der leise Hinweis `Altdaten ohne Schwelle zählen nur bei den Schlägen.` erscheinen. Eine Ø-Abweichung über Sessions hinweg MUST NOT angezeigt werden, weil sie Schläger, Ziele und Einheiten mischt. Existieren mindestens eine abgeschlossene und mindestens eine offene Session, SHALL oberhalb der Karten die Zeile `N abgeschlossen · M offen` stehen; die Karten selbst zählen ausschließlich abgeschlossene Sessions. Ohne abgeschlossene Session SHALL keine Kennzahlenzeile erscheinen; offene Sessions bleiben über Markierung und Banner sichtbar. Die drei Werte SHALL bei 390 px normaler Textgröße auf einer Grundlinie (±1 px) stehen, tabellarische Ziffern nutzen und innerhalb des 16-px-Rinnenabstands bleiben. Alle Werte MUST lokal ohne Netzwerk berechnet werden.

#### Scenario: Zwei abgeschlossene Sessions ergeben die Kennzahlen

- **WHEN** der Nutzer zwei abgeschlossene Sessions mit je einem Schlag innerhalb der jeweiligen Schwelle von 5 yd hat und die Sessions-Übersicht öffnet
- **THEN** zeigen die Karten `Abgeschlossen` 2, `Schläge` 2 und `Trefferquote` 100 %, darunter die Basis `2 von 2 Schlägen` und die Schwelle `± 5 yd`

#### Scenario: Offene Sessions zählen nicht

- **WHEN** eine Session noch kein `endedAt` hat (jünger als 24 Stunden) und der Nutzer die Sessions-Übersicht öffnet
- **THEN** fehlt diese Session in `Abgeschlossen`, `Schläge` und `Trefferquote`, erscheint aber weiterhin als Live-Zeile in der Liste, und über den Karten steht `N abgeschlossen · 1 offen`

#### Scenario: Basis und Schwelle stehen in der Trefferquote

- **WHEN** abgeschlossene Sessions mit derselben Schwelle 15 bewertbare Schläge und 13 Treffer haben
- **THEN** zeigt die Karte `Trefferquote` `87 %`, die Basis `13 von 15 Schlägen` und die Schwelle `± 5,5 yd`

#### Scenario: Abweichende Schwellen werden nicht zu einer Zahl

- **WHEN** die bewertbaren abgeschlossenen Sessions unterschiedliche Schwellen (Modus, Wert oder Einheit) verwenden
- **THEN** zeigt die Karte `Trefferquote` statt eines einzelnen Schwellenwerts `Schwellen je Session`

#### Scenario: Altdaten ohne Schwelle zählen nur bei den Schlägen

- **WHEN** eine abgeschlossene Session keine gültige Schwelle besitzt und Schläge enthält
- **THEN** erhöhen ihre Schläge `Abgeschlossen` und `Schläge`, nicht aber die Trefferquote, und unter den Karten steht `Altdaten ohne Schwelle zählen nur bei den Schlägen.`

#### Scenario: Keine abgeschlossene Session

- **WHEN** nur offene Sessions oder gar keine Session existiert
- **THEN** erscheint keine Kennzahlenzeile; eine offene Session bleibt über Banner und Live-Zeile sichtbar, ohne Kennzahlen zu erzeugen

#### Scenario: Keine bewertbaren Schläge

- **WHEN** abgeschlossene Sessions existieren, aber keine Schläge mit gültiger Schwelle
- **THEN** zeigt die Karte `Trefferquote` `–` und die Basis `keine bewertbaren Schläge` statt `0 %`

#### Scenario: Kennzahlen funktionieren offline

- **WHEN** das Gerät im Flugmodus ist und der Nutzer die Sessions-Übersicht öffnet
- **THEN** werden Kennzahlen, Basis, Schwelle und Liste ausschließlich aus den lokal gespeicherten Daten berechnet

#### Scenario: Kennzahlen folgen einer Schlag-Korrektur

- **WHEN** der Nutzer in der Zusammenfassung einen Schlag löscht oder korrigiert und mit dem Chevron in die Sessions-Übersicht zurückgeht
- **THEN** zeigen die Karten die aktualisierte Schlagzahl, Basis und Trefferquote derselben Datenbank

### Requirement: Navigation zur Übersicht

Die Sessions-Übersicht SHALL sowohl vom Session-Setup (Startseite) als auch von der Session-Zusammenfassung aus erreichbar sein. Der Kopf SHALL dem Einstellungs-Muster folgen: ein 44×44-px-Zurück-Chevron (`←`, zugänglicher Name „Zurück“) links, ein zentrierter, einzeiliger Titel „Deine Sessions“ und eine Kopfzeile von 57 px (±1 px). Der Chevron SHALL zum Setup zurückführen, ohne einen neuen History-Eintrag anzulegen. Im Fuß SHALL „Neue Session“ die einzige primäre Aktion bleiben; darunter SHALL „Einstellungen“ als sekundäre Aktion die Einstellungen öffnen.

#### Scenario: Öffnen vom Setup

- **WHEN** der Nutzer im Setup auf „Sessions“ tippt
- **THEN** wird die Sessions-Übersicht angezeigt

#### Scenario: Öffnen von der Zusammenfassung

- **WHEN** der Nutzer in der Session-Zusammenfassung den Zurück-Chevron tippt
- **THEN** wird die Sessions-Übersicht angezeigt

#### Scenario: Zurück zum Setup

- **WHEN** der Nutzer die Sessions-Übersicht vom Setup öffnet und den Zurück-Chevron tippt
- **THEN** ist wieder das Setup sichtbar und die History-Länge unverändert

#### Scenario: Einstellungen aus dem Fuß

- **WHEN** der Nutzer in der Sessions-Übersicht „Einstellungen“ tippt und im Index den Zurück-Chevron tippt
- **THEN** ist wieder die Sessions-Übersicht sichtbar

#### Scenario: Kopf-Geometrie bei 390 px

- **WHEN** der Test die Sessions-Übersicht bei 390×844 öffnet
- **THEN** ist die Kopfzeile 57 px (±1 px) hoch, der Chevron 44×44 px ohne Umbruch und der Titel-Mittelpunkt innerhalb 1 px um die Viewport-Mitte

#### Scenario: Fokus nach Navigation

- **WHEN** der Nutzer vom Setup in die Sessions-Übersicht wechselt
- **THEN** ist die sichtbare `h1` das fokussierte Element

### Requirement: Rückblick vergangener Sessions

Ein Tippen auf einen Eintrag der Sessions-Übersicht mit gesetztem `endedAt` SHALL die Session-Zusammenfassung (Statistik und Schlagliste gemäß Capability `session-stats`) genau dieser Session öffnen. Ein Tippen auf eine offene Session (`endedAt == null`) SHALL stattdessen die laufende Session unter `#/session/<id>` fortsetzen; es MUST NOT die Zusammenfassung, den Zustand `SESSION_ENDED` oder `openSessionReview` auslösen.

#### Scenario: Vergangene Session öffnen

- **WHEN** der Nutzer in der Übersicht auf eine beendete Session tippt
- **THEN** wird die Statistik-Ansicht dieser Session mit allen gespeicherten Schlägen angezeigt, inklusive Bearbeiten/Löschen der Schläge

#### Scenario: Offene Session öffnet keine Zusammenfassung

- **WHEN** der Nutzer in der Übersicht auf eine Session ohne `endedAt` tippt
- **THEN** öffnet sich `#/session/<id>` mit dem Numpad, die Session bleibt offen, und es erscheint keine Statistik-Ansicht

### Requirement: Offline-Verfügbarkeit

Die Sessions-Übersicht und der Rückblick vergangener Sessions MUST vollständig lokal aus den gespeicherten Daten berechnet werden, ohne Netzwerkzugriff.

#### Scenario: Historie im Flugmodus

- **WHEN** das Gerät im Flugmodus ist und der Nutzer die Sessions-Übersicht öffnet und eine vergangene Session anzeigt
- **THEN** werden Liste und Rückblick korrekt aus den lokal gespeicherten Daten angezeigt

### Requirement: Laufende Session im Verlauf

Die Übersicht SHALL eine offene Session (`endedAt == null`) als laufend kennzeichnen. Die Zeile zeigt `Läuft · N Schlag/Schläge` in der Akzentfarbe `Sight Green` als Text, nicht als zweite grüne Fläche; ihr zugänglicher Name enthält `läuft`. Ein Tippen auf die Zeile oder ihre Aktion `Fortsetzen` SHALL `#/session/<id>` öffnen und die Session mit ihren gespeicherten Schlägen fortsetzen; es MUST NOT `openSessionReview` aufrufen, `SESSION_ENDED` setzen oder die Statistik öffnen. Existiert mindestens eine offene Session, SHALL oberhalb der Liste ein Banner stehen: `Session läuft seit HH:MM · Fortsetzen` (lokale Startzeit der neuesten offenen Session, `HH:MM` zweistellig). Das Banner SHALL ein bedienbarer Button mit demselben Ziel sein und auch dann erscheinen, wenn keine abgeschlossene Session und damit keine Kennzahlenzeile existiert. Bei mehreren offenen Sessions nennt das Banner die neueste; jede offene Zeile bleibt einzeln fortsetzbar. Nach dem Fortsetzen zeigt die URL `#/session/<id>`, die Session bleibt in der Datenbank offen, und die bisherigen Schläge bleiben erhalten. Die 24-Stunden-Auto-Schließung bleibt unverändert; eine dadurch abgeschlossene Session erscheint danach mit Ergebnis statt `Läuft`.

#### Scenario: Offene Zeile ist als laufend markiert

- **WHEN** eine offene Session mit 2 Schlägen in der Übersicht erscheint
- **THEN** zeigt die Zeile `Läuft · 2 Schläge` in `Sight Green`, und der zugängliche Name der Zeile enthält `läuft`

#### Scenario: Tippen auf die Live-Zeile setzt fort

- **WHEN** der Nutzer auf eine offene Zeile tippt
- **THEN** lautet die URL `#/session/<id>`, das Numpad ist sichtbar, die Statistik-Ansicht fehlt, und die Session hat weiterhin kein `endedAt`

#### Scenario: Banner setzt die neueste offene Session fort

- **WHEN** eine offene Session um 20:20 gestartet wurde und der Nutzer die Übersicht ohne abgeschlossene Session öffnet
- **THEN** steht oberhalb der Liste `Session läuft seit 20:20 · Fortsetzen`, und ein Tippen auf das Banner öffnet `#/session/<id>`

#### Scenario: Mehrere offene Sessions bleiben einzeln fortsetzbar

- **WHEN** zwei offene Sessions existieren und der Nutzer die Übersicht öffnet
- **THEN** nennt das Banner die neueste, und jede der beiden Live-Zeilen öffnet beim Tippen ihre eigene `#/session/<id>`-URL

#### Scenario: Kein Banner ohne offene Session

- **WHEN** alle Sessions abgeschlossen sind und der Nutzer die Übersicht öffnet
- **THEN** erscheint kein `Session läuft seit … · Fortsetzen`-Banner

### Requirement: Kennzahlen-Layout und Textskalierung

Bei 390 px und normaler Textgröße SHALL die Kennzahlenzeile drei Karten in einer Zeile zeigen; jede Karte bleibt innerhalb des 16-px-Rinnenabstands, die drei Werte stehen auf einer Grundlinie (±1 px), und die Beschriftungen haben einen festen zweizeiligen Slot, damit ein umbrechendes Label die Werte nicht verschiebt. Bei 320 px normaler Textgröße MUST die Zeile ohne horizontalen Überlauf und ohne abgeschnittene Beschriftung rendern. Bei 200 % Textgröße (Wurzel 32 px) SHALL die Zeile einspaltig stapeln: jede Karte nimmt die volle Breite innerhalb des Rinnenabstands ein, keine Beschriftung und kein Wert wird abgeschnitten, und die Seite hat keinen horizontalen Überlauf. Dieselbe Regel gilt für eine Liste mit mindestens neun Sessions; der Fuß mit `Neue Session` bleibt ohne horizontalen Überlauf erreichbar. Die Werte nutzen tabellarische Ziffern.

#### Scenario: Werte stehen bei 390 px auf einer Grundlinie

- **WHEN** der Test die Kennzahlenzeile bei 390×844 mit normaler Textgröße rendert
- **THEN** liegen die drei `.stat-value`-Boxen auf derselben Grundlinie (±1 px), und die dritte Karte endet innerhalb des 16-px-Rinnenabstands

#### Scenario: KPI bleibt bei 320 px ohne Überlauf

- **WHEN** der Test die Kennzahlenzeile bei 320×568 mit normaler Textgröße rendert
- **THEN** ist `document.scrollWidth` gleich `document.clientWidth`, und keine Beschriftung ist abgeschnitten

#### Scenario: KPI stapelt bei 200 % Textgröße

- **WHEN** der Test die Kennzahlenzeile bei 390 px Breite und Wurzel 32 px rendert
- **THEN** stehen die drei Karten untereinander, jede innerhalb des Rinnenabstands, ohne abgeschnittene Labels und ohne horizontalen Überlauf

#### Scenario: Neun Zeilen bleiben bei 200 % Textgröße lesbar

- **WHEN** neun Sessions bei 390 px Breite und Wurzel 32 px in der Übersicht stehen
- **THEN** hat die Seite keinen horizontalen Überlauf, und die Zeilen überlappen weder Titel noch Kennzahlen

### Requirement: Leerzustand mit nächstem Schritt

Wenn keine Session existiert, SHALL die Übersicht einen Lehr-Leerzustand zeigen. Sind Schläger vorhanden, lautet die Überschrift `Noch keine Sessions`, der Text `Eine Session trainiert die Ziel-Distanzen eines Schlägers. Danach siehst du hier Trefferquote und Verlauf.` und der nächste Schritt `Starte deine erste Session – die App sagt die Distanz an.`; die primäre Aktion bleibt `Neue Session`. Existieren keine Schläger, SHALL der Leerzustand stattdessen `Lege zuerst einen Schläger an. Ohne Schläger kann keine Session starten.` zeigen, die primäre Aktion `Ersten Schläger anlegen` öffnet `#/einstellungen/schlaeger`, und `Neue Session` darf nicht angeboten werden. `Einstellungen` bleibt als sekundäre Aktion erreichbar. Der Leerzustand MUST offline funktionieren.

#### Scenario: Leerzustand mit Schlägern erklärt die erste Session

- **WHEN** keine Session, aber mindestens ein Schläger existiert
- **THEN** zeigt die Übersicht `Noch keine Sessions` mit beiden Erklärsätzen und `Neue Session` als primäre Aktion

#### Scenario: Leerzustand ohne Schläger führt zur Schläger-Seite

- **WHEN** weder Session noch Schläger existieren
- **THEN** zeigt die Übersicht `Lege zuerst einen Schläger an. Ohne Schläger kann keine Session starten.`, bietet `Ersten Schläger anlegen` als primäre Aktion an, und `Neue Session` fehlt

#### Scenario: Ersten Schläger anlegen öffnet die Schläger-Seite

- **WHEN** der Nutzer im Leerzustand ohne Schläger `Ersten Schläger anlegen` tippt
- **THEN** öffnet sich `#/einstellungen/schlaeger`, und der Weg zurück führt in die Übersicht

#### Scenario: Leerzustand funktioniert offline

- **WHEN** das Gerät im Flugmodus ist und keine Session existiert
- **THEN** erscheint derselbe Leerzustand aus den lokal geladenen Schlägern
