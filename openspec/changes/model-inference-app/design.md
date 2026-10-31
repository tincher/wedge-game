# Design

## Context

Baut auf `app-core-game` (State Machine, Ziel-Auswahl-Hook, Einheiten-Umrechnung) und `training-pipeline` (Modell-Contract: JSON mit `unit: "m"`, `weights: [{distance, weight}]`, Exploration bereits eingemischt) auf. Der Download nutzt die konfigurierte `serverUrl` (Heimnetz). Siehe proposal.md – Why.

## Goals / Non-Goals

**Goals:**
- Ein einziger, klarer Eingriffspunkt in die Ziel-Auswahl: Modell vorhanden → gewichtet ziehen, sonst uniform random
- Lokale Modell-Ablage mit vollständiger Transparenz (Datum, Datenlage) für den Nutzer
- Statistisch korrektes, testbares Sampling

**Non-Goals:**
- Inferenz von ONNX-/Baum-Modellen (der JSON-Contract bleibt; komplexere Formate wären ein späterer Change hinter derselben Lade-Schnittstelle)
- Automatisches Modell-Update im Hintergrund (Laden bleibt bewusst manuell per Knopfdruck)
- Clientseitiges Lernen oder Adaptieren der Gewichte

## Decisions

1. **Sampling per Inversionsmethode über kumulierter Verteilung.** Beim Laden des Modells wird die CDF der Gewichte vorbereitet; pro Ansage: `u ~ crypto-uniform [0,1)` → Binary Search in der CDF → Distanz. O(log n) pro Ziehung, exakt gewichtstreu, mit `crypto.getRandomValues` konsistent zur bisherigen Zufallsquelle. Alternative Alias-Methode: verworfen (unnötige Optimierung bei ~100 Bins).

2. **Neuer IndexedDB-Store `models`:** `{ clubId, payload, fetchedAt }` – `payload` ist das unveränderte Server-JSON. Keine clientseitige Validierung über Pflichtfelder hinaus (`club_id`, `weights` nicht leer); ungültige Modelle werden verworfen und das alte bleibt aktiv.

3. **Eingriffspunkt Ziel-Auswahl:** Die State Machine fragt vor jeder Ansage einen `TargetSelector` an: `selectTarget(clubId, rangeMin, rangeMax, unit)` → Zahl in Anzeige-Einheit. Implementierung: modellgestützt (Umrechnung m → Anzeige-Einheit, Rundung) oder Random-Fallback. Die Trennung hält `practice-session` stabil und macht den Strategiewechsel an einer Stelle testbar.

4. **Einheiten-Brücke im Selector, nicht im Modell.** Das Modell bleibt in Metern; die Umrechnung (× 1/0,9144 für Yards) mit ganzzahliger Rundung erfolgt bei der Ansage. So bleibt der Modell-Contract einheitsstabil, egal wie der Nutzer die Anzeige umstellt.

5. **Range-Konflikt nur kommentieren, nicht blockieren.** Deckt das Modell eine andere Range ab als aktuell konfiguriert (z. B. Range nachträglich geändert), zeigt die UI einen Hinweis, nutzt das Modell aber weiter – die Modell-Range ist die konsistentere Datenbasis. Der Nutzer kann durch erneutes Training/Laden auflösen.

6. **Fehlerbehandlung Download:** Unterscheidung 404 (fachlich: noch nichts trainiert → Hinweis) vs. Netzwerk-/Serverfehler (technisch → Fehlermeldung mit URL-Hinweis). In beiden Fällen bleibt der Bestand unverändert.

## Risks / Trade-offs

- Veraltetes Modell bleibt lange aktiv → Datum und `sample_count` immer sichtbar; der Nutzer steuert die Aktualisierung selbst (Knopfdruck).
- Statistische Tests auf "signifikant häufiger" sind flaky-anfällig → Tests prüfen mit festem Seed/ injizierter Zufallsfolge exakt und zusätzlich mit großen Stichproben gegen Toleranzbänder (χ²-ähnlich, grobe Schranken), nicht mit harten Schwellen.
- Rundung bei der Einheiten-Umrechnung kann benachbarte Bins auf dieselbe angezeigte Zahl abbilden (m→yd) → akzeptiert; die Varianz der Ansagen bleibt praktisch erhalten.
