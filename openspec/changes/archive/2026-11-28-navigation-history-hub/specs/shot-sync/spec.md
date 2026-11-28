# Shot Sync Specification

## ADDED Requirements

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
