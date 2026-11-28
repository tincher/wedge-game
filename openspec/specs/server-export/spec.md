# server-export Specification

## Purpose
Exportiert den serverseitig gespeicherten Datenbestand als CSV – alle Sessions oder eine einzelne – secret-geschützt und im einheitlichen, self-describing Schema, damit die vollständige Historie geräteunabhängig verfügbar ist.

## Requirements

### Requirement: Export-Endpunkt für den gesamten Bestand

Der Server SHALL `GET /api/export` bereitstellen und alle gespeicherten Schläge als CSV-Datei (Content-Type `text/csv`, UTF-8) im einheitlichen Schema ausliefern: eine Zeile pro Schlag mit Session-Metadaten, Toleranz-Feldern der Session und `within_threshold`, berechnet aus der gespeicherten Session-Schwelle (exakter, ungerundeter Check; absolut und prozentual). Sessions werden neueste zuerst ausgegeben.

#### Scenario: Alle Daten exportieren

- **WHEN** ein authentifizierter Client `GET /api/export` aufruft und 3 Sessions mit 25 Schlägen gespeichert sind
- **THEN** antwortet der Server mit einer CSV-Datei mit 25 Datenzeilen plus Header im einheitlichen Schema

#### Scenario: Treffer-Entscheidung aus gespeicherter Schwelle

- **WHEN** eine Session mit 10 % Toleranz einen Schlag Ziel 80/Ist 74 enthält und exportiert wird
- **THEN** enthält die Zeile tolerance_mode=percent, session_tolerance=10, within_threshold=yes – unabhängig von App-Einstellungen

### Requirement: Einzel-Export per Query-Parameter

Der Server SHALL `GET /api/export?session=<id>` bereitstellen und nur die Schläge dieser Session exportieren. Eine unbekannte Session-ID SHALL mit HTTP 404 beantwortet werden.

#### Scenario: Eine Session exportieren

- **WHEN** ein authentifizierter Client `GET /api/export?session=<existierende-id>` aufruft
- **THEN** enthält die CSV-Datei genau die Schläge dieser Session

#### Scenario: Unbekannte Session

- **WHEN** ein authentifizierter Client eine nicht existierende Session-ID übergibt
- **THEN** antwortet der Server mit HTTP 404 und erzeugt keine Datei

### Requirement: Secret-Schutz und Fail-Closed

Beide Export-Varianten MUST das Shared Secret per `Authorization: Bearer <secret>` prüfen. Fehlendes oder falsches Secret SHALL mit HTTP 401 beantwortet werden. Ist serverseitig kein Secret konfiguriert, MUST jeder Export abgelehnt werden (fail closed). Der Export gibt niemals Daten ohne erfolgreiche Prüfung heraus.

#### Scenario: Export ohne Secret

- **WHEN** `GET /api/export` ohne Authorization-Header aufgerufen wird
- **THEN** antwortet der Server mit HTTP 401 und ohne CSV-Daten

#### Scenario: Export mit falschem Secret

- **WHEN** `GET /api/export` mit falschem Bearer-Secret aufgerufen wird
- **THEN** antwortet der Server mit HTTP 401 und ohne CSV-Daten

#### Scenario: Server ohne konfiguriertes Secret

- **WHEN** der Server ohne konfiguriertes `WEDGE_SYNC_SECRET` läuft und ein Export aufgerufen wird
- **THEN** wird der Export abgelehnt, auch wenn der Client ein beliebiges Secret sendet

### Requirement: App-Button für den Server-Alle-Export

Die Einstellungen SHALL bei konfiguriertem Sync einen Button "Vom Server exportieren" anzeigen, der den Alle-Export des konfigurierten Servers über den Endpunkt lädt (mit Bearer-Secret) und als CSV-Datei herunterlädt. Bei Netzwerkfehlern, Nicht-Erreichbarkeit oder 401 SHALL die App eine verständliche Fehlermeldung anzeigen. Ein Einzel-Export über die App-UI ist nicht vorgesehen (API-only).

#### Scenario: Server-Export aus den Einstellungen

- **WHEN** der Nutzer bei konfiguriertem Sync "Vom Server exportieren" tippt und der Server erreichbar ist
- **THEN** wird die CSV-Datei des gesamten Server-Bestands heruntergeladen

#### Scenario: Server nicht erreichbar

- **WHEN** der Nutzer "Vom Server exportieren" tippt und der Server nicht erreichbar ist oder das Secret abgelehnt wird
- **THEN** zeigt die App eine verständliche Fehlermeldung, ohne eine Datei zu erzeugen

#### Scenario: Button ohne Sync-Konfiguration

- **WHEN** Sync nicht konfiguriert ist
- **THEN** ist der Button nicht sichtbar

### Requirement: Format und Schema identisch zum App-Export

Die CSV-Datei SHALL dasselbe Schema wie der App-Export verwenden (Spalten und Reihenfolge: `session_started, session_ended, club, mode, range_min, range_max, tolerance_mode, session_tolerance, tolerance_unit, shot_nr, target, actual, deviation, unit, within_threshold, synced`), mit Komma-Trennung, Punkt-Dezimal, ISO-8601-Zeitstempeln, UTF-8 und Header. Rohwerte SHALL in der gespeicherten Einheit ohne Rundung ausgegeben werden; `tolerance_unit` ist in beiden Modi gefüllt.

#### Scenario: Dateien sind strukturgleich

- **WHEN** eine App-Export-Datei und eine Server-Export-Datei derselben Session verglichen werden
- **THEN** haben beide dieselben Spalten und dieselben Werte (Rohwerte, Toleranz, Treffer-Entscheidung)
