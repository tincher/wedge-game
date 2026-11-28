# Screen Routing Specification

## Purpose

Jeder Screen der App ist über eine lesbare URL adressierbar; der Browser-Verlauf wird zum Navigationsmodell, sodass Back/Forward, Deep-Links und Reloads – auch offline – den richtigen Screen samt Session-Zustand wiederherstellen.

## Requirements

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

### Requirement: Jeder Screen ist über eine lesbare URL adressierbar

Die App SHALL ihren sichtbaren Screen aus dem URL-Fragment ableiten und bei jedem Screen-Wechsel das Fragment aktualisieren. Das Schema ist:

| Screen | Route |
| --- | --- |
| Setup / Onboarding | `/` (kein Fragment) |
| Laufende Session | `#/session/<sessionId>` |
| Session-Zusammenfassung | `#/statistik/<sessionId>` |
| Sessions-Liste | `#/sessions` |
| Einstellungen (Index) | `#/einstellungen` |
| Schläger | `#/einstellungen/schlaeger` |
| Einheit und Schwelle | `#/einstellungen/einheit` |
| Spracheingabe | `#/einstellungen/sprache` |
| Daten | `#/einstellungen/daten` |
| Sync | `#/einstellungen/sync` |

Geroutet wird über das Fragment (Hash), damit die App-Shell unter `/` precacht bleibt und Deep-Links offline ohne Server-Rewrite funktionieren. Unbekannte Fragmente SHALL kanonisch auf `/` ersetzt werden, ohne einen zusätzlichen History-Eintrag zu erzeugen.

#### Scenario: Setup bleibt die Start-URL

- **WHEN** die App ohne Fragment geöffnet wird
- **THEN** zeigt sie das Setup und die URL bleibt `/` (kein `#/`)

#### Scenario: Einstellungen erhalten eine URL

- **WHEN** der Test in der App auf „Einstellungen“ tippt
- **THEN** lautet das Fragment `#/einstellungen` und die URL ändert sich sichtbar, ohne die Seite neu zu laden

#### Scenario: Einstellungs-Unterseite erhält eine URL

- **WHEN** der Test im Einstellungs-Index die Gruppe „Schläger“, „Einheit und Schwelle“, „Spracheingabe“, „Daten“ oder „Sync“ öffnet
- **THEN** lautet das Fragment `#/einstellungen/<slug>` mit `schlaeger`, `einheit`, `sprache`, `daten` bzw. `sync`

#### Scenario: Sessions und Statistik erhalten eine URL

- **WHEN** der Test die Sessions-Liste öffnet bzw. eine Session startet oder beendet
- **THEN** lautet das Fragment `#/sessions`, `#/session/<sessionId>` bzw. `#/statistik/<sessionId>`

#### Scenario: Unbekannte Route fällt auf Setup zurück

- **WHEN** die App mit einem unbekannten Fragment (z. B. `#/gibt-es-nicht`) geöffnet wird
- **THEN** zeigt sie das Setup, und das Fragment wird per Replace auf `/` gesetzt (kein zusätzlicher Eintrag)

### Requirement: Browser Back und Forward stellen Screens wieder her

Ein Screen-Wechsel SHALL genau einen History-Eintrag anlegen. Browser Back SHALL den vorherigen Screen samt URL wiederherstellen, Forward den nächsten. Back auf dem ersten Screen der App SHALL die App verlassen (kein History-Trap); die App darf keinen künstlichen Eintrag vor dem Einstieg anlegen.

#### Scenario: Back von den Einstellungen

- **WHEN** der Test vom Setup die Einstellungen öffnet und die Browser-Zurück-Taste drückt
- **THEN** ist wieder das Setup sichtbar und das Fragment ist leer

#### Scenario: Back von der Sessions-Liste

- **WHEN** der Test vom Setup die Sessions-Liste öffnet und die Browser-Zurück-Taste drückt
- **THEN** ist wieder das Setup sichtbar

#### Scenario: Forward stellt den Screen wieder her

- **WHEN** der Test nach einem Back die Browser-Vorwärts-Taste drückt
- **THEN** ist wieder der zuvor verlassene Screen samt Fragment sichtbar

#### Scenario: Back auf dem ersten Screen verlässt die App

- **WHEN** die App auf ihrem ersten Screen (`/`) geöffnet ist und der Browser Back ausführt
- **THEN** bleibt kein zusätzlicher App-Eintrag übrig; der Browser geht zum Dokument vor dem App-Einstieg bzw. verlässt die App

#### Scenario: Einstellungs-Unterseite liegt im Verlauf

- **WHEN** der Test vom Index die Unterseite „Einheit und Schwelle“ öffnet, Back drückt und erneut Back drückt
- **THEN** landet er zuerst auf `#/einstellungen` (Index) und danach auf `/` (Setup)

### Requirement: Reload und Deep-Link stellen den Screen wieder her, auch offline

Die App SHALL beim Start die Route aus der URL anwenden, statt immer das Setup zu rendern. Deep-Links auf Einstellungen, Unterseiten und die Sessions-Liste SHALL ohne Netzwerk aus IndexedDB bzw. dem sessionStorage-Entwurf wiederhergestellt werden. Statistik- und Session-Routen SHALL ihre Session-ID aus der URL laden; eine beendete Session wird auf ihre Zusammenfassung umgeleitet, eine offene Session wird mit ihren Schlägen fortgesetzt.

#### Scenario: Reload einer Einstellungs-Unterseite

- **WHEN** der Test `#/einstellungen/sync` direkt öffnet und die Seite neu lädt
- **THEN** ist weiterhin die Sync-Unterseite sichtbar und das Fragment unverändert

#### Scenario: Deep-Link offline

- **WHEN** der Service Worker aktiv ist, der Test offline geht und `/#/sessions` neu lädt
- **THEN** ist die Sessions-Liste aus dem Precache sichtbar (kein Netzwerkzugriff)

#### Scenario: Statistik-Reload lädt aus IndexedDB

- **WHEN** der Test eine Session beendet (URL `#/statistik/<id>`) und die Seite neu lädt
- **THEN** zeigt die Statistik dieselbe Session mit denselben Schlägen

#### Scenario: Laufende Session überlebt einen Reload

- **WHEN** der Test mitten in einer Session `#/session/<id>` neu lädt
- **THEN** ist die Session-Ansicht mit dem Numpad sichtbar, die Session ist weiterhin offen und die bisherigen Schläge bleiben erhalten

#### Scenario: Beendete Session leitet auf die Statistik um

- **WHEN** der Test `#/session/<id>` einer bereits beendeten Session öffnet
- **THEN** zeigt die App `#/statistik/<id>` mit der Zusammenfassung statt einer toten Session-Ansicht

### Requirement: In-App-Zurück nutzt den Verlauf ohne Doppel-Einträge

Die In-App-Zurück-Affordances (`#config-back` in den Einstellungen, `#back-to-setup` in der Sessions-Liste, `#stats-back` in der Session-Zusammenfassung) SHALL einen vorhandenen internen Verlaufseintrag zurückgehen, statt einen neuen anzulegen. Bei einem Deep-Link ohne internen Vorgänger SHALL das aktuelle Ziel sinnvoll ersetzt werden (Einstellungs-Unterseite → Index, Einstellungs-Index → Ursprung Setup, Statistik oder Sessions, Sessions → Setup, Zusammenfassung → Setup), sodass Back die App anschließend verlässt. In-Place-Renders (Sync-Status, Countdown, Autosave) dürfen keinen History-Eintrag erzeugen.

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

### Requirement: Keine visuellen Änderungen und keine neue Abhängigkeit

Das Routing SHALL ausschließlich URL, History und den bestehenden Zustandsfluss ändern. Markup, Styles, Server, Service Worker, Manifest und die Semantik von Sessions, Sync und Export bleiben unverändert. Es wird keine neue Laufzeit- oder Build-Abhängigkeit eingeführt.

#### Scenario: Bundle ohne neue Abhängigkeit

- **WHEN** `cd app && npm run build` ausgeführt wird
- **THEN** ist der Build erfolgreich, und `app/package.json` enthält keine neuen `dependencies`/`devDependencies` gegenüber dem Stand vor dem Change

#### Scenario: Bestehende Flows unverändert

- **WHEN** der Test eine Session startet, Schläge eingibt, beendet und die Statistik sowie die Schläger-Seite nutzt
- **THEN** verhalten sich alle Screens wie zuvor; nur URL und History sind neu
