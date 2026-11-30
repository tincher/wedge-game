## Purpose

Die Fähigkeit „Internationalization" definiert, wie die App ihre Anzeigesprache bestimmt, übersetzte Texte bereitstellt und Formate an die aktive Sprache bindet. Ziel ist, dass ein Nutzer die App vollständig in Deutsch oder Englisch bedienen kann – offline, ohne Neuladen und ohne dass Nutzerdaten übersetzt werden. Fehler- und Diagnosemeldungen sind davon ausgenommen: Sie erscheinen in jeder Oberflächensprache ausschließlich auf Englisch.

## ADDED Requirements

### Requirement: Alle sichtbaren UI-Texte stammen aus Sprachkatalogen

Alle von der App angezeigten Texte – Screen-Beschriftungen, Buttons, Hinweise, Statusmeldungen, Dialoge, Aria-Labels und der `noscript`-Hinweis – SHALL aus sprachabhängigen Katalogen stammen, die in Deutsch und Englisch vollständig vorliegen. Fehler- und Diagnosemeldungen stammen aus einer eigenen, nur englischen Quelle, die in beide Sprachkataloge eingebunden wird (siehe „Fehler- und Diagnosemeldungen sind immer englisch"). Die Kataloge aller Sprachen SHALL mit dem App-Bundle ausgeliefert werden; für die Textausgabe MUST kein Netzwerkzugriff erfolgen. Fehlt ein Schlüssel in der aktiven Sprache, SHALL die App den englischen Text anzeigen, niemals aber einen Schlüsselnamen oder eine leere Fläche.

#### Scenario: Vollständig deutsches Interface

- **WHEN** die App mit aktiver Sprache Deutsch einen beliebigen Screen anzeigt
- **THEN** sind alle Beschriftungen, Hinweise und Statusmeldungen deutsch, während Fehler- und Diagnosemeldungen englisch sind

#### Scenario: Vollständig englisches Interface

- **WHEN** die App mit aktiver Sprache Englisch einen beliebigen Screen anzeigt
- **THEN** sind alle Beschriftungen, Hinweise, Status- und Fehlermeldungen englisch, und es erscheint kein deutscher String

#### Scenario: Fehlender Schlüssel fällt auf Englisch zurück

- **WHEN** ein Text in der aktiven Sprache fehlt, aber im englischen Katalog existiert
- **THEN** zeigt die App den englischen Text

#### Scenario: Texte stehen offline zur Verfügung

- **WHEN** die App im Flugmodus gestartet und bedient wird
- **THEN** werden alle Texte aus dem mitgelieferten Katalog gerendert, ohne jeden Netzwerkzugriff

### Requirement: Fehler- und Diagnosemeldungen sind immer englisch

Fehler- und Diagnosemeldungen der App SHALL unabhängig von der Anzeigesprache ausschließlich auf Englisch erscheinen. Dazu zählen Fehlschläge (Sync, Server-Export, Verbindungstest, Speichern), Warnungen, Zeitüberschreitungen, Offline- und Nicht-erreichbar-Hinweise, ungültige Eingaben und Formular-Validierungen, nicht unterstützte Zustände, Boot-/Watchdog-Diagnosen, Voice-Laufzeitfehler sowie technische Detailtexte. Die Texte SHALL aus genau einer englischen Quelle (eigener `errors`-Katalog, in beide Sprachkataloge eingebunden) stammen, sodass deutsche und englische Oberfläche denselben Text zeigen. Lokalisiert bleiben alle umgebenden Texte: Beschriftungen, Buttons, Feldnamen, Dialogtitel, Leerzustände, Erfolgsbestätigungen und Status-/Fortschrittszeilen des Normalbetriebs (z. B. „Synchronisiere …", „Offline-fähig"). Nutzerdaten in Meldungen (etwa eine Session-ID oder ein empfangener Fehlertext) werden nicht übersetzt.

#### Scenario: Fehlgeschlagener Sync in deutscher Oberfläche

- **WHEN** die Oberfläche Deutsch ist und ein Sync am Server scheitert
- **THEN** zeigt der Fehlerhinweis einen englischen Text (z. B. „Sync refused: check server URL and secret. Data stays local.") ohne deutsches Fragment, während die umgebenden Einstellungs-Beschriftungen deutsch bleiben

#### Scenario: Fehlgeschlagener Server-Export in deutscher Oberfläche

- **WHEN** die Oberfläche Deutsch ist und der Server-Export fehlschlägt (nicht erreichbar, 401 oder 404)
- **THEN** nennt die Export-Meldung den englischen Fehlertext (z. B. „Export not authorized (401) – check the shared secret.") und kein deutsches Fehlerfragment

#### Scenario: Erfolgs- und Statusmeldungen bleiben lokalisiert

- **WHEN** die Oberfläche Deutsch ist und ein Sync erfolgreich zwei Datensätze überträgt
- **THEN** lautet die Bestätigung deutsch („2 Datensätze synchronisiert."), und auch Fortschrittszeilen wie „Synchronisiere …" bleiben deutsch

#### Scenario: Gleicher Fehlertext in beiden Oberflächensprachen

- **WHEN** derselbe Fehler einmal bei deutscher und einmal bei englischer Oberfläche auftritt
- **THEN** ist der angezeigte Fehlertext identisch und englisch

#### Scenario: Validierungsfehler in deutscher Oberfläche

- **WHEN** der Nutzer bei deutscher Oberfläche eine ungültige Toleranz oder Club-Range eingibt
- **THEN** ist die Validierungsmeldung englisch (z. B. „Min must be less than Max."), während Feldnamen und Buttons deutsch bleiben

#### Scenario: Watchdog-Diagnose in deutscher Oberfläche

- **WHEN** die App mit deutscher Browsersprache nicht rechtzeitig lädt und der Watchdog die Fehlerfläche zeigt
- **THEN** sind Überschrift, Ursache und Detailzeile der Fehlerfläche englisch, während Ladezeile und „Erneut laden"-Button deutsch bleiben

### Requirement: Sprachermittlung über Browsersprache und Nutzerentscheid

Ohne gespeicherte explizite Sprachauswahl SHALL die App die Anzeigesprache beim Start aus der Browsersprache ermitteln: `de*` bedeutet Deutsch, alles andere Englisch. Eine getroffene Auswahl in den Einstellungen SHALL dauerhaft gespeichert werden und jede Ermittlung außer Kraft setzen; bei einer Bestandsinstallation ohne bisherige Auswahl SHALL die Ermittlung genau einmal beim nächsten Start angewandt werden. Die Sprache SHALL als Teil der App-Einstellungen persistiert und beim Settings-Sync mit dem übrigen Payload an den Server gesendet werden; eingehende Serverdaten MUST die Geräteauswahl nie überschreiben.

#### Scenario: Erster Start mit deutscher Browsersprache

- **WHEN** die App erstmals mit `navigator.language` `de-DE` gestartet wird und keine gespeicherte Auswahl existiert
- **THEN** ist die Oberfläche deutsch

#### Scenario: Erster Start mit anderer Browsersprache

- **WHEN** die App erstmals mit `navigator.language` `fr-FR` (oder `en-US`) gestartet wird und keine gespeicherte Auswahl existiert
- **THEN** ist die Oberfläche englisch

#### Scenario: Auswahl überlebt Neustart

- **WHEN** der Nutzer Englisch gewählt hat und die App schließt und erneut öffnet
- **THEN** bleibt die Oberfläche englisch, unabhängig von der Browsersprache

#### Scenario: Update-Start bei Bestandsinstallation

- **WHEN** eine bestehende Installation nach dem Update erstmals startet, ohne dass der Nutzer je eine Sprache gewählt hat, und die Browsersprache Englisch ist
- **THEN** wechselt die Oberfläche beim ersten Start auf Englisch, bleibt aber bei Deutsch, wenn der Nutzer danach Deutsch wählt

### Requirement: Sprachwechsel ohne Neuladen

Ein Wechsel der Anzeigesprache SHALL ohne Neuladen der App sofort wirksam werden: Der aktuell sichtbare Screen und alle folgenden Screens SHALL in der neuen Sprache gerendert werden, und das `lang`-Attribut des Dokuments SHALL der aktiven Sprache folgen.

#### Scenario: Umschalten in den Einstellungen

- **WHEN** der Nutzer in den Einstellungen die Sprache von Deutsch auf Englisch wechselt
- **THEN** sind die Beschriftungen der Einstellungen ohne Neuladen englisch, und auch ein Zurück Navigieren zeigt englische Screens

#### Scenario: Dokumentattribut folgt der Sprache

- **WHEN** die aktive Sprache Englisch ist
- **THEN** trägt das Dokument `lang="en"`; bei deutscher Oberfläche `lang="de"`

### Requirement: Datums-, Zahlen- und Sortierformate folgen der aktiven Sprache

Datums-/Zeitangaben, Zahlenformate und alphabetische Sortierung SHALL die Intl-Formate der aktiven Sprache verwenden; feste Sprachkürzel in Formatier- und Sortieraufrufen sind nicht zulässig. Gespeicherte Werte, Einheiten (yd/m) und Umrechnungen MUST unverändert bleiben.

#### Scenario: Datumsformat wechselt mit

- **WHEN** ein Session-Datum (30. November 2026, 15:30) in der Sessions-Historie angezeigt wird
- **THEN** erscheint es bei Deutsch als „30.11.2026, 15:30" und bei Englisch im englischen Datumsformat (z. B. „Nov 30, 2026, 3:30 PM")

#### Scenario: Dezimaltrennzeichen folgt der Sprache

- **WHEN** die Distanz 1,5 yd angezeigt wird
- **THEN** steht sie bei Deutsch als „1,5" und bei Englisch als „1.5" im Interface

#### Scenario: Sortierung nutzt die Sprach-Kollation

- **WHEN** Namen (etwa Club-Namen oder Session-Titel) alphabetisch sortiert angezeigt werden
- **THEN** folgt die Sortierung der Kollation der aktiven Sprache, ohne dass sich die Reihenfolge gespeicherter Zeitstempel-Sortierungen ändert

### Requirement: Nutzerdaten bleiben unübersetzt

Von Nutzern eingegebene Inhalte – Clubnamen, Sessionbezeichnungen, Notizen und erfasste Werte – SHALL ein Sprachwechsel unverändert lassen; die App übersetzt ausschließlich von ihr selbst erzeugte Texte.

#### Scenario: Clubname behält seine Sprache

- **WHEN** ein Club mit dem Namen „7er Eisen" existiert und die UI-Sprache auf Englisch gewechselt wird
- **THEN** bleibt der angezeigte Name „7er Eisen"
