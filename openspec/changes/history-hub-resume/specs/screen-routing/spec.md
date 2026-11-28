# Screen Routing Specification

## MODIFIED Requirements

### Requirement: Einheitliche Kopfzeile mit einzeiligem Titel

Jede Ansicht SHALL eine Kopfzeile mit einzeiligem Titel führen; bei normaler Textgröße ist sie 57 px (±1 px) hoch. Unterseiten (Sessions, Session-Zusammenfassung, Einstellungen, Einstellungs-Unterseiten) nutzen den gemeinsamen Kopf mit einem 44×44-px-Chevron links und einem zentrierten Titel. Das Setup ist die Wurzel und führt im Kopf **ausschließlich den Titel** „Neue Session“; „Sessions“ und „Einstellungen“ sind sekundäre Fußaktionen unter der primären Aktion (je ≥44 px hoch), nicht Teil des Kopfs. Der Titel MUST bei jeder Breite ab 320 px und bei 200 % Textgröße ohne Überlappung mit dem Zurück-Chevron und ohne horizontales Scrollen rendern, einzeilig bleiben und darf nicht auf eine unlesbare Breite schrumpfen. Auf Unterseiten SHALL der Titel die 44×44-px-Zurück-Spalte bei jeder Textgröße respektieren: bei 390 px Breite und 200 % Textgröße (Wurzel 32 px) darf der Titel den Chevron nicht überlappen; die Kopfzeile darf dabei auf Inhaltshöhe wachsen. Passt ein Titel in die reservierte Mitte (z. B. „Deine Sessions“ bei 390 px und 200 % Textgröße), MUST er vollständig sichtbar sein; reicht der Platz physisch nicht, endet er einzeilig mit Ellipse statt unter dem Chevron zu verschwinden. Die laufende Session führt statt eines Titels die Metazeile, die Trefferzahl und die Aktion „Beenden“.

#### Scenario: Setup-Kopf bei 390 px

- **WHEN** der Test das Setup bei 390×844 öffnet
- **THEN** ist die Kopfzeile 57 px (±1 px) hoch, der Titel „Neue Session“ steht einzeilig und vollständig sichtbar im Kopf, und der Kopf enthält keine Aktionsbuttons

#### Scenario: Setup-Kopf bleibt bei 320 px einzeilig

- **WHEN** der Test das Setup bei 320×700 öffnet
- **THEN** ist die Kopfzeile 57 px (±1 px) hoch, der Titel „Neue Session“ ist vollständig lesbar und einzeilig, und die Seite hat keinen horizontalen Überlauf

#### Scenario: Setup-Kopf bei 200 % Textgröße

- **WHEN** der Test das Setup bei 390 px Breite mit 32 px Wurzel-Schriftgröße öffnet
- **THEN** bleibt der Titel vollständig lesbar (kein 8-px-Sliver), die Kopfzeile wächst höchstens auf die Höhe ihres Inhalts, und es entsteht kein horizontaler Überlauf

#### Scenario: Navigation liegt im Fuß

- **WHEN** der Test das Setup öffnet
- **THEN** sind „Sessions“ (`#open-sessions`) und „Einstellungen“ (`#open-config`) unterhalb der primären Aktion sichtbar, jeweils mindestens 44 px hoch, und lösen die Navigation aus

#### Scenario: Unterseiten bleiben einzeilig

- **WHEN** der Test Sessions, eine Zusammenfassung und die Einstellungen bei 390×844 öffnet
- **THEN** sind alle Kopfzeilen 57 px (±1 px) hoch, ihre Titel einzeilig und die Chevron-Spalten unverändert

#### Scenario: Unterseiten-Kopf bei 200 % Textgröße

- **WHEN** der Test die Sessions-Übersicht bei 390 px Breite und 32 px Wurzel-Schriftgröße öffnet
- **THEN** überlappt der Titel „Deine Sessions“ den 44×44-px-Zurück-Chevron nicht, ist vollständig sichtbar, bleibt einzeilig, und die Seite hat keinen horizontalen Überlauf
