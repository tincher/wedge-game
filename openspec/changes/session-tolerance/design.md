# Design

## Context

Heute: `settings.threshold` (Default 5) + `thresholdUnit` (Default 'm'), global konfigurierbar in `configView`; `computeStats` vergleicht gerundete Abweichungen mit gerundet umgerechneter Schwelle. Sessions speichern Range/Modus/Einheit, aber keine Schwelle. Siehe proposal.md – Why.

## Goals / Non-Goals

**Goals:**
- Toleranz pro Session: absolut oder prozentual, einmalig im Setup wählbar
- Exakter, reproduzierbarer Innerhalb-Check (Basis für Statistik und Exporte)
- Einstellungen bleiben der Default für neue Sessions

**Non-Goals:**
- Live-Anpassung der Schwelle in der Session-Zusammenfassung (bewusst verworfen)
- Änderung der Statistik-Anzeige (Treffer-%, Ø-Abweichung bleiben)
- Fallback für Alt-Sessions (Annahme: keine vorhanden)
- Sync/Export selbst (Folge-Changes `server-sync`, `app-csv-export`, `server-csv-export`)

## Decisions

1. **Zwei Modi mit exakter Definition.** `absolut`: |Ist − Ziel| ≤ Schwellenwert (Distanz in Session-Einheit). `prozentual`: |Ist − Ziel| ≤ Ziel × Wert / 100. Prozentual ist einheitenunabhängig (relativ zum Ziel). *Alternative:* asymmetrische Bänder (−x/+y) – nicht gewünscht; die Toleranz bleibt symmetrisch um das Ziel.

2. **Prozentual Dezimalwerte, absolut ganzzahlig.** Eingaben sind Distanzen (ganze Zahlen); Prozentwerte dürfen dezimal sein (z. B. 7.5 %). Nicht-ganzzahlige absolute Werte werden mit Fehlermeldung abgelehnt (konsistent mit der Range-Validierung).

3. **Absolute Toleranz in Session-Einheit.** Der Settings-Default (Wert + Einheit) wird beim Setup exakt in die Session-Einheit umgerechnet und gespeichert (1 yd = 0.9144 m). *Alternative:* separate Einheitenwahl pro Session – verworfen (unnötige Komplexität; die Session hat bereits eine Einheit).

4. **Override nur im Setup.** Die Schwelle wird beim Start vorbefüllt und kann dort geändert werden; danach ist sie unveränderlich und Teil der Session. *Alternativen:* Anpassung in der Zusammenfassung mit Live-Neuberechnung – verworfen (Nutzerentscheidung: nur Override beim Start); beides – ebenfalls verworfen.

5. **Session-Felder:** `toleranceMode` ('absolute' | 'percent'), `tolerance` (Zahl), `toleranceUnit` (bei absolut die Session-Einheit; bei prozentual wird die Session-Einheit ebenfalls gespeichert, damit Exporte die Spalte immer füllen können). Settings-Felder: `thresholdMode`, `threshold` (bestehend), `thresholdUnit` (bestehend).

6. **Exakter Check, gerundete Anzeige.** Der Innerhalb-Check rechnet ohne Rundung (auch die Einheitenumrechnung der Schwelle); die angezeigte Ø-Abweichung bleibt gerundet wie bisher. *Grund:* Statistik und CSV-Exporte müssen dieselben Treffer entscheiden; der Export ist rohwertgenau. Die heutige Rundung im Check (`Math.round` in `computeStats`) entfällt für den Vergleich.

7. **Keine Alt-Sessions.** Es existieren keine Sessions ohne Toleranz-Felder; kein Fallback wird implementiert (Nutzerentscheidung).

## Risks / Trade-offs

- [Exakter Check ändert Trefferergebnisse gegenüber heute] → bewusst: Rundungsartefakte (z. B. 5 m → 5.47 yd → gerundet 5) entfallen; Tests decken die Grenzfälle ab
- [Prozentuale Toleranz bei kleiner Ziel-Distanz sehr eng] → akzeptiert; der Nutzer wählt Modus und Wert pro Session
- [Folge-Changes müssen die Felder übernehmen] → Abhängigkeiten im Proposal benannt; Sync-Payload und Export-Schema werden dort definiert

## Migration Plan

1. Settings-Felder + UI (Modus/Wert), Defaults kompatibel (absolut, 5 m)
2. Session-Felder + Setup-Override; neue Sessions speichern die Schwelle
3. `computeStats` modusabhängig + exakt; Tests grün
4. Rollback: Felder bleiben abwärtskompatibel lesbar; alte Statistik-Logik wiederherstellbar
