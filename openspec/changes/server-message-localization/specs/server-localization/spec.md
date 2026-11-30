## Purpose

Diese Fähigkeit definiert, dass serverseitige, im Client sichtbare Fehlermeldungen immer englisch sind – unabhängig von der Oberflächensprache des Clients. Es gibt keine Sprachverhandlung: Der Server wertet keinen `Accept-Language`-Header aus, und die App sendet keine Sprachauswahl. Statuscodes, Header und Datenverträge bleiben sprachunabhängig; CSV bleibt englisch. Die deutsche Oberfläche zeigt damit deutsche Beschriftungen und englische Fehlertexte.

## ADDED Requirements

### Requirement: Server-Fehlermeldungen sind immer englisch

Alle nutzersichtbaren Meldungstexte der API (`detail`-Felder von HTTP-Fehlern der Sync-, Auth- und Export-Endpunkte) SHALL ausschließlich auf Englisch vorliegen und für jeden Request identisch sein. Ein `Accept-Language`-Header SHALL ignoriert werden; es gibt keine sprachabhängige Auswahl, keinen Default und keine Übersetzung. Die Texte SHALL aus einer zentralen englischen Quelle (`server/src/server/messages.py`) stammen; der Katalog enthält nur englische Strings. Statuscode, Response-Header (etwa `WWW-Authenticate`) und Antwortstruktur MUST für alle Requests gleich bleiben. Parametrisierte Werte (etwa die Session-ID im Export-404) bleiben unverändert und werden nicht übersetzt.

#### Scenario: Auth-Fehler bei deutscher Sprachpräferenz

- **WHEN** ein Sync-Request mit falschem Secret und `Accept-Language: de-DE` abgewiesen wird
- **THEN** antwortet der Server mit HTTP 401 und einem englischen Meldungstext

#### Scenario: Identische Antwort unabhängig vom Header

- **WHEN** derselbe abgewiesene Request einmal mit `Accept-Language: en`, einmal mit `Accept-Language: de-DE` und einmal ohne Header gesendet wird
- **THEN** sind Statuscode, `WWW-Authenticate`-Header und `detail`-Text in allen drei Fällen identisch und englisch

#### Scenario: 404 beim Export einer unbekannten Session

- **WHEN** `GET /api/export?session=<unbekannt>` mit oder ohne `Accept-Language` aufgerufen wird
- **THEN** antwortet der Server mit HTTP 404 und der englischen „not found"-Meldung, die die Session-ID unverändert nennt

### Requirement: Die App sendet keine Sprachauswahl

Die App SHALL in Server-Requests (Sync, Verbindungstest, Export) keinen `Accept-Language`-Header senden, weil die Meldungssprache davon nicht abhängt. Über die Authentifizierung (`Authorization`) und den Inhaltstyp hinaus MUST der Header-Satz keine weiteren Nutzerdaten übermitteln. Ein entfernter Header darf das übrige Request-Verhalten (Methode, Body, Timeout, Fehlerbehandlung) nicht ändern.

#### Scenario: Sync-Request ohne Sprachheader

- **WHEN** die UI-Sprache Deutsch oder Englisch ist und ein Sync ausgelöst wird
- **THEN** trägt die Anfrage keinen `Accept-Language`-Header, aber weiterhin `Content-Type` und – falls konfiguriert – `Authorization: Bearer …`

#### Scenario: Verbindungstest und Server-Export ohne Sprachheader

- **WHEN** der Verbindungstest (`/api/health`) oder der Server-Export (`/api/export`) ausgelöst wird
- **THEN** trägt die Anfrage keinen `Accept-Language`-Header; der Fehlerfall zeigt den englischen Server- bzw. Client-Fehlertext

### Requirement: Nutzdaten und Datenverträge bleiben sprachunabhängig

Erfolgreiche Antworten SHALL keine übersetzten Felder enthalten: Die Sync-ACK-Struktur, CSV-Inhalte und Export-Dateinamen bleiben unverändert und englisch (gemeinsames Spalten-Schema). Die Sprache des Clients MUST weder Payload noch Statuscodes, Header oder Sortierung beeinflussen.

#### Scenario: Keine Sprachseite auf Datenfeldern

- **WHEN** eine Sync-Antwort oder ein Export gelingt, unabhängig von der UI-Sprache
- **THEN** enthalten die Nutzdaten (ACK-Struktur, CSV) keine übersetzten Felder; CSV bleibt englisch
