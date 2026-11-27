# Proposal

## Why

Die auf dem Server trainierten Modelle sollen die Ziel-Ansagen in der App steuern: Distanzen mit hoher Fehlschlag-Häufigkeit werden häufiger angesagt. Das Modell läuft dabei ausschließlich lokal in der App – trainiert wird weiterhin nur auf dem Server; die App zeichnet alle Schläge unverändert auf, damit das nächste Training bessere Daten hat.

## What Changes

- **Modell-Download per Knopfdruck**: Im Session-Setup kann für den gewählten Schläger das aktuelle Modell vom Server geladen werden (`GET /api/model/{club_id}`); es wird lokal in IndexedDB abgelegt (inkl. Abrufzeitpunkt)
- **Modellgestützte Ziel-Ansage**: Ist ein Modell für den aktiven Schläger vorhanden, wird die Ziel-Distanz nach den Modell-Gewichten gezogen (Explorations-Anteil ist bereits im Modell enthalten); ohne Modell bleibt es bei uniform random
- **Einheiten-Brücke**: Das Modell liefert Distanzen in Metern; die Ansage erfolgt in der aktiven Anzeige-Einheit (Umrechnung wie bisher)
- **Modell-Status in der UI**: Anzeige, ob ein Modell aktiv ist, mit Erzeugungsdatum und Stichprobengröße; Hinweis, wenn die Modell-Range von der aktuell konfigurierten Range abweicht; erneutes Laden aktualisiert das Modell
- **Aufzeichnung läuft weiter**: Jeder modellgestützte Schlag wird wie bisher lokal gespeichert (Sync-Status `pending`) – die App trainiert niemals selbst

## Capabilities

### New Capabilities

- `e2e-tests`: Playwright-E2E-Abdeckung des Changes (siehe `specs/e2e-tests/spec.md`)

- `model-guided-targets`: Modellgestützte Auswahl der Ziel-Distanz mit lokalem Modell-Cache, Random-Fallback und transparenter Statusanzeige

### Modified Capabilities

Keine – `practice-session` definiert die Ziel-Auswahl bereits mit der Einschränkung "sofern kein adaptives Modell aktiv ist"; diese Capability liefert genau diesen Modell-Fall.

## Impact

- `app/`: Modul für Modell-Abruf/-Ablage (IndexedDB-Store `models`), Sampling-Modul, UI-Erweiterung im Session-Setup, Eingriff in die Ziel-Auswahl der State Machine
- Keine Server-Änderungen (Endpunkte kommen aus `training-pipeline`)
- Baut auf `app-core-game` (Spielflow, Einheiten) und `training-pipeline` (Modell-Contract) auf; Upload bleibt unverändert (`server-sync`)
