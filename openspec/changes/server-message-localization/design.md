## Context

Die API erzeugt Meldungen heute als Inline-Literale: `server/src/server/api/auth.py` (drei 401-Fälle) und `server/src/server/api/__init__.py` (Export-404). Der Endpunkt-Code ist eine App-Fabrik mit optionalem Storage-Injection-Punkt für Tests (`create_app(storage=…)`), pytest existiert bereits. Client-seitig laufen alle Requests über `app/src/sync/syncService.js` (`serverHeaders`/fetch-Helfer). Die Nutzerentscheidung „Fehler sind immer englisch" macht eine per-Request-Sprachwahl überflüssig. Siehe proposal.md – Why.

## Goals / Non-Goals

**Goals:**

- Ein zentraler, englischer Ort für Server-Fehlermeldungen; Endpunkte nennen nur noch einen Schlüssel.
- Keine Sprachverhandlung: `Accept-Language` wird nicht gelesen, kein Default, keine Übersetzung.
- Identische Statuscodes/Header/Texte mit und ohne Sprachheader; die App sendet keinen Header mehr.
- Deutsche Oberfläche: deutsche Beschriftungen, englische Fehlertexte.

**Non-Goals:**

- CSV-Inhalte/Dateinamen (bleiben englisch), FastAPI-Standard-422-Feldmeldungen, `docs`-Beschreibungen, Log-Sprache, weitere Sprachen, i18n-Framework auf dem Server.
- Client-seitige Fehlertexte: Sie kommen aus dem englischen `errors`-Katalog der App (`ui-internationalization`), nicht aus dem Server.

## Decisions

1. **Englischer Katalog, kein Framework:** `server/src/server/messages.py` enthält `MESSAGES: dict[str, str]` (Schlüssel → englischer Text) und `msg(key, **params)`; es gibt keinen Sprachparameter, kein `resolve_lang` und kein Request-Header-Parsing. Die vier bestehenden Meldungen bleiben als Schlüssel erhalten, damit Statuscodes und Texte stabil bleiben. Alternative (de/en-Katalog plus `Accept-Language`) wurde verworfen: widerspricht der Regel „Fehler sind immer englisch", verdoppelt die Pflege und macht Tests und Client-Header komplexer.
2. **Keys statt formatierter Strings:** Der 404-Text bleibt parametrisiert (`session_not_found` + ID), damit die Session-ID sichtbar bleibt; die ID wird nicht übersetzt.
3. **Client ohne Sprachheader:** `serverHeaders()` in `syncService.js` enthält nur noch `Authorization` (wenn ein Secret gesetzt ist); die Helfer `acceptLanguage`/`shortLanguage` entfallen. `Content-Type` bleibt am Sync-Body. Sync, Health-Test und Export teilen den Helfer unverändert.
4. **Tests:** pytest prüft für jede Meldung dieselbe Antwort mit `Accept-Language: de`, `en` und ohne Header (Status, Header, Text identisch). Der E2E-Smoke in `deployment.spec.js` fährt nur mit `E2E_BASE_URL` (bestehendes Muster) und sendet denselben 401-Fall mit und ohne Header; die Client-Spec prüft den englischen Export-Fehler in deutscher Oberfläche.

## Risks / Trade-offs

- **Deutsche Oberfläche zeigt englische Fehler:** Bewusste Nutzerentscheidung; die Spec (`internationalization`) grenzt die Grenze ab (Fehler/Diagnose englisch, Beschriftungen/Erfolg/Status lokalisiert). Die Tests pinnen diese Grenze in beiden Oberflächensprachen.
- **Englischer Text ist die einzige Quelle:** Eine spätere Mehrsprachigkeit der Fehler würde einen neuen Change erfordern; das ist gewollt (Fehler bleiben stabil und maschinennah lesbar).
- **Log-Redaktion/`@sensitive`-Regeln bleiben unberührt** – Meldungen enthalten keine Secret-Werte (nur statischer Text plus Session-ID).
