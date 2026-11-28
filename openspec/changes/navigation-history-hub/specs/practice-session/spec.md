# Practice Session Specification

## MODIFIED Requirements

### Requirement: Session jederzeit über Button beenden

Die App SHALL in jedem Zustand der laufenden Session einen „Beenden“-Button anbieten, über den der Nutzer die Session abschließen kann. Der Button SHALL im Kopf der Session rechts als sekundäre Aktion mit mindestens 44 px Trefferfläche stehen und MUST NOT im unteren Aktionsblock der Schlag-Schleife liegen, damit ein Tipp auf die primäre Aktion („Weiter“, „Bestätigen“) die Session nicht beenden kann. Die Trefferzahl SHALL im Kopf sichtbar bleiben. Beim Beenden wird die laufende Aufnahme gestoppt.

#### Scenario: Beenden während Spracherkennung

- **WHEN** der Nutzer während der Korrektur-Phase „Beenden“ tippt
- **THEN** wird der aktuelle Entwurf verworfen, die Aufnahme gestoppt und die Session beendet

#### Scenario: Beenden im Eingabemodus

- **WHEN** die Session im Eingabemodus (`awaiting-result`) ist
- **THEN** steht `#end-session` im Kopf oben rechts, „Weiter“ ist die primäre Aktion am unteren Ende, und „Beenden“ ist nicht Teil des unteren Aktionsblocks

#### Scenario: Fehlgriff auf der primären Aktion beendet nichts

- **WHEN** der Nutzer im Eingabemodus die primäre Aktion „Weiter“ tippt
- **THEN** wechselt die Session in den Bestätigungs-Countdown und bleibt geöffnet

#### Scenario: Beenden im Countdown

- **WHEN** der Nutzer während des Bestätigungs-Countdowns „Beenden“ im Kopf tippt
- **THEN** wird die Session beendet und die Zusammenfassung angezeigt

#### Scenario: Kopf-Aktion ist ausreichend groß

- **WHEN** der Test die laufende Session bei 390×844 öffnet
- **THEN** ist `#end-session` mindestens 44 px hoch, liegt vollständig im Kopf und ist vom unteren Aktionsblock getrennt
