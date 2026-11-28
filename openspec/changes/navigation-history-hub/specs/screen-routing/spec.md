# Screen Routing Specification

## ADDED Requirements

### Requirement: Einheitliche Kopfzeile mit einzeiligem Titel

Jede Ansicht SHALL eine Kopfzeile mit einzeiligem Titel und einer Höhe von 57 px (±1 px) führen. Unterseiten (Sessions, Session-Zusammenfassung, Einstellungen, Einstellungs-Unterseiten) nutzen den gemeinsamen Kopf mit einem 44×44-px-Chevron links und einem zentrierten Titel. Das Setup ist die Wurzel: kein Chevron, der Titel steht im Fluss zwischen den Aktionen, rechts stehen die zwei sekundären Kopf-Aktionen „Sessions“ und „Einstellungen“. Sein Titel MUST einzeilig bleiben und bei zu wenig Platz mit Ellipse gekürzt werden, statt umzubrechen; der zugängliche Name bleibt vollständig. Die laufende Session führt statt eines Titels die Metazeile, die Trefferzahl und die Aktion „Beenden“.

#### Scenario: Setup-Kopf bei 390 px

- **WHEN** der Test das Setup bei 390×844 öffnet
- **THEN** ist die Kopfzeile 57 px (±1 px) hoch, der Titel steht in einer Zeile und beide Aktionen „Sessions“ und „Einstellungen“ sind vollständig sichtbar

#### Scenario: Setup-Kopf bleibt bei 320 px einzeilig

- **WHEN** der Test das Setup bei 320×700 öffnet
- **THEN** ist die Kopfzeile 57 px (±1 px) hoch, der Titel belegt genau eine Zeile (Ellipse erlaubt), beide Aktionen sind sichtbar, und der zugängliche Name der Überschrift ist weiterhin „Neue Session“

#### Scenario: Unterseiten bleiben einzeilig

- **WHEN** der Test Sessions, eine Zusammenfassung und die Einstellungen bei 390×844 öffnet
- **THEN** sind alle Kopfzeilen 57 px (±1 px) hoch und ihre Titel einzeilig

## MODIFIED Requirements

### Requirement: In-App-Zurück nutzt den Verlauf ohne Doppel-Einträge

Die In-App-Zurück-Affordances (`#config-back` in den Einstellungen, `#back-to-setup` in der Sessions-Liste, `#stats-back` in der Session-Zusammenfassung) SHALL einen vorhandenen internen Verlaufseintrag zurückgehen, statt einen neuen anzulegen. Bei einem Deep-Link ohne internen Vorgänger SHALL das aktuelle Ziel sinnvoll ersetzt werden (Einstellungs-Unterseite → Index, Einstellungs-Index → Ursprung Setup, Statistik oder Sessions, Sessions → Setup, Zusammenfassung → Setup), sodass Back die App anschließend verlässt. In-Place-Renders (Sync-Status, Countdown, Undo, Autosave) dürfen keinen History-Eintrag erzeugen.

#### Scenario: Zurück aus einer Unterseite

- **WHEN** der Test vom Index „Spracheingabe“ öffnet und `#config-back` tippt
- **THEN** ist der Index sichtbar, das Fragment ist `#/einstellungen`, und die History-Länge ist um genau einen Eintrag gegenüber dem Öffnen der Unterseite gewachsen (kein weiterer Eintrag durch Zurück)

#### Scenario: Zurück aus dem Index zum Ursprung

- **WHEN** der Test die Einstellungen aus der Statistik öffnet und im Index `#config-back` tippt
- **THEN** ist wieder die Statistik sichtbar (Ursprung), nicht das Setup

#### Scenario: Zurück aus dem Index in die Sessions-Liste

- **WHEN** der Test die Einstellungen aus der Sessions-Liste öffnet und im Index `#config-back` tippt
- **THEN** ist wieder die Sessions-Liste sichtbar (Ursprung), nicht das Setup

#### Scenario: Zurück in die Sessions-Liste ohne neuen Eintrag

- **WHEN** der Test aus der Sessions-Liste eine Session öffnet, die History-Länge liest und `#stats-back` tippt
- **THEN** ist wieder die Sessions-Liste sichtbar und die History-Länge unverändert

#### Scenario: Zurück aus der Zusammenfassung zum Setup

- **WHEN** der Test eine Session beendet und in der Zusammenfassung `#stats-back` tippt
- **THEN** ist wieder das Setup sichtbar

#### Scenario: Deep-Link-Zurück ersetzt statt zu stapeln

- **WHEN** der Test `#/einstellungen/sync`, `#/sessions` oder `#/statistik/<id>` direkt öffnet und den jeweiligen Zurück-Chevron tippt
- **THEN** ist der Einstellungs-Index, das Setup bzw. das Setup sichtbar und die History-Länge unverändert (Replace statt Push)

#### Scenario: In-Place-Render erzeugt keinen Eintrag

- **WHEN** der Test auf der Sync-Unterseite speichert oder einen Verbindungstest ausführt (Render ohne Screen-Wechsel)
- **THEN** bleibt die History-Länge unverändert und das Fragment gleich

#### Scenario: Entwurf überlebt Index und Unterseite

- **WHEN** der Test auf einer Unterseite tippt, zum Index zurückgeht und die Unterseite erneut öffnet
- **THEN** ist der Entwurf weiterhin im Feld

#### Scenario: Verlassen der Einstellungen verwirft den Entwurf

- **WHEN** der Test die Einstellungen über `#config-back` oder Browser Back verlässt
- **THEN** ist der sessionStorage-Spiegel geleert und ein erneutes Öffnen zeigt die gespeicherten Werte
