# Voice Shot Entry Specification

## Purpose

Ermöglicht die Erfassung der tatsächlich geschlagenen Distanz per Sprache – vollständig offline auf dem Gerät, ohne dass Audio jemals das Gerät verlässt, ohne Kosten und mit verbindlicher Bestätigung des erkannten Werts.

## Requirements

### Requirement: Sprachaufnahme per Push-to-Talk

Während einer laufenden Session SHALL die App das Mikrofon dauerhaft aktiv halten und den Audiostream fortlaufend auf gültige Distanz-Zahlen prüfen. Die Aufnahme startet automatisch nach Session-Start (ausgelöst durch den Start-Button als Nutzer-Geste); ein separater Mikrofon-Button ist nicht erforderlich. Die Mikrofon-Berechtigung wird beim ersten Zugriff angefragt.

#### Scenario: Aufnahme starten und stoppen

- **WHEN** der Nutzer eine Session startet
- **THEN** beginnt die Aufnahme automatisch und läuft kontinuierlich, bis die Session beendet wird

#### Scenario: Verweigerte Mikrofon-Berechtigung

- **WHEN** der Nutzer die Mikrofon-Berechtigung verweigert
- **THEN** zeigt die App einen verständlichen Hinweis und die manuelle Eingabe bleibt vollumfänglich nutzbar

#### Scenario: Spracheingabe ohne Button-Druck

- **WHEN** die Session läuft und der Nutzer nach der Ziel-Ansage "dreiundsiebzig" sagt, ohne einen Button zu drücken
- **THEN** erkennt die App den Wert 73 und beginnt die 3-Sekunden-Korrektur-Phase

#### Scenario: Dauerhaftes Zuhören zwischen Schlägen

- **WHEN** ein Schlag auto-bestätigt wurde und die App das nächste Ziel ansagt
- **THEN** bleibt die Spracherkennung aktiv und wartet auf die nächste Eingabe

### Requirement: Vollständig lokale Erkennung

Die Spracherkennung SHALL ausschließlich auf dem Gerät stattfinden. Während Aufnahme und Erkennung MUST keine Netzwerkverbindung erforderlich sein und Audio MUST das Gerät nicht verlassen. Der einmalige Download der Modell-Dateien ist der einzige erlaubte Netzwerkzugriff dieser Funktion. Die Erkennung SHALL mittels einer grammatik-beschränkten Spracherkennung (Vosk, WebAssembly) erfolgen, deren erlaubte Phrasen genau die deutschen Zahlenwörter 1–250 und das Token `[unk]` umfassen.

#### Scenario: Erkennung im Flugmodus

- **WHEN** das Sprachmodell einmal geladen wurde und das Gerät im Flugmodus ist
- **THEN** funktioniert Aufnahme und Erkennung einer Distanz ohne Einschränkung

#### Scenario: Grammatik-beschränkte Erkennung einer Distanz

- **WHEN** der Nutzer "dreiundsiebzig" sagt und die Grammatik auf Zahlenwörter 1–250 beschränkt ist
- **THEN** liefert die Erkennung "dreiundsiebzig" als Transkript

#### Scenario: Eingabe außerhalb der Grammatik

- **WHEN** der Nutzer etwas sagt, das keinem Zahlenwort 1–250 entspricht (z. B. "hallo")
- **THEN** liefert die Erkennung `[unk]` oder ein leeres Transkript, und die App meldet "nicht verstanden" mit Angebot zur erneuten Eingabe

### Requirement: Deutsches Zahlen-Parsing

Die App SHALL aus dem Transkript die gesprochene Distanz als Zahl extrahieren – sowohl aus deutschen Zahlenwörtern (z. B. "dreiundsiebzig", "hundertfünf") als auch aus Ziffern. Unterstützt werden ausschließlich Werte von **1 bis 250**. Erkannte Werte außerhalb der plausiblen Range werden nicht übernommen.

#### Scenario: Zahlenwort wird erkannt

- **WHEN** das Transkript "dreiundsiebzig" enthält und die aktive Range 60–110 ist
- **THEN** wird der Wert 73 im Bestätigungsdialog angezeigt

#### Scenario: Zahl außerhalb von 1–250

- **WHEN** das Transkript eine Zahl größer als 250 oder 0 enthält (z. B. "dreihundert")
- **THEN** wird kein Wert übernommen und die App meldet "nicht verstanden" mit Angebot zur erneuten Eingabe

#### Scenario: Unverständliche Eingabe

- **WHEN** aus dem Transkript keine plausible Zahl extrahiert werden kann
- **THEN** zeigt die App eine Meldung und bietet erneute Spracheingabe oder manuelle Eingabe an

### Requirement: Bestätigungspflicht

Der erkannte Wert SHALL nach einer 3-Sekunden-Korrektur-Phase automatisch gespeichert werden, sofern der Nutzer keine andere gültige Zahl spricht und keine manuelle Eingabe vornimmt. Die App sagt den erkannten Wert per TTS an und bestätigt die Speicherung mit einem kurzen tiefen Ton, gefolgt von der Ansage der nächsten Ziel-Distanz. Manuelle Eingaben überschreiben den erkannten Wert jederzeit.

#### Scenario: Erkannten Wert bestätigen

- **WHEN** die App den Wert 73 angesagt hat und der Nutzer 3 Sekunden lang nichts sagt
- **THEN** wird der Schlag mit dem Wert 73 gespeichert, gefolgt von einem kurzen Bestätigungston und der Ansage des nächsten Ziels

#### Scenario: Erkannten Wert verwerfen

- **WHEN** die App den Wert 73 angesagt hat und der Nutzer innerhalb von 3 Sekunden "fünfundachtzig" sagt
- **THEN** wird 73 verworfen, die App sagt "85" an und startet die 3-Sekunden-Phase neu

#### Scenario: Erkannten Wert durch manuelle Eingabe überschreiben

- **WHEN** die App den Wert 73 angesagt hat und der Nutzer im Numpad 88 eingibt
- **THEN** wird 73 durch 88 ersetzt und nach 3 Sekunden Stille der Schlag mit 88 gespeichert

### Requirement: Audio-Feedback für erkannte Werte

Die App SHALL jeden erkannten gültigen Wert sofort per TTS ansagen, damit der Nutzer weiß, was verstanden wurde.

#### Scenario: Erkannten Wert vorlesen

- **WHEN** die App den Wert 73 aus dem Audiostream erkannt hat
- **THEN** sagt sie "73 Yards" (bzw. die aktive Einheit) an, bevor die 3-Sekunden-Phase beginnt

### Requirement: Audio-Feedback für Auto-Bestätigung

Die App SHALL die Auto-Bestätigung eines Schlags mit einem kurzen tiefen Ton signalisieren, statt eine gesprochene Bestätigung auszugeben.

#### Scenario: Bestätigungston nach Stille

- **WHEN** die 3-Sekunden-Korrektur-Phase ohne neue Eingabe endet
- **THEN** gibt die App einen kurzen tiefen Ton aus und sagt anschließend die nächste Ziel-Distanz an

### Requirement: Manuelle Eingabe hat Vorrang vor Sprache

Während der Korrektur-Phase SHALL eine manuelle Eingabe jede erkannte Spracheingabe überschreiben. Die App verwendet den zuletzt manuell eingegebenen Wert als Grundlage für die Auto-Bestätigung.

#### Scenario: Manuelle Korrektur während Spracherkennung

- **WHEN** die App den Wert 73 erkannt hat und der Nutzer anschließend "+5" tippt
- **THEN** zeigt die App 78 an und speichert nach Stille den Wert 78

### Requirement: TTS-Stummschaltung während Spracherkennung

Während die App selbst per TTS spricht (Ziel-Ansage oder Wert-Rückmeldung) SHALL die Spracherkennung keine eigenen Ausgaben als Nutzer-Eingabe interpretieren. Die Aufnahme läuft währenddessen weiter oder wird kurzzeitig stummgeschaltet.

#### Scenario: TTS-Ausgabe wird nicht als Eingabe erkannt

- **WHEN** die App "85 Yards" ansagt
- **THEN** wird diese eigene TTS-Ausgabe nicht als Schlageingabe interpretiert

### Requirement: Modell-Management

Beim ersten Start der Sprachfunktion SHALL die App die Modell-Dateien (Vosk-Sprachmodell, ~45 MB, plus WebAssembly-Binaries) vom eigenen App-Host herunterladen, den Fortschritt anzeigen und die Dateien so cachen, dass sie danach offline verfügbar sind. Der Download erfolgt nur auf ausdrücklichen Nutzerwunsch. Davon getrennt SHALL der ausführbare ASR-Code (das `vosk-browser`-Bündel) erst geladen werden, wenn die Sprachfunktion aktiviert ist oder eine Session mit aktivierter Sprache startet; ein bloßer Aufruf des Setups mit deaktivierter Sprache MUST diesen Code nicht anfordern. Nach dem ersten Laden SHALL der Code wie die übrigen App-Assets aus dem Service-Worker-Precache kommen, damit die Erkennung im Flugmodus ohne Netzwerk startet. Das Laden des Codes MUST die TTS-Ansage beim Session-Start nicht verzögern.

#### Scenario: Erstmaliger Modell-Download

- **WHEN** der Nutzer die Sprachfunktion zum ersten Mal aktiviert und dem Download zustimmt
- **THEN** lädt die App die Modell-Dateien mit sichtbarem Fortschritt und meldet die Bereitschaft danach

#### Scenario: Modell ist gecacht

- **WHEN** der Nutzer die Sprachfunktion nach erfolgreichem Download erneut nutzt
- **THEN** steht die Erkennung ohne erneuten Download bereit

#### Scenario: Setup ohne Sprache lädt keinen ASR-Code

- **WHEN** die App mit deaktivierter Spracheingabe geöffnet wird
- **THEN** wird das `vosk-browser`-Bündel nicht angefordert

#### Scenario: ASR-Code kommt aus dem Precache

- **WHEN** die installierte PWA im Flugmodus eine Session mit aktivierter Sprache startet
- **THEN** lädt der ASR-Code aus dem Service-Worker-Precache und die Erkennung startet ohne Netzwerk

### Requirement: Manueller Fallback

Die manuelle Zahleneingabe SHALL jederzeit gleichwertig neben der Spracheingabe erreichbar sein.

#### Scenario: Wechsel zur manuellen Eingabe

- **WHEN** der Nutzer im Ergebnis-Schritt statt des Mikrofon-Buttons die Zifferntastatur nutzt
- **THEN** funktioniert die Erfassung exakt wie ohne Sprachfunktion
