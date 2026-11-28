# Proposal

## Why

Wird ein Schläger in einer anderen Anzeige-Einheit als seiner gespeicherten Einheit bearbeitet, zeigt das Formular gerundete umgerechnete Distanzen an. Beim Speichern landen diese Anzeige-Werte bisher unverändert in der Datenbank; ein unverändertes PW mit 100–135 yd wird so zu 91–123 yd. Das verfälscht die Trainings-Ranges still.

## What Changes

- Bearbeitete Schläger behalten ihre gespeicherte Einheit; geänderte Distanzen werden aus der Anzeige-Einheit zurückgerechnet.
- Unveränderte, gerundet angezeigte Werte behalten exakt ihre gespeicherten Distanzen.
- Neue Schläger werden weiterhin in der aktiven Anzeige-Einheit gespeichert.
- Keine UI-Überarbeitung und keine neuen Formularfelder.
- Playwright- und Vitest-Regressionstests decken Bearbeiten und Anlegen ab.

## Capabilities

### New Capabilities

- `e2e-tests`: Browser-Regression für die Anzeige- und Speichereinheit in `app/e2e/club-units.spec.js`.

### Modified Capabilities

- `club-configuration`: Bearbeiten erhält die gespeicherte Einheit; neue Schläger verwenden weiterhin die aktive Anzeige-Einheit.

## Impact

- **App:** `app/src/ui/configView.js` normalisiert die Distanzwerte beim Speichern des Formulars.
- **Tests:** `app/src/ui/configView.test.js` und `app/e2e/club-units.spec.js`.
- **Out of scope:** Settings-Redesign und weitere Distanz- oder Statistikpfade.
