# E2E Tests Specification

## ADDED Requirements

### Requirement: E2E-Suite deckt Verlauf-Hub und Navigationswege ab

Die Playwright-Spec `app/e2e/navigation-hub.spec.js` SHALL den neuen Navigationsfluss bei 390×844 prüfen. Sie nutzt die gemeinsamen Helfer `app/e2e/helpers/voiceMocks.js` (`installVoiceMocks`, `startSession`) und `app/e2e/helpers/settings.js` (`openSettings`, `addClub`, `readStore`) und erzeugt die Verlaufsdaten ausschließlich über die echte UI (Session starten, vorbefülltes Ziel bestätigen, beenden). Für den Auto-Close-Fall verschiebt die Spec `startedAt` der Session und `createdAt` ihrer Schläge per IndexedDB in die Vergangenheit und lädt die Seite neu. Die Spec MUST beweisen, dass die Kennzahlenzeile (`.history-stats`) nur abgeschlossene Sessions zählt, dass eine 25 Stunden alte offene Session beim Reload geschlossen wird und nicht mehr fortsetzbar ist, dass eine frische offene Session offen bleibt, dass Zurück aus der Zusammenfassung (`#stats-back`) in die Sessions-Liste keinen History-Eintrag anlegt, dass der Einstellungs-Index seinen Ursprung kennt, dass ein Deep-Link auf die Zusammenfassung per Replace zum Setup zurückfällt, dass die Überschrift nach Navigation den Fokus hat, dass „Beenden“ (`#end-session`) im Session-Kopf statt im unteren Aktionsblock liegt und dass keine Undo-Aktion (`#undo-shot`) mehr existiert. `app/e2e/session-tolerance.spec.js` SHALL den bisherigen `#open-sessions`-Klick nach einem Reload der Zusammenfassung durch `#stats-back` ersetzen; `app/e2e/navigation.spec.js` SHALL die Sessions-Liste weiterhin über `#open-sessions` im Setup und `#back-to-setup` verlassen.

#### Scenario: Kennzahlenzeile zählt abgeschlossene Sessions

- **WHEN** der Test zwei Sessions startet, jeweils das vorbefüllte Ziel bestätigt, beide beendet und die Sessions-Übersicht öffnet
- **THEN** zeigt `.history-stats` die Karten „Sessions“ mit 2, „Schläge“ mit 2 und „Innerhalb Schwelle“ mit 100 %

#### Scenario: Offene Session verändert die Kennzahlen nicht

- **WHEN** der Test eine dritte Session startet, ohne sie zu beenden, und zur Sessions-Übersicht zurückkehrt
- **THEN** bleiben die Karten bei 2 Sessions und 2 Schlägen, während die Liste drei Einträge zeigt

#### Scenario: 25 Stunden alte Session wird beim Reload geschlossen

- **WHEN** der Test die Zeitstempel einer offenen Session per IndexedDB auf vor 25 Stunden setzt und die Seite neu lädt
- **THEN** zählt die Session in `.history-stats` als abgeschlossen, und `#/session/<id>` leitet auf `#/statistik/<id>` um statt das Numpad zu zeigen

#### Scenario: Undo ist aus der Session-Ansicht entfernt

- **WHEN** der Test eine laufende Session in jedem erreichbaren Zustand rendert
- **THEN** existiert kein `#undo-shot` und keine sichtbare „Rückgängig“-Aktion

#### Scenario: Kopf-Geometrie auf Sessions und Zusammenfassung

- **WHEN** der Test die Sessions-Übersicht und eine Zusammenfassung öffnet
- **THEN** ist die Kopfzeile jeweils 57 px (±1 px) hoch, der Zurück-Chevron 44×44 px ohne Umbruch und der Titel-Mittelpunkt innerhalb 1 px um die Viewport-Mitte

#### Scenario: Setup-Kopf bleibt bei 320 px einzeilig

- **WHEN** der Test das Setup bei 320×700 öffnet
- **THEN** ist die Kopfzeile 57 px (±1 px) hoch, der Titel belegt eine Zeile, beide Aktionen sind sichtbar und der zugängliche Name der Überschrift ist „Neue Session“

#### Scenario: Zurück aus der Zusammenfassung ohne neuen Eintrag

- **WHEN** der Test in der Sessions-Liste eine Session öffnet, die History-Länge liest und `#stats-back` tippt
- **THEN** ist wieder die Sessions-Liste sichtbar und die History-Länge unverändert

#### Scenario: Einstellungen kennen ihren Ursprung

- **WHEN** der Test aus der Sessions-Liste die Einstellungen öffnet und im Index `#config-back` tippt
- **THEN** ist wieder die Sessions-Liste sichtbar; aus der Zusammenfassung geöffnet führt derselbe Weg zurück in die Zusammenfassung

#### Scenario: Deep-Link auf die Zusammenfassung fällt auf Setup zurück

- **WHEN** der Test `#/statistik/<id>` direkt öffnet und `#stats-back` tippt
- **THEN** ist das Setup sichtbar und die History-Länge unverändert

#### Scenario: Beenden liegt im Session-Kopf

- **WHEN** der Test eine Session startet und den Kopf sowie den unteren Aktionsblock vermisst
- **THEN** liegt `#end-session` im Kopf, ist mindestens 44 px hoch, und der untere Aktionsblock enthält nur die Schlag-Schleife („Weiter“)

#### Scenario: Fokus nach Navigation

- **WHEN** der Test vom Setup in die Sessions-Übersicht bzw. aus der Liste in eine Zusammenfassung wechselt
- **THEN** ist jeweils die sichtbare `h1` das fokussierte Element

#### Scenario: Alle E2E-Tests laufen grün

- **WHEN** `cd app && npm run test:e2e` ausgeführt wird
- **THEN** bestehen alle Tests der Suite (0 failures), inklusive `navigation-hub.spec.js`, `navigation.spec.js`, `session-tolerance.spec.js` und den Voice-Specs
