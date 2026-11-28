# Session Stats Specification

## ADDED Requirements

### Requirement: Zurück und Einstellungen aus der Zusammenfassung

Die Session-Zusammenfassung SHALL im Kopf einen 44×44-px-Zurück-Chevron (`←`, zugänglicher Name „Zurück“) links und einen zentrierten, einzeiligen Titel tragen; die Kopfzeile SHALL 57 px (±1 px) hoch sein. Der Chevron SHALL zum Ursprung zurückführen: wurde die Zusammenfassung aus der Sessions-Liste geöffnet, in die Sessions-Liste; nach dem Beenden einer Session oder bei einem Deep-Link ins Setup. Der Weg MUST keinen zusätzlichen History-Eintrag anlegen; bei einem Deep-Link ohne internen Vorgänger SHALL das aktuelle Ziel durch das Setup ersetzt werden. Der Fuß SHALL genau eine primäre Aktion („Neue Session“) und die sekundären Aktionen „CSV exportieren“ und „Einstellungen“ enthalten; ein „Alle Sessions“-Button MUST NOT mehr angeboten werden. „Einstellungen“ SHALL die Einstellungen öffnen, deren Zurück-Chevron wieder in die Zusammenfassung führt.

#### Scenario: Zurück in die Sessions-Liste

- **WHEN** der Nutzer in der Sessions-Liste eine Session öffnet und in der Zusammenfassung den Zurück-Chevron tippt
- **THEN** ist wieder die Sessions-Liste sichtbar, die History-Länge ist unverändert, und die Session-URL `#/statistik/<id>` ist verlassen

#### Scenario: Zurück nach dem Session-Ende

- **WHEN** der Nutzer eine Session beendet und in der Zusammenfassung den Zurück-Chevron tippt
- **THEN** ist wieder das Setup sichtbar

#### Scenario: Deep-Link-Zurück ersetzt auf Setup

- **WHEN** der Test `#/statistik/<id>` direkt öffnet und den Zurück-Chevron tippt
- **THEN** ist das Setup sichtbar und die History-Länge unverändert (Replace statt Push)

#### Scenario: Einstellungen und zurück

- **WHEN** der Nutzer in der Zusammenfassung „Einstellungen“ tippt und im Index den Zurück-Chevron tippt
- **THEN** ist wieder dieselbe Zusammenfassung sichtbar

#### Scenario: Kein „Alle Sessions“ mehr im Fuß

- **WHEN** die Zusammenfassung gerendert wird
- **THEN** enthält der Fuß „Neue Session“, „CSV exportieren“ und „Einstellungen“, aber keinen „Alle Sessions“-Button

#### Scenario: Kopf-Geometrie bei 390 px

- **WHEN** der Test die Zusammenfassung bei 390×844 öffnet
- **THEN** ist die Kopfzeile 57 px (±1 px) hoch, der Chevron 44×44 px ohne Umbruch und der Titel-Mittelpunkt innerhalb 1 px um die Viewport-Mitte

#### Scenario: Fokus nach Navigation

- **WHEN** der Nutzer aus der Sessions-Liste eine Session öffnet
- **THEN** ist die sichtbare `h1` das fokussierte Element
