## ADDED Requirements

### Requirement: Abschnitt Sprachmodelle in den Einstellungen

Die Einstellungsseite SHALL einen Abschnitt „Sprachmodelle" mit einer Zeile pro verfügbarem Voice-Modell (Name in der Modell-Sprache, etwa „Deutsch", „English", plus Sprachkürzel) anzeigen. Jede Zeile SHALL den Status (nicht geladen / lädt mit Fortschrittsanzeige / geladen samt Größe) und eine einzige Handlungs-Primary-Aktion tragen: „Herunterladen" bzw. „Löschen". Downloads und Löschungen dürfen ausschließlich über diese Aktionen ausgelöst werden; ein impliziter Download beim Aktivieren der Spracheingabe oder beim Start einer Voice-Session MUST nicht stattfinden.

#### Scenario: Modell-Status ist sichtbar

- **WHEN** der Nutzer die Einstellungen öffnet und nur das deutsche Modell ist geladen
- **THEN** zeigt die englische Zeile „Herunterladen" und die deutsche Zeile „Geladen" mit Größe und „Löschen"

#### Scenario: Download mit Fortschritt

- **WHEN** der Nutzer „Herunterladen" für ein Modell auslöst
- **THEN** zeigt die Zeile einen Fortschritt, ohne dass andere Screens blockiert werden, und nach Abschluss „Geladen"

#### Scenario: Löschen mit nächstem Nutzen sofort

- **WHEN** der Nutzer ein geladenes Modell löscht und danach eine Voice-Session startet
- **THEN** verhält sich die App wie ohne geladene Modelle dieses Modells (Fehlermeldung mit Link, sofern kein anderes Modell geladen ist)

#### Scenario: Spracheingabe aktivieren lädt nichts

- **WHEN** der Nutzer den Schalter „Spracheingabe" aktiviert, aber kein Modell geladen hat
- **THEN** bleibt die Modell-Liste unverändert (kein Download), und der Hinweis auf die Modell-Liste erscheint dort, wo die Erkennung den Fehler meldet
