## ADDED Requirements

### Requirement: E2E-Suite deckt Start und Startgewicht ab

Die Playwright-Suite SHALL eine eigene Regression in `app/e2e/startup.spec.js` führen, die den sichtbaren Start und das Startgewicht prüft. Sie SHALL ohne echtes Mikrofon, TTS und Modell laufen und bei Bedarf `app/e2e/helpers/voiceMocks.js` verwenden. Sie SHALL prüfen: die Ladezeile erscheint vor bzw. mit dem ersten Render und verschwindet danach, der Wachhund ersetzt sie nach Ablauf der Wartezeit durch die Fehlermeldung mit „Erneut laden“, ein abgelehnter `initApp`-Start rendert die Fehlerfläche, der `pending`-Status lautet „Wird vorbereitet …“, und das Setup mit deaktivierter Sprache löst keine Anfrage an das `vosk-browser`-Bündel oder die Modell-Datei aus.

#### Scenario: Alle E2E-Tests laufen grün

- **WHEN** `cd app && npm run test:e2e` ausgeführt wird
- **THEN** bestehen alle Tests der Suite (0 failures), inklusive `app/e2e/startup.spec.js`

#### Scenario: Ladezeile und erster Screen

- **WHEN** der Test die App öffnet und den ersten Screen abwartet
- **THEN** war die Ladezeile vor dem ersten Render sichtbar (`#boot`) und ist danach nicht mehr im DOM

#### Scenario: Wachhund zeigt Wiederholen

- **WHEN** der Test das App-Modul blockiert und die Wartezeit verstreichen lässt
- **THEN** zeigt `#boot` „Die App konnte nicht geladen werden.“ und eine Aktion „Erneut laden“

#### Scenario: Setup lädt kein Vosk

- **WHEN** der Test das Setup mit deaktivierter Sprache öffnet und alle Anfragen mitschreibt
- **THEN** enthält die Liste keine Anfrage, deren URL `vosk-browser` oder die Modell-Datei enthält

#### Scenario: Statuszeile nennt keinen technischen Zustand

- **WHEN** der Test das Setup vor der Service-Worker-Bereitschaft öffnet
- **THEN** lautet der Statustext „Wird vorbereitet …“
