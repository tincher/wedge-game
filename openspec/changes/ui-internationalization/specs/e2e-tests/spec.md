## ADDED Requirements

### Requirement: E2E-Suite ist sprachdeterministisch und deckt i18n ab

Die E2E-Suite SHALL die Anzeigesprache deterministisch steuern: Alle bestehenden Specs laufen mit festgelegter Sprache Deutsch (etwa über eine geteilte Helper-Funktion, die vor dem ersten Render die Sprache setzt), damit ihre deutschen String-Assertionen stabil bleiben. Zusätzlich SHALL die Spec `app/e2e/i18n.spec.js` die Sprachumschaltung und die lokalen Formate gegen das gebaute Bundle prüfen: Umschalten in den Einstellungen auf Englisch mit sichtbarer Änderung ohne Neuladen, `lang`-Attribut des Dokuments, englisches Datums-/Zahlenformat und der zweisprachige Options-Titel („Deutsch" / „English"). Gemeinsame Helfer SHALL in `app/e2e/helpers/` liegen (Voice-Mocks wie `app/e2e/helpers/voiceMocks.js` bleiben unberührt; ein Sprach-Pinning-Helfer wird analog strukturiert).

#### Scenario: Alle E2E-Tests laufen grün

- **WHEN** `cd app && npm run test:e2e` ausgeführt wird
- **THEN** bestehen alle Tests der Suite (0 failures), inklusive `i18n.spec.js`

#### Scenario: Umschalten auf Englisch ist sichtbar

- **WHEN** der i18n-Test in den Einstellungen die Sprache auf „English" stellt
- **THEN** sind die Einstellungs-Beschriftungen ohne Seitenneuladen englisch und das Dokument trägt `lang="en"`

#### Scenario: Bestehende Specs bleiben auf Deutsch deterministisch

- **WHEN** eine bestehende Spec (z. B. `app/e2e/sync.spec.js`) läuft, deren Browsersprache im Runner Englisch wäre
- **THEN** erzwingt der Sprach-Pinning-Helfer Deutsch, und die deutschen String-Assertionen der Spec treffen weiterhin zu

#### Scenario: Formate im Englischen

- **WHEN** der i18n-Test nach dem Umschalten eine Sessions-Historie mit hinterlegtem Datum öffnet
- **THEN** erscheint das Datum im englischen Intl-Format und eine Dezimaldistanz mit Punkt als Trennzeichen

### Requirement: E2E belegt englische Fehler in deutscher Oberfläche

Die Playwright-Suite SHALL in der auf Deutsch gepinnten Oberfläche belegen, dass Fehlermeldungen englisch sind: Ein fehlgeschlagener Server-Export in `app/e2e/server-csv-export.spec.js` (bzw. der bestehenden Settings-Spec) zeigt einen englischen Fehlertext und kein deutsches Fehlerfragment, während die umgebenden Beschriftungen deutsch bleiben. `app/e2e/sync.spec.js` prüft denselben Grundsatz für den fehlgeschlagenen Sync in der deutschen Oberfläche. Die bestehenden deutschen Assertions für Beschriftungen, Erfolgs- und Statusmeldungen bleiben unverändert; das Sprach-Pinning über `app/e2e/helpers/lang.js` bleibt bestehen.

#### Scenario: Server-Export scheitert in deutscher Oberfläche

- **WHEN** die deutsch gepinnte Spec den Server-Export gegen einen nicht erreichbaren Server auslöst
- **THEN** enthält die Export-Meldung den englischen Text (z. B. „Export failed: … unreachable …") und kein deutsches Fehlerfragment wie „nicht erreichbar", und die umgebenden Einstellungs-Texte sind weiterhin deutsch

#### Scenario: Sync scheitert in deutscher Oberfläche

- **WHEN** die deutsch gepinnte Spec einen Sync gegen einen nicht erreichbaren Server auslöst
- **THEN** ist der Fehlerbanner-Text englisch, während Buttons und Statuszeilen der Oberfläche deutsch bleiben

