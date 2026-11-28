# E2E Tests Specification

## ADDED Requirements

### Requirement: E2E-Suite deckt Ziel-Kontext, Schlag-Urteil und Rückgängig ab

Die Playwright-Spec `app/e2e/session-target.spec.js` SHALL den Session-Flow als Browser-Regression prüfen: die dauerhafte Ziel-Zeile in Numpad und Countdown, die benannte Vorbelegung, das Urteil nach jedem gespeicherten Schlag, `#undo-shot` mit Löschung und Wiederherstellung sowie die Sichtbarkeit von Voice-Status und primärer Aktion bei kleinen Viewports und großer Schrift. Die Spec nutzt die gemeinsamen Helfer `app/e2e/helpers/voiceMocks.js` (`installVoiceMocks`, `enableVoice`, `startSession`) und `app/e2e/helpers/settings.js` (`openSettings`, `addClub`, `readStore`), damit kein echtes Mikrofon, keine TTS und kein ASR-Modell nötig sind. Schläge werden deterministisch über das Numpad eingegeben; Datenbank-Assertions lesen den Store `shots` über `readStore`. Die Spec setzt 390×844 als Standard und prüft zusätzlich 375×667, 320×568 sowie 390×844 mit 32 px Wurzel-Schriftgröße. Bestehende Specs, die die alte Ein-Slot-Anzeige oder „kein Undo“ annehmen (`app/e2e/navigation-hub.spec.js`, `app/e2e/session-input.spec.js`, `app/e2e/session-flow.spec.js`), SHALL auf den neuen Vertrag angepasst werden, ohne andere Zusicherungen abzuschwächen.

#### Scenario: Alle E2E-Tests laufen grün

- **WHEN** `cd app && npm run test:e2e` ausgeführt wird
- **THEN** bestehen alle Tests der Suite (0 failures), inklusive `app/e2e/session-target.spec.js`, `session-flow.spec.js`, `session-input.spec.js`, `voice-input.spec.js` und `navigation-hub.spec.js`

#### Scenario: Ziel bleibt beim Tippen sichtbar

- **WHEN** die Spec eine Session startet, die Ziel-Zeile liest, die Ziffern 8 und 0 tippt und erneut liest
- **THEN** ist der Text von `.target-line` unverändert (`Ziel <ziel> yd`), `.input-display` zeigt `80`, und `.display-label` lautet `Ist`

#### Scenario: Ziel bleibt im Countdown sichtbar

- **WHEN** die Spec mit dem Voice-Mock das Transkript `dreiundsiebzig` auslöst und der `confirming-countdown` erscheint
- **THEN** zeigt `.target-line` weiterhin das zuvor gelesene Ziel, `.confirm-value` zeigt `73`, und `.confirm-label` nennt `Erkannte Distanz`

#### Scenario: Vorbelegung ist benannt

- **WHEN** die Spec eine Session startet und die Anzeige vor der ersten Eingabe liest
- **THEN** zeigt `.input-display` den Zielwert, `.display-label` `Ist`, und unter der Zahl steht `Ziel übernommen`

#### Scenario: Urteil und Rückgängig nach dem Speichern

- **WHEN** die Spec das vorbefüllte Ziel mit `Weiter` und `#confirm-shot` speichert
- **THEN** zeigt `.shot-verdict` `✓ Innerhalb · genau`, `#undo-shot` ist sichtbar und mindestens 44 px hoch, und der Kopf zeigt `1 Schläge`

#### Scenario: Rückgängig entfernt genau einen Schlag

- **WHEN** die Spec zwei Schläge speichert, `#undo-shot` tippt und `readStore('shots')` liest
- **THEN** zeigt der Kopf `1 Schläge`, `.shot-verdict` ist verschwunden, die URL ist weiterhin `#/session/<id>`, und der Store enthält genau einen Schlag

#### Scenario: Rückgängig stellt Ziel und Vorbelegung wieder her

- **WHEN** die Spec einen Schlag mit einem vom Ziel abweichenden Ist-Wert speichert, `#undo-shot` tippt und die Anzeige liest
- **THEN** zeigt `.target-line` wieder das Ziel des gelöschten Schlags, und `.input-display` ist mit dessen Ist-Wert vorbelegt

#### Scenario: Kein Rückgängig vor dem ersten Schlag oder im Countdown

- **WHEN** die Spec die Session vor dem ersten Speichern und während des `confirming-countdown` rendert
- **THEN** hat `#undo-shot` jeweils den Zähler 0

#### Scenario: Voice-Status liegt im Display-Block und über der Falz

- **WHEN** die Spec eine Session mit aktivierter Sprache bei 390×844, 375×667 und 320×568 öffnet
- **THEN** liegt `.voice-status` unterhalb der großen Zahl, oberhalb der primären Aktion und vollständig im Viewport; bei 390×844 zeigt er `Hört zu …` und trägt `role="status"` mit `aria-live="polite"`

#### Scenario: Sprache aus und Sprache an sind unterscheidbar

- **WHEN** die Spec eine Session ohne Sprache und eine mit aktivierter Sprache öffnet
- **THEN** fehlt `.voice-status` bei deaktivierter Sprache vollständig, und bei aktivierter Sprache steht eine Zustandszeile aus `Hört zu …`, `Erkennt …`, `Modell wird geladen …`, `Fehler` oder `Sprache bereit`

Der Ruhezustand „Sprache bereit“ ist in der laufenden Session nicht über die Oberfläche erreichbar (die Aufnahme startet mit der Session und endet mit ihr); deshalb sichert ihn der Unit-Test der Ansicht ab, nicht die Browser-Spec.

#### Scenario: Primäre Aktion bleibt bei kleinen Viewports sichtbar

- **WHEN** die Spec die Session bei 375×667, bei 320×568 und bei 390×844 mit 32 px Wurzel-Schriftgröße vermisst
- **THEN** liegt `#submit-input` jeweils vollständig im Viewport und ist mindestens 44 px hoch, und `document.documentElement.scrollWidth` ist nicht größer als `clientWidth`

### Requirement: E2E-Suite deckt Verlauf-Hub, Navigationswege und den gespeicherten Schlag ab

Diese Anforderung ersetzt die entfernte Anforderung „E2E-Suite deckt Verlauf-Hub und Navigationswege ab“; alle Szenarien bleiben erhalten, nur die frühere Zusicherung „kein Undo“ entfällt, weil `session-target-context` ein an den zuletzt gespeicherten Schlag gebundenes Rückgängig einführt (Verhalten prüft `app/e2e/session-target.spec.js`).

Die Kartenbeschriftungen der Kennzahlenzeile prüft diese Anforderung bewusst nicht: Die Capability `session-history` legt sie fest und ihre eigene E2E-Anforderung misst sie. Hier zählen nur die Werte, damit die Umbenennung der Karten nicht zwei Changes gegeneinander stellt.

Die Playwright-Spec `app/e2e/navigation-hub.spec.js` SHALL den neuen Navigationsfluss bei 390×844 prüfen. Sie nutzt die gemeinsamen Helfer `app/e2e/helpers/voiceMocks.js` (`installVoiceMocks`, `startSession`) und `app/e2e/helpers/settings.js` (`openSettings`, `addClub`, `readStore`) und erzeugt die Verlaufsdaten ausschließlich über die echte UI (Session starten, vorbefülltes Ziel bestätigen, beenden). Für den Auto-Close-Fall verschiebt die Spec `startedAt` der Session und `createdAt` ihrer Schläge per IndexedDB in die Vergangenheit und lädt die Seite neu. Die Spec MUST beweisen, dass die Kennzahlenzeile (`.history-stats`) nur abgeschlossene Sessions zählt, dass eine 25 Stunden alte offene Session beim Reload geschlossen wird und nicht mehr fortsetzbar ist, dass eine frische offene Session offen bleibt, dass Zurück aus der Zusammenfassung (`#stats-back`) in die Sessions-Liste keinen History-Eintrag anlegt, dass der Einstellungs-Index seinen Ursprung kennt, dass ein Deep-Link auf die Zusammenfassung per Replace zum Setup zurückfällt, dass die Überschrift nach Navigation den Fokus hat, dass „Beenden“ (`#end-session`) im Session-Kopf statt im unteren Aktionsblock liegt und dass `#undo-shot` nach einem gespeicherten Schlag im `.shot-feedback`-Block der Schlag-Schleife erscheint. `app/e2e/session-tolerance.spec.js` SHALL den bisherigen `#open-sessions`-Klick nach einem Reload der Zusammenfassung durch `#stats-back` ersetzen; `app/e2e/navigation.spec.js` SHALL die Sessions-Liste weiterhin über `#open-sessions` im Setup und `#back-to-setup` verlassen.

#### Scenario: Kennzahlenzeile zählt abgeschlossene Sessions

- **WHEN** der Test zwei Sessions startet, jeweils das vorbefüllte Ziel bestätigt, beide beendet und die Sessions-Übersicht öffnet
- **THEN** zeigt `.history-stats` drei Karten mit den Werten 2 (abgeschlossene Sessions), 2 (Schläge) und 100 % (Trefferquote)

#### Scenario: Offene Session verändert die Kennzahlen nicht

- **WHEN** der Test eine dritte Session startet, ohne sie zu beenden, und zur Sessions-Übersicht zurückkehrt
- **THEN** bleiben die Karten bei 2 Sessions und 2 Schlägen, während die Liste drei Einträge zeigt

#### Scenario: 25 Stunden alte Session wird beim Reload geschlossen

- **WHEN** der Test die Zeitstempel einer offenen Session per IndexedDB auf vor 25 Stunden setzt und die Seite neu lädt
- **THEN** zählt die Session in `.history-stats` als abgeschlossen, und `#/session/<id>` leitet auf `#/statistik/<id>` um statt das Numpad zu zeigen

#### Scenario: Rückgängig gehört zur Schlag-Schleife

- **WHEN** der Test einen Schlag speichert und die laufende Session vermisst
- **THEN** existiert `#undo-shot` innerhalb von `.shot-feedback` (nicht im Kopf und nicht im unteren Aktionsblock), und die URL bleibt `#/session/<id>`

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
- **THEN** bestehen alle Tests der Suite (0 failures), inklusive `navigation-hub.spec.js`, `navigation.spec.js`, `session-tolerance.spec.js`, `session-target.spec.js` und den Voice-Specs

## REMOVED Requirements

Die folgende Anforderung der Hauptspezifikation `e2e-tests` entfällt, weil ihr Szenario „Undo ist aus der Session-Ansicht entfernt“ der neuen Rückgängig-Funktion widerspricht. Sie wird durch „E2E-Suite deckt Verlauf-Hub, Navigationswege und den gespeicherten Schlag ab“ ersetzt.

- `### Requirement: E2E-Suite deckt Verlauf-Hub und Navigationswege ab`
