## Why

Die vom FastAPI-Server erzeugten, im UI sichtbaren Meldungen (Sync-Autorisierung 401, Export-404 „Session … nicht gefunden.") sind fest deutsch (`server/src/server/api/auth.py`, `__init__.py`). In einer englischsprachigen Oberfläche entstehen damit Mischscreens – gegen den Grundsatz aus `ui-internationalization`, dass alles Sichtbare übersetzt ist.

## What Changes

- **Serverseitige Meldungstexte werden katalogisiert:** Alle nutzersichtbaren `detail`-Texte der API Endpunkte (Sync/Auth, Export-Fehler) liegen in Deutsch und Englisch zentral im Server; die Sprache wird pro Request aus dem `Accept-Language`-Header ermittelt (`en*` → Englisch, sonst Deutsch; ohne/Unbekannt → Deutsch wie bisher).
- **Die App sendet `Accept-Language`:** Sync- und Export-Requests tragen die aktive UI-Sprache im Header; weitere personenbezogene Daten werden nicht übermittelt.
- **CSV-Inhalte bleiben englisch** (bewusste Entscheidung; Nicht-Ziel dieses Changes). FastAPI-Standardtexte (422-Feldvalidierung) werden nicht zusätzlich katalogisiert.

## Capabilities

### New Capabilities

- `server-localization`: Nutzersichtbare Server-Meldungen folgen der Request-Sprache (Accept-Language), mit Deutsch als Default; der Client überträgt die aktive UI-Sprache in seinen Requests.

### Modified Capabilities

- `e2e-tests`: Smoke-/CI-Schritte belegen die Lokalisierung gegen den gestarteten Stack (identische Statuscodes, unterschiedliche Meldungssprache), ergänzt um die lokale pytest-Abdeckung.

## Impact

- **`server/`**: neuer Meldungsbaustein (z. B. `server/src/server/messages.py`), `auth.py` und `__init__.py` ersetzen die deutschen Literale; `server`-Tests (pytest) decken beide Sprachen ab.
- **`app/`**: `syncService.js`/Export-Aufrufe ergänzen den Header aus `i18n.language`; keine UI-Änderung.
- **Keine Änderung**: API-Verträge/Statuscodes, `.env.schema`, Sync-Payload, CSV-Format.
- **Reihenfolge**: Unabhängig umsetzbar; sinnvoll nach `ui-internationalization`, damit der Header einen Sinn hat (vorher ist die UI ohnehin deutsch).
