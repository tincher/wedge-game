# shot-sync Specification

## Purpose
Überträgt die lokal aufgezeichneten Übungsdaten automatisch oder manuell zum konfigurierten Server und markiert sie erst nach gesicherter Bestätigung als synced – Datenverlust ist ausgeschlossen; eine optionale Aufbewahrung entfernt nur bestätigte, alte Sessions und nur bei erreichbarem Server.

## Requirements

### Requirement: Sync-Konfiguration, standardmäßig aus

Sync SHALL in den Einstellungen konfigurierbar und standardmäßig **aus** sein. Zum Aktivieren SHALL der Nutzer eine Server-URL (Default: vorgefüllt mit der öffentlichen Cloudflare-URL des eigenen Deployments; Self-Hoster tragen ihre eigene URL ein; Entwicklung: `tincher.de`) und das Shared Secret eingeben; die App bietet einen Verbindungstest (Health-Endpunkt). Ist Sync nicht konfiguriert oder aus, findet kein Sync statt und die App verhält sich vollständig lokal. Eine leere URL gilt als "nicht konfiguriert" – die URL muss immer explizit gesetzt sein (kein same-origin-Fallback auf `/api`).

#### Scenario: Frische Installation ist offline-first

- **WHEN** die App frisch installiert ist
- **THEN** ist Sync aus, es werden keine Netzwerkzugriffe für Sync unternommen, und alle Funktionen arbeiten lokal

#### Scenario: Sync aktivieren

- **WHEN** der Nutzer Sync aktiviert, eine Server-URL und das Secret eingibt und den Verbindungstest auslöst
- **THEN** zeigt die App das Ergebnis des Tests (erreichbar/Fehler), ohne lokale Daten zu verändern

### Requirement: Automatische Sync-Auslöser

Bei konfiguriertem, aktiviertem Sync SHALL die App automatisch synchronisieren: (a) beim Öffnen der App, wenn das Gerät online ist, und (b) am Ende jeder Session, wenn das Gerät online ist. Zusätzlich SHALL ein manueller Upload-Button mit Anzeige der ausstehenden Datensätze bestehen. Während eines Uploads ist kein zweiter gleichzeitig möglich (Inflight-Guard).

#### Scenario: Sync beim App-Öffnen

- **WHEN** die App mit aktiviertem Sync und bestehender Netzwerkverbindung geöffnet wird und pending-Datensätze existieren
- **THEN** startet automatisch ein Upload der pending-Datensätze

#### Scenario: Sync am Session-Ende

- **WHEN** der Nutzer eine Session beendet und das Gerät online ist (Sync aktiviert)
- **THEN** startet automatisch ein Upload der pending-Datensätze

#### Scenario: Offline bleibt alles lokal

- **WHEN** die App offline geöffnet oder eine Session offline beendet wird
- **THEN** findet kein Sync statt, alle Daten bleiben lokal pending, und der Spielflow ist uneingeschränkt nutzbar

### Requirement: Bestätigungsbasierte Markierung statt Löschung

Nach erfolgreicher Antwort (HTTP 200 mit ACK-Listen) SHALL die App lokal exakt die Datensätze als `synced` markieren, deren IDs in den ACK-Listen enthalten sind – und niemals andere. Der Sync-Vorgang selbst löscht keine lokalen Daten.

#### Scenario: Nur bestätigte Datensätze werden markiert

- **WHEN** der Server 10 von 15 gesendeten Schlag-IDs bestätigt
- **THEN** markiert die App genau diese 10 Schläge als `synced`; die übrigen 5 bleiben `pending`

#### Scenario: Voll-Upload lässt Historie intakt

- **WHEN** alle gesendeten IDs bestätigt wurden
- **THEN** sind keine `pending`-Datensätze mehr vorhanden, alle bleiben lokal gespeichert und die App zeigt eine Erfolgsmeldung mit Zeitpunkt und Anzahl

### Requirement: Kein Datenverlust bei Fehlern

Bei Netzwerkfehlern, Timeouts, HTTP-Fehlerstatus (inkl. 401), ungültigen oder unvollständigen Antworten MUST die App alle lokalen Daten unverändert behalten (Status `pending`) und eine verständliche Fehlermeldung anzeigen; ein erneuter Sync bleibt möglich.

#### Scenario: Sync im Flugmodus schlägt fehl

- **WHEN** ein Sync bei ausgeschaltetem Netzwerk ausgelöst wird
- **THEN** zeigt die App eine Fehlermeldung und alle Datensätze bleiben lokal als `pending` erhalten

#### Scenario: Falsches Secret

- **WHEN** der Server den Sync mit 401 ablehnt
- **THEN** bleiben alle Daten lokal unverändert und die App zeigt eine verständliche Fehlermeldung (Hinweis auf URL/Secret)

### Requirement: Speichermodus und Aufbewahrung

Die App SHALL einen Speichermodus anbieten: "local first" (Default) behält alle Daten dauerhaft lokal; "minimal local" entfernt synced Sessions, die älter als die Aufbewahrungsfrist sind. Die Frist SHALL konfigurierbar sein (Default 30 Tage), bemessen ab dem Startzeitpunkt der Session. Entfernt SHALL ausschließlich werden: (a) nur Sessions mit Status `synced` (inkl. ihrer Schläge), (b) nur nach erfolgreichem Server-Kontakt (Sync/Verbindungstest), (c) nur im Modus "minimal local". Ist Sync aus oder der Server nicht erreichbar, wird nichts entfernt; unsynced Daten werden nie automatisch entfernt.

#### Scenario: Local first behält alles

- **WHEN** der Speichermodus "local first" ist und Sessions synced sind
- **THEN** bleiben alle Sessions und Schläge dauerhaft lokal gespeichert

#### Scenario: Minimal local räumt nach erfolgreichem Sync auf

- **WHEN** der Modus "minimal local" mit Frist 30 Tage ist, eine synced Session 40 Tage alt ist und ein Sync erfolgreich war
- **THEN** wird diese Session mit ihren Schlägen lokal entfernt; neuere und unsynced Sessions bleiben

#### Scenario: Server nicht erreichbar – keine Entfernung

- **WHEN** der Modus "minimal local" ist, aber der Server nicht erreichbar ist
- **THEN** wird nichts lokal entfernt, auch keine alten synced Sessions

#### Scenario: Frist konfigurieren

- **WHEN** der Nutzer die Aufbewahrungsfrist auf 60 Tage setzt
- **THEN** werden im Modus "minimal local" erst synced Sessions entfernt, die älter als 60 Tage sind

### Requirement: Sync-Status-Anzeige

Die App SHALL den Zeitpunkt und die Anzahl der Datensätze des letzten erfolgreichen Syncs dauerhaft anzeigen, sowie die Anzahl ausstehender Datensätze.

#### Scenario: Letzter Sync sichtbar

- **WHEN** der Nutzer den Sync-Bereich nach einem erfolgreichen Sync öffnet
- **THEN** sieht er Zeitpunkt und Anzahl der zuletzt übertragenen Datensätze, auch nach einem App-Neustart

### Requirement: Nachgereichtes Session-Ende erreicht den Server

Eine Session kann bereits synchronisiert worden sein, während sie noch offen war. Wird sie später lokal geschlossen (regulär oder automatisch nach 24 Stunden), SHALL der nächste Sync ihr `endedAt` nachreichen. Der Server MUST einen erneuten Batch mit derselben Session-ID annehmen und `ended_at` aktualisieren, ohne andere gespeicherte Felder der Session zu verändern oder einen Fehler zu melden. Ein späterer Batch ohne `endedAt` MUST ein bereits gespeichertes Ende nicht löschen. Die lokale Markierung bleibt bestätigungsbasiert (`synced` erst nach ACK).

#### Scenario: Offene Session wird nachträglich beendet

- **WHEN** eine offene Session bereits mit `endedAt: null` synchronisiert wurde, später automatisch geschlossen wird und der nächste Sync sie erneut sendet
- **THEN** aktualisiert der Server `ended_at` auf den nachgereichten Zeitpunkt, die Session bleibt einmalig, und der Client markiert sie nach ACK als `synced`

#### Scenario: Ein Ende wird nicht durch null gelöscht

- **WHEN** der Server bereits ein `ended_at` für eine Session gespeichert hat und ein weiterer Batch dieselbe Session ohne `endedAt` sendet
- **THEN** bleibt das gespeicherte `ended_at` unverändert

#### Scenario: Server-Test deckt den Upsert ab

- **WHEN** `varlock run -- uv run --project server pytest` ausgeführt wird
- **THEN** prüft `server/tests/test_db.py` den Session-Upsert (`ended_at` gesetzt, andere Felder unverändert, `null` löscht kein Ende) und alle Server-Tests sind grün
