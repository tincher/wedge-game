# Voice Shot Entry Specification

## Purpose

Ermöglicht die Erfassung der tatsächlich geschlagenen Distanz per Sprache – vollständig offline auf dem Gerät, ohne dass Audio jemals das Gerät verlässt, ohne Kosten und mit verbindlicher Bestätigung des erkannten Werts.

## Requirements

### Requirement: Sprachaufnahme per Push-to-Talk

Im Ergebnis-Schritt des Spielflows SHALL die App eine Sprachaufnahme per Mikrofon-Button ermöglichen (Start/Stopp per Tipp, automatischer Stopp nach spätestens 6 Sekunden). Die Mikrofon-Berechtigung wird beim ersten Zugriff angefragt.

#### Scenario: Aufnahme starten und stoppen

- **WHEN** der Nutzer im Ergebnis-Schritt den Mikrofon-Button tippt und "dreiundsiebzig" sagt
- **THEN** stoppt die Aufnahme per erneutem Tipp oder automatisch und die Erkennung beginnt

#### Scenario: Verweigerte Mikrofon-Berechtigung

- **WHEN** der Nutzer die Mikrofon-Berechtigung verweigert
- **THEN** zeigt die App einen verständlichen Hinweis und die manuelle Eingabe bleibt vollumfänglich nutzbar

### Requirement: Vollständig lokale Erkennung

Die Spracherkennung SHALL ausschließlich auf dem Gerät stattfinden. Während Aufnahme und Erkennung MUST keine Netzwerkverbindung erforderlich sein und Audio MUST das Gerät nicht verlassen. Der einmalige Download der Modell-Dateien ist der einzige erlaubte Netzwerkzugriff dieser Funktion. Die Erkennung SHALL mittels einer grammatik-beschränkten Spracherkennung (Vosk, WebAssembly) erfolgen, deren erlaubte Phrasen genau die deutschen Zahlenwörter 1–250 und das Token `[unk]` umfassen.

#### Scenario: Erkennung im Flugmodus

- **WHEN** das Sprachmodell einmal geladen wurde und das Gerät im Flugmodus ist
- **THEN** funktioniert Aufnahme und Erkennung einer Distanz ohne Einschränkung

#### Scenario: Grammatik-beschränkte Erkennung einer Distanz

- **WHEN** der Nutzer "dreiundsiebzig" sagt und die Grammatik auf Zahlenwörter 1–250 beschränkt ist
- **THEN** liefert die Erkennung "dreiundsiebzig" als Transkript

#### Scenario: Eingabe außerhalb der Grammatik

- **WHEN** der Nutzer etwas sagt, das keinem Zahlenwort 1–250 entspricht (z. B. "hallo")
- **THEN** liefert die Erkennung `[unk]` oder ein leeres Transkript, und die App meldet "nicht verstanden" mit Angebot zur erneuten Eingabe

### Requirement: Deutsches Zahlen-Parsing

Die App SHALL aus dem Transkript die gesprochene Distanz als Zahl extrahieren – sowohl aus deutschen Zahlenwörtern (z. B. "dreiundsiebzig", "hundertfünf") als auch aus Ziffern. Unterstützt werden ausschließlich Werte von **1 bis 250**. Erkannte Werte außerhalb der plausiblen Range werden nicht übernommen.

#### Scenario: Zahlenwort wird erkannt

- **WHEN** das Transkript "dreiundsiebzig" enthält und die aktive Range 60–110 ist
- **THEN** wird der Wert 73 im Bestätigungsdialog angezeigt

#### Scenario: Zahl außerhalb von 1–250

- **WHEN** das Transkript eine Zahl größer als 250 oder 0 enthält (z. B. "dreihundert")
- **THEN** wird kein Wert übernommen und die App meldet "nicht verstanden" mit Angebot zur erneuten Eingabe

#### Scenario: Unverständliche Eingabe

- **WHEN** aus dem Transkript keine plausible Zahl extrahiert werden kann
- **THEN** zeigt die App eine Meldung und bietet erneute Spracheingabe oder manuelle Eingabe an

### Requirement: Bestätigungspflicht

Der erkannte Wert SHALL niemals ohne explizite Bestätigung gespeichert werden. Die App zeigt den Wert groß an, spricht ihn per TTS aus und speichert erst nach Knopfdruck auf "Bestätigen".

#### Scenario: Erkannten Wert bestätigen

- **WHEN** der Wert 73 erkannt, angezeigt und angesagt wurde und der Nutzer "Bestätigen" tippt
- **THEN** wird der Schlag mit dem Wert 73 gespeichert

#### Scenario: Erkannten Wert verwerfen

- **WHEN** der Nutzer im Bestätigungsdialog "Korrigieren" wählt
- **THEN** wird nichts gespeichert und eine erneute Sprach- oder manuelle Eingabe ist möglich

### Requirement: Modell-Management

Beim ersten Start der Sprachfunktion SHALL die App die Modell-Dateien (Vosk-Sprachmodell, ~45 MB, plus WebAssembly-Binaries) vom eigenen App-Host herunterladen, den Fortschritt anzeigen und die Dateien so cachen, dass sie danach offline verfügbar sind. Der Download erfolgt nur auf ausdrücklichen Nutzerwunsch.

#### Scenario: Erstmaliger Modell-Download

- **WHEN** der Nutzer die Sprachfunktion zum ersten Mal aktiviert und dem Download zustimmt
- **THEN** lädt die App die Modell-Dateien mit sichtbarem Fortschritt und meldet die Bereitschaft danach

#### Scenario: Modell ist gecacht

- **WHEN** der Nutzer die Sprachfunktion nach erfolgreichem Download erneut nutzt
- **THEN** steht die Erkennung ohne erneuten Download bereit

### Requirement: Manueller Fallback

Die manuelle Zahleneingabe SHALL jederzeit gleichwertig neben der Spracheingabe erreichbar sein.

#### Scenario: Wechsel zur manuellen Eingabe

- **WHEN** der Nutzer im Ergebnis-Schritt statt des Mikrofon-Buttons die Zifferntastatur nutzt
- **THEN** funktioniert die Erfassung exakt wie ohne Sprachfunktion
