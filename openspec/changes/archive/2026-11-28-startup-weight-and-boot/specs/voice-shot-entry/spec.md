## MODIFIED Requirements

### Requirement: Modell-Management

Beim ersten Start der Sprachfunktion SHALL die App die Modell-Dateien (Vosk-Sprachmodell, ~45 MB, plus WebAssembly-Binaries) vom eigenen App-Host herunterladen, den Fortschritt anzeigen und die Dateien so cachen, dass sie danach offline verfügbar sind. Der Download erfolgt nur auf ausdrücklichen Nutzerwunsch. Davon getrennt SHALL der ausführbare ASR-Code (das `vosk-browser`-Bündel) erst geladen werden, wenn die Sprachfunktion aktiviert ist oder eine Session mit aktivierter Sprache startet; ein bloßer Aufruf des Setups mit deaktivierter Sprache MUST diesen Code nicht anfordern. Nach dem ersten Laden SHALL der Code wie die übrigen App-Assets aus dem Service-Worker-Precache kommen, damit die Erkennung im Flugmodus ohne Netzwerk startet. Das Laden des Codes MUST die TTS-Ansage beim Session-Start nicht verzögern.

#### Scenario: Erstmaliger Modell-Download

- **WHEN** der Nutzer die Sprachfunktion zum ersten Mal aktiviert und dem Download zustimmt
- **THEN** lädt die App die Modell-Dateien mit sichtbarem Fortschritt und meldet die Bereitschaft danach

#### Scenario: Modell ist gecacht

- **WHEN** der Nutzer die Sprachfunktion nach erfolgreichem Download erneut nutzt
- **THEN** steht die Erkennung ohne erneuten Download bereit

#### Scenario: Setup ohne Sprache lädt keinen ASR-Code

- **WHEN** die App mit deaktivierter Spracheingabe geöffnet wird
- **THEN** wird das `vosk-browser`-Bündel nicht angefordert

#### Scenario: ASR-Code kommt aus dem Precache

- **WHEN** die installierte PWA im Flugmodus eine Session mit aktivierter Sprache startet
- **THEN** lädt der ASR-Code aus dem Service-Worker-Precache und die Erkennung startet ohne Netzwerk
