## Purpose

Diese Fähigkeit definiert, dass serverseitige, im Client sichtbare Meldungen der Request-Sprache folgen: Der Server übersetzt seine Nutzertexte (Deutsch/Englisch) anhand von `Accept-Language`, und die App überträgt ihre aktive UI-Sprache in ihren Requests. Statuscodes und Datenverträge bleiben sprachunabhängig.

## ADDED Requirements

### Requirement: Server-Meldungen folgen der Request-Sprache

Alle nutzersichtbaren Meldungstexte der API (`detail`-Felder von HTTP-Fehlern der Sync-, Auth- und Export-Endpunkte) SHALL in Deutsch und Englisch vorliegen und pro Request nach dem `Accept-Language`-Header ausgewählt werden: Werte, die mit `en` beginnen, ergeben Englisch, alle anderen (inklusive fehlendem Header) ergeben Deutsch. Statuscode, Header und Antwortstruktur MUST unabhängig von der Sprache identisch bleiben.

#### Scenario: Englisch angeforderter Auth-Fehler

- **WHEN** ein Sync-Request mit falschem Secret und `Accept-Language: en` abgewiesen wird
- **THEN** antwortet der Server mit HTTP 401 und englischem Meldungstext

#### Scenario: Deutsch als Default

- **WHEN** ein Request ohne `Accept-Language`-Header oder mit `Accept-Language: de-DE` abgewiesen wird
- **THEN** ist die Meldung deutsch – identisch zum bisherigen Verhalten

#### Scenario: 404 beim Export einer unbekannten Session

- **WHEN** `GET /api/export?session=<unbekannt>` mit `Accept-Language: en` aufgerufen wird
- **THEN** antwortet der Server mit HTTP 404 und englischer „nicht gefunden"-Meldung

#### Scenario: Keine Sprachseite auf Datenfeldern

- **WHEN** eine Sync-Antwort oder ein Export gelingt
- **THEN** enthalten die Nutzdaten (ACK-Struktur, CSV) keine übersetzten Felder; CSV bleibt englisch

### Requirement: Die App überträgt die UI-Sprache

Die App SHALL in allen Server-Requests (Sync, Verbindungstest, Export) die aktive UI-Sprache als `Accept-Language` senden. Über die Sprache hinaus MUST der Header keine weiteren Nutzerdaten übermitteln.

#### Scenario: Sync-Request mit englischer UI

- **WHEN** die UI-Sprache Englisch ist und ein Sync ausgelöst wird
- **THEN** trägt die Anfrage `Accept-Language: en`

#### Scenario: Fehlermeldung erscheint in der UI-Sprache

- **WHEN** die UI Englisch ist und der Server einen Berechtigungsfehler meldet
- **THEN** zeigt die App den Servertext ohne deutsche Fragmente im englischen Hinweis an
