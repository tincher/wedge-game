## Why

Die vom FastAPI-Server erzeugten, im UI sichtbaren Meldungen (Sync-Autorisierung 401, Export-404 „Session … nicht gefunden.") sind fest deutsch (`server/src/server/api/auth.py`, `__init__.py`). Die Nutzerentscheidung lautet: Fehler- und Diagnosemeldungen sind immer englisch, auch in der deutschen Oberfläche – nur die umgebenden Screen-Texte sind lokalisiert. Eine sprachabhängige Server-Meldung (Deutsch/Englisch nach `Accept-Language`) widerspricht dieser Regel und erzeugt zudem zwei Pflegepfade für denselben Text.

## What Changes

- **Serverseitige Fehlermeldungen werden englisch-only:** Alle nutzersichtbaren `detail`-Texte der API (Sync/Auth-401, Export-404) liegen zentral in `server/src/server/messages.py` und existieren nur noch auf Englisch. Der Server wertet keinen `Accept-Language`-Header aus; Statuscodes, Header und Antwortstruktur bleiben für alle Requests identisch.
- **Keine Sprachverhandlung, kein Sprachheader:** Die App sendet bei Sync, Verbindungstest und Server-Export kein `Accept-Language` mehr. Die deutsche Oberfläche zeigt weiterhin deutsche Beschriftungen und dazu englische Fehlertexte.
- **CSV-Inhalte bleiben englisch** (bewusste Entscheidung; Nicht-Ziel dieses Changes). FastAPI-Standardtexte (422-Feldvalidierung) werden nicht zusätzlich katalogisiert.

## Capabilities

### New Capabilities

- `server-localization`: Nutzersichtbare Server-Fehlermeldungen sind immer englisch (eine zentrale englische Quelle, kein Sprachheader); Datenverträge bleiben sprachunabhängig.

### Modified Capabilities

- `e2e-tests`: Smoke-/CI-Schritte belegen gegen den gestarteten Stack, dass derselbe Abweisungsfall mit und ohne `Accept-Language` identisch englisch antwortet, ergänzt um die lokale pytest-Abdeckung und die deutsch gepinnte Client-Spec mit englischem Export-Fehler.

## Impact

- **`server/`**: `server/src/server/messages.py` wird auf einen englischen Katalog vereinfacht (kein `resolve_lang`/Request-Parsing), `auth.py` und `__init__.py` verwenden die englischen Texte; `server`-Tests (pytest) prüfen Englisch mit `de`-, `en`- und ohne Header bei identischen Statuscodes.
- **`app/`**: `syncService.js`/Export-Aufrufe senden keinen `Accept-Language`-Header mehr; keine UI-Änderung (der englische Fehlertext kommt aus dem App-Fehlerkatalog).
- **Keine Änderung**: API-Verträge/Statuscodes, `.env.schema`, Sync-Payload, CSV-Format.
- **Reihenfolge**: Nach `ui-internationalization`, weil der App-Fehlerkatalog (`errors`) die englischen Texte für Client-Fehler und den Server-Export bereitstellt.
