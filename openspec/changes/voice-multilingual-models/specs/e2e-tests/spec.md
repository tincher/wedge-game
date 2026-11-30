## ADDED Requirements

### Requirement: E2E-Suite simuliert Modell-Status ohne Netzwerk

Die E2E-Suite SHALL den Zustand der Voice-Modell-Liste deterministisch ohne echten Modell-Download simulieren: Der bestehende Mock `window.__E2E_VOICE_MOCK__` (Helfer `app/e2e/helpers/voiceMocks.js`) wird um eine konfigurierbare Modell-Verfügbarkeit (geladene Modell-Schlüssel, simulierter Download-Fortschritt) erweitert, sodass Specs geladene, partiell geladene und leere Zustände ohne Netzwerk prüfen. Keine Spec darf das Herunterladen eines echten Modells auslösen. Neue Spec `app/e2e/voice-models.spec.js`: UI Englisch mit englischem Modell (Mock-Transkript „seventy three" → 73), UI Englisch mit nur deutschem Modell (Mock-Transkript „dreiundsiebzig" → 73, Parsing folgt dem Modell), und fehlendes Modell (Fehlermeldung mit Link → Navigation in die Einstellungen, Download-Aktion simuliert Erfolg).

#### Scenario: Alle E2E-Tests laufen grün

- **WHEN** `cd app && npm run test:e2e` ausgeführt wird
- **THEN** bestehen alle Tests der Suite (0 failures), inklusive `voice-models.spec.js`, ohne jeden Modell-Download

#### Scenario: Englische Erkennung mit englischem Modell

- **WHEN** die UI auf Englisch gestellt ist, das englische Modell als geladen gemockt wird und der Test das Transkript „seventy three" einspielt
- **THEN** erscheint der Wert 73 im Bestätigungs-Countdown (`.confirm-value`)

#### Scenario: Fehlendes Modell führt in die Einstellungen

- **WHEN** kein Modell geladen ist und der Nutzer in der Session die Spracherkennung auslöst
- **THEN** erscheint die englische Fehlermeldung mit lokalisiertem Link/Button, der Test navigiert per Klick in die Einstellungen zur Modell-Liste, und der simulierte Download schließt erfolgreich ab

#### Scenario: Download blockiert den Session-Flow nicht

- **WHEN** ein simulierter Modell-Download läuft und der Nutzer parallel Numpad-Eingaben tätigt
- **THEN** funktioniert die manuelle Eingabe unverändert (manuelle Eingabe hat Vorrang)
