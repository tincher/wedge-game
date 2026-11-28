# E2E Tests Specification

## ADDED Requirements

### Requirement: E2E-Suite deckt den Sync-Entwurf und die Speicherbestätigung ab

Die Playwright-Spec `app/e2e/settings-index.spec.js` SHALL den expliziten Sync-Speicherpfad als zusammenhängenden Ablauf prüfen: Umlegen des Schalters ohne Speichern, sichtbarer Entwurfshinweis und entsperrter Speichern-Button im Viewport, danach Speichern mit „Gespeichert“-Bestätigung in einer `aria-live="polite"`-Zeile und anschließendem Index-Zustand. Die Spec nutzt die Helfer aus `app/e2e/helpers/settings.js` (`openSettings`, `openSync`, `readSettings`) und den Viewport 390×844. Die Assertions MUST beweisen, dass der Schalter allein nichts persistiert (IndexedDB bleibt auf dem alten Wert) und dass die Index-Zusammenfassung den gespeicherten Zustand nennt.

#### Scenario: Umlegen markiert den Entwurf, ohne zu speichern

- **WHEN** der Test die Sync-Unterseite öffnet, `#settings-sync-enabled` umlegt und `readSettings` liest
- **THEN** zeigt `#sync-saved` „Ungespeicherte Änderungen“, der Speichern-Button `#save-sync` liegt vollständig im 844-px-Viewport und IndexedDB enthält weiterhin `syncEnabled: false`

#### Scenario: Index nennt den gespeicherten Zustand plus Entwurfshinweis

- **WHEN** der Test nach dem Umlegen zum Index zurückkehrt und die Sync-Unterseite erneut öffnet
- **THEN** zeigt die Sync-Zeile „Aus“ und „Ungespeicherte Änderung“, und der Schalter steht durch den Entwurf auf „An“

#### Scenario: Speichern bestätigt und aktualisiert den Index

- **WHEN** der Test `#save-sync` klickt
- **THEN** zeigt `#sync-saved` „Gespeichert“, `document.activeElement` ist `#sync-saved`, IndexedDB enthält `syncEnabled: true`, und nach Zurück zeigt die Sync-Zeile „An“ ohne Entwurfshinweis

#### Scenario: Verbindungstest-Ergebnis ist eine Live-Region

- **WHEN** der Test die Sync-Unterseite rendert
- **THEN** trägt `#sync-test-result` `role="status"` und `aria-live="polite"`

#### Scenario: Alle E2E-Tests laufen grün

- **WHEN** `cd app && npm run test:e2e` ausgeführt wird
- **THEN** bestehen alle Tests der Suite (0 failures), inklusive `settings-index.spec.js`

### Requirement: E2E-Suite prüft Header-Geometrie, Schalter-Trefferflächen und Fokus

Die Playwright-Spec `app/e2e/settings-index.spec.js` SHALL bei 390×844 die Kopfzeile jedes Einstellungs-Screens vermessen (Höhe 57 px ±1 px, Titel-Mittelpunkt ±1 px um die Viewport-Mitte, Zurück-Chevron einzeilig), die Toggle-Zeilen auf mindestens 44 px Höhe und `role="switch"` mit zustimmendem `aria-checked` prüfen und den Fokus nach Navigation und Sync-Speichern asserten. Die Messungen erfolgen per `boundingBox()` und `getBoundingClientRect()` im gebauten Bundle; die Spec nutzt `app/e2e/helpers/settings.js`.

#### Scenario: Header bleibt auf allen fünf Screens stabil

- **WHEN** der Test die fünf Gruppen öffnet und jeweils die Kopfzeile und den Titel vermisst
- **THEN** ist die Kopfzeile 57 px (±1 px) hoch, der Titel-Mittelpunkt liegt innerhalb 1 px um 195, und der Zurück-Button ist 44×44 px ohne Umbruch

#### Scenario: Schalter-Zeilen sind 44 px hoch und melden sich als switch

- **WHEN** der Test Spracheingabe und Sync öffnet
- **THEN** ist jede `.toggle-row` mindestens 44 px hoch, und `getByRole('switch')` findet den Schalter mit passendem `aria-checked`

#### Scenario: Navigation setzt den Fokus auf die Überschrift

- **WHEN** der Test vom Index die Gruppe Einheit und Schwelle öffnet und danach zurückgeht
- **THEN** ist `document.activeElement` jeweils die sichtbare `h1`

#### Scenario: Alle E2E-Tests laufen grün

- **WHEN** `cd app && npm run test:e2e` ausgeführt wird
- **THEN** bestehen alle Tests der Suite (0 failures), inklusive `settings-index.spec.js`

### Requirement: E2E-Suite prüft Löschdialog, Bearbeiten-Aktionen und Build-Stempel

Die Playwright-Specs `app/e2e/bag-screen.spec.js` und `app/e2e/settings-build-stamp.spec.js` SHALL die verbleibenden Kritikpunkte abdecken: Escape schließt die Löschbestätigung ohne Löschung und gibt den Fokus auf den Zeilen-Button zurück; eine offene Bearbeitung und eine Löschbestätigung koexistieren nicht; die Bearbeiten-Aktionen sind je mindestens 44 px hoch und einzeilig; der Build-Stempel ist mindestens 12 px groß. Die Bag-Spec nutzt `openSettings`, `addClub` und `readClubRows` aus `app/e2e/helpers/settings.js`, die Build-Spec `openSettings`.

#### Scenario: Escape schließt die Löschbestätigung

- **WHEN** der Test einen Schläger löscht antippt und Escape drückt
- **THEN** ist `#delete-confirm` geschlossen, der Schläger ist noch in der Liste, und `document.activeElement` ist der Löschen-Button der Zeile

#### Scenario: Löschbestätigung schließt die Bearbeitung

- **WHEN** der Test eine Bearbeitung öffnet und für einen anderen Schläger Löschen antippt
- **THEN** ist `#club-form` geschlossen und nur die Bestätigung für den angetippten Schläger sichtbar

#### Scenario: Bearbeiten-Aktionen sind einzeilig und 44 px hoch

- **WHEN** der Test die Bearbeitung bei 390 px öffnet
- **THEN** sind `#cancel-club` und `#save-club` je mindestens 44 px hoch, und ihre Beschriftungen passen in eine Zeile

#### Scenario: Build-Stempel ist mindestens 12 px

- **WHEN** der Test die Einstellungen öffnet
- **THEN** berechnet der Browser für `#build-stamp` eine Schriftgröße von mindestens 12 px

#### Scenario: Alle E2E-Tests laufen grün

- **WHEN** `cd app && npm run test:e2e` ausgeführt wird
- **THEN** bestehen alle Tests der Suite (0 failures), inklusive `bag-screen.spec.js` und `settings-build-stamp.spec.js`
