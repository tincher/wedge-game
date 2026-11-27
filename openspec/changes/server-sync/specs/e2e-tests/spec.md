# Spec Delta

## ADDED Requirements

### Requirement: E2E-Suite deckt den App-seitigen Sync-Flow ab

Die Playwright-E2E-Suite (`app/e2e/sync.spec.js`) SHALL den Sync gegen einen gemockten Server testen: `page.route('**/api/health', …)` und `page.route('**/api/sync', …)` liefern kontrollierte Antworten (200 + ACK-Listen bzw. 401), sodass kein echter Server nötig ist. Geprüft werden Auto-Sync beim Session-Ende, Keep-and-Mark (keine Löschung), Fehlerpfade und die Aufbewahrung.

#### Scenario: Alle E2E-Tests laufen grün
- **WHEN** `cd app && npm run test:e2e` ausgeführt wird
- **THEN** bestehen alle Tests der Suite (0 failures), inklusive `sync.spec.js`

#### Scenario: Auto-Sync am Session-Ende mit ACK-Markierung
- **WHEN** Sync in den Einstellungen aktiviert ist (URL + Secret), `POST /api/sync` mit 200 und ACK-Listen antwortet, 2 Schläge aufgezeichnet und die Session beendet wird
- **THEN** wird genau ein `POST /api/sync` mit `Authorization: Bearer <secret>` und dem Batch (Clubs, Sessions, Schläge) gesendet; danach sind die Schläge lokal als `synced` markiert und weiterhin in der Historie sichtbar (nichts gelöscht); die Statusanzeige zeigt den letzten erfolgreichen Sync

#### Scenario: Kein Sync wenn deaktiviert oder offline
- **WHEN** Sync deaktiviert ist oder `context.setOffline(true)` aktiv ist und eine Session beendet wird
- **THEN** wird kein Request an `/api/sync` gesendet; die Schläge bleiben `pending`

#### Scenario: 401 lässt alle Daten unverändert
- **WHEN** `/api/sync` mit 401 antwortet
- **THEN** erscheint eine verständliche Fehlermeldung; alle Schläge bleiben lokal `pending` und sichtbar; keine Löschung

#### Scenario: Server nicht erreichbar lässt Daten unverändert
- **WHEN** `/api/sync` nicht antwortet (Route aborted / offline)
- **THEN** erscheint eine Fehlermeldung; der lokale Datenbestand ist unverändert

#### Scenario: Verbindungstest in den Einstellungen
- **WHEN** in den Sync-Einstellungen auf "Verbindung testen" geklickt wird und `/api/health` `{"status":"ok"}` liefert bzw. nicht erreichbar ist
- **THEN** zeigt die UI "erreichbar" bzw. eine Fehlermeldung

#### Scenario: "minimal local" entfernt alte synced Sessions nach erfolgreichem Sync
- **WHEN** Speichermodus "minimal-local" mit Frist 0 Tagen eingestellt ist, eine Session gesynct wurde und danach ein erfolgreicher Sync läuft
- **THEN** ist die gesyncte Session (inkl. ihrer Schläge) aus der lokalen Historie entfernt; bei "local first" oder offline bleibt sie erhalten

#### Scenario: Manueller Sync-Button
- **WHEN** trotz aktiviertem Sync der manuelle Button "Jetzt synchronisieren" geklickt wird
- **THEN** wird ein Sync ausgelöst (gleiche Request-/ACK-Prüfung wie beim Auto-Sync)
