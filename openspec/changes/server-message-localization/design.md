## Context

Die API erzeugt Meldungen heute als deutsche Inline-Literale: `server/src/server/api/auth.py` (drei 401-Fälle) und `server/src/server/api/__init__.py` (Export-404). Der Endpunkt-Code ist eine App-Fabrik mit optionalem Storage-Injection-Punkt für Tests (`create_app(storage=…)`), pytest existiert bereits. Client-seitig laufen alle Requests über `app/src/sync/syncService.js` (`authHeaders`/fetch-Helfer). Siehe proposal.md – Why.

## Goals / Non-Goals

**Goals:**

- Ein zentraler, katalogisierter Ort für Server-Nutzertexte; Endpunkte wählen nur noch Schlüssel + Sprache.
- Deterministische Sprachauswahl allein aus `Accept-Language`, Default Deutsch (Zero-Diff für Bestandsclients).
- Client sendet die aktive UI-Sprache; keine UI-Änderungen.

**Non-Goals:**

- CSV-Inhalte/Dateinamen (bleiben englisch), FastAPI-Standard-422-Feldmeldungen, `docs`-Beschreibungen, Log-Sprache, weitere Sprachen als de/en, i18n-Framework auf dem Server.

## Decisions

1. **Leichtgewichtiger Katalog, kein Framework:** `server/src/server/messages.py` mit `MESSAGES: dict[str, dict[str, str]]` (Schlüssel → {de, en}) und `msg(key, lang)`; Sprachwahl `resolve_lang(accept_language)` nach der Regel `en* → en`, sonst `de`. FastAPI-Dependency `Locale = Depends`-Variante oder expliziter `Request`-Parameter pro Endpunkt – entschieden: ein kleiner Helper, der den `Request`-Header liest, weil nur vier Meldungen existieren. Alternative (Babel/`fastapi-sqlite-i18n`-artige Pakete) verworfen: zu viel für vier Strings, `pyproject`-Fußabdruck minimieren.
2. **Keys statt formatierter Strings:** Der 404-Text bleibt parametrisiert (`session_not_found` + ID), damit die Session-ID sichtbar bleibt; die ID wird nicht übersetzt.
3. **Client-Header:** `syncService.js` ergänzt in `authHeaders()` (bzw. dem zentralen fetch-Helfer) `Accept-Language: <i18n.language>`; der Wert kommt aus dem i18n-Modul aus `ui-internationalization`. Fehlt dieses (Reihenfolge unabhängig), gilt `navigator.language`-Kurzcode. health/Testrequest nutzen denselben Helfer.
4. **Tests:** pytestparametrisiert über (`header`, `expected`)-Tupel für 401 (kein/falsches Secret, nicht konfiguriert) und 404. Der E2E-Smoke-Block in `deployment.spec.js` fährt nur mit `E2E_BASE_URL` (Bestehendemuster), nutzt `fetch`-Request gegen `/api/sync`.

## Risks / Trade-offs

- **Zwei Quellen für dasselbe Deutsch** (App-Katalog vs. Server-Katalog) können stilistisch auseinanderlaufen; hingenommen, weil der Server bewusst ohne App-Abhängigkeit bleibt. Ein pytest-Test hält die deutschen Texte an „Schlüssel existiert in de und en" gebunden.
- **Header-Only-Ermittlung ignoriert Nutzerpräferenz außerhalb der UI** (Browser-Liste mit Qualitätsfaktoren) – bewusst schlank: `en*` vs. Rest, keine vollständige HTTP-Verhandlung mit Qualitätsfaktoren.
- **Log-Redaktion/`@sensitive`-Regeln bleiben unberührt** – Meldungen enthalten keine Secret-Werte (nur statischer Text plus Session-ID).
