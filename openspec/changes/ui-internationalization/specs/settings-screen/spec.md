## ADDED Requirements

### Requirement: Auswahl der Anzeigesprache

Die Einstellungsseite SHALL eine Auswahl für die Anzeigesprache anbieten mit den Optionen „Deutsch" und „English" (nativ beschriftet, unabhängig von der aktuell aktiven Sprache). Die Auswahl SHALL die active Sprache unmittelbar beim Wechseln anzeigen (ohne Neuladen, ohne Bestätigungs-Button) und dauerhaft speichern. Die Index-Zusammenfassung der Einstellungen SHALL die aktuell aktive Anzeigesprache nennen.

#### Scenario: Sprache wählen wirkt sofort

- **WHEN** der Nutzer in den Einstellungen die Anzeigesprache von „Deutsch" auf „English" umstellt
- **THEN** ist die Oberfläche ohne Neuladen englisch, und beim Zurückkehren auf die Einstellungs-Index zeigt die Zusammenfassung „English"

#### Scenario: Nativenamen bleiben konstant

- **WHEN** die Oberfläche englisch ist
- **THEN** heißen die Optionen der Sprachauswahl weiterhin „Deutsch" und „English"

## MODIFIED Requirements

### Requirement: Autosave für Einheit, Schwelle und Sprache

Die App SHALL Änderungen an Anzeige-Einheit, Fehlschlag-Schwelle (Modus und Wert), Anzeigesprache und Spracheingabe automatisch nach kurzer Verzögerung (Debounce, etwa 400 ms) speichern, ohne Speichern-Button. Nach erfolgreichem Speichern SHALL eine sichtbare „Gespeichert"-Rückmeldung in einer `aria-live="polite"`-Zeile erscheinen. Die Index-Zusammenfassung SHALL die gespeicherte Änderung beim Zurücknavigieren anzeigen.

#### Scenario: Einheit ändern speichert automatisch mit Rückmeldung

- **WHEN** der Nutzer Einheit und Schwelle öffnet, die Einheit ändert und zurückgeht
- **THEN** ist die Änderung gespeichert, die Zusammenfassung aktualisiert, und eine Gespeichert-Rückmeldung (aria-live polite) war sichtbar

#### Scenario: Schwelle ändern speichert ohne Button

- **WHEN** der Nutzer einen gültigen Schwellenwert eingibt und die Debounce-Verzögerung verstreicht
- **THEN** ist der Wert gespeichert und die Gespeichert-Rückmeldung sichtbar, ohne dass ein Speichern-Button geklickt wurde

#### Scenario: Anzeigesprache ändern speichert automatisch

- **WHEN** der Nutzer die Anzeigesprache umstellt und die Debounce-Verzögerung verstreicht
- **THEN** ist die Sprachwahl gespeichert, ohne dass ein Speichern-Button geklickt wurde, und die Gespeichert-Rückmeldung war sichtbar
