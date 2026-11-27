# Delta: voice-shot-entry

## MODIFIED Requirements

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
