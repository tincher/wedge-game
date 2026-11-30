## ADDED Requirements

### Requirement: Boot-Texte folgen der Browsersprache

Alle statischen Texte der Boot-Phase (Ladezeile, Aktions-Beschriftungen, `noscript`-Hinweis) SHALL in Deutsch oder Englisch erscheinen, bestimmt nach der Browsersprache (`de*` → Deutsch, sonst Englisch); die Entscheidung MUST ohne Netzwerkzugriff und ohne geladenes App-Modul fallen können. Fehler- und Diagnosetexte der Boot-Fehlerfläche (Überschrift, Ursache, Eskalation, Detailzeile, technische Details) SHALL dagegen unabhängig von der Browsersprache englisch sein und aus derselben englischen Quelle wie die App-Fehler stammen (siehe `internationalization`). Sobald die App gerendert hat, SHALL die Boot-Textsprache der aktiven UI-Sprache folgen. Das `lang`-Attribut des ausgelieferten HTML SHALL vor dem ersten App-Render der ermittelten Sprache entsprechen.

#### Scenario: Englischer Browser zeigt englische Ladezeile

- **WHEN** die App mit Browsersprache `en-US` geladen wird und das App-Modul noch nicht ausgeführt wurde
- **THEN** zeigt die Boot-Anzeige ihre Ladezeile auf Englisch, und das Dokument trägt `lang="en"`

#### Scenario: Deutscher Browser unverändert

- **WHEN** die App mit Browsersprache `de-DE` geladen wird
- **THEN** zeigt die Boot-Anzeige „Wird geladen …" wie bisher

#### Scenario: Ohne JavaScript bleibt die zweisprachige Erklärung

- **WHEN** JavaScript deaktiviert ist
- **THEN** erklärt die `noscript`-Seite in Deutsch und Englisch, dass Wedge Game JavaScript benötigt

#### Scenario: Watchdog-Fehler sind immer englisch

- **WHEN** der Boot-Watchdog nach Timeout die Fehlerfläche zeigt, egal ob die Browsersprache Deutsch oder Englisch ist
- **THEN** sind Überschrift, Erklärung und Detailzeile der Fehlerfläche englisch, während die Ladezeile der Browsersprache folgt und die „Erneut laden"-Aktion lokalisiert bleibt; roher Fehlertext bleibt ausschließlich im Details-Bereich
