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

Bleibt der erste Render aus, SHALL die App nach einer festen Wartezeit (etwa 10 s) die Ladezeile durch eine verständliche Fehlermeldung ersetzen und eine Aktion „Erneut laden“ anbieten. Schlägt `initApp` mit einem Fehler fehl, SHALL die App eine gestaltete Fehlerfläche mit dem Fehlertext als Text (nicht als Markup) und derselben Aktion rendern. Die Fehlerfläche MUST den technischen Zustand nicht als einzige Information zeigen und MUST NOT eine dauerhafte Ladeanzeige hinterlassen.

#### Scenario: Ausbleibender Start zeigt Wiederholen

- **WHEN** das App-Modul nicht geladen oder nicht ausgeführt wird und 10 s vergehen
- **THEN** steht „Die App konnte nicht geladen werden.“ mit einer Aktion „Erneut laden“ auf dem Screen

#### Scenario: Startfehler wird als Fläche gezeigt

- **WHEN** `initApp` mit einem Fehler ablehnt
- **THEN** erscheint eine Fehlerfläche mit dem Fehlertext und „Erneut laden“, und kein roher Fehlertext wird als Markup interpretiert

#### Scenario: Erfolgreicher Start setzt den Wachhund zurück

- **WHEN** der erste Screen erfolgreich gerendert wurde
- **THEN** löst der Wachhund keine Fehlermeldung mehr aus, auch wenn er später feuert

### Requirement: Statuszeile nennt keinen technischen Zustand

Die Statuszeile SHALL in allen Zuständen eine Aussage über die App machen, nicht über ihre Initialisierung: bereit „Offline-fähig“, offline „Offline – App funktioniert lokal weiter“, in Vorbereitung „Wird vorbereitet …“. Sie SHALL `role="status"` mit `aria-live="polite"` behalten und ihre Zustände ohne vollständigen Neuaufbau aktualisieren.

#### Scenario: Vorbereitung klingt nicht nach Technik

- **WHEN** die App online ist, aber der Service Worker noch nicht bereit ist
- **THEN** lautet der Status „Wird vorbereitet …“ und nicht „Initialisieren …“

#### Scenario: Offline-Zustand bleibt unverändert

- **WHEN** das Gerät offline geht
- **THEN** lautet der Status weiterhin „Offline – App funktioniert lokal weiter“ und wird ohne Voll-Render aktualisiert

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
