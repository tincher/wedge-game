# Design-Kritiken 2026-11-28

Sweep über die Screen-Flächen, die bis dahin noch nie kritisiert worden waren. Jede Kritik hat einen OpenSpec-Change, der die P0-/P1-Befunde in Anforderungen und Szenarien überführt.

| Screen | Score /40 | Bericht | OpenSpec-Change | Capability | Status |
| --- | --- | --- | --- | --- | --- |
| App-Shell & Startup | 20/40 | [`2026-11-28-app-shell-startup.md`](2026-11-28-app-shell-startup.md) | `startup-failure-recovery` | `app-startup` | proposed |
| Laufende Session | 22/40 | [`2026-11-28-session.md`](2026-11-28-session.md) | `session-target-context` | `practice-session` | proposed |
| Session-Zusammenfassung | 19/40 | [`2026-11-28-stats.md`](2026-11-28-stats.md) | `summary-payoff` | `session-stats` | proposed |
| Sessions (Verlauf-Hub) | 25/40 | [`2026-11-28-sessions.md`](2026-11-28-sessions.md) | `history-hub-resume` | `session-history`, `screen-routing` | proposed |

Setup und Einstellungen sind bewusst nicht Teil dieses Sweeps: Der Nutzer hat ihn auf Screens begrenzt, die noch nie kritisiert wurden, und beide waren bereits Gegenstand eigener Kritik- und Change-Runden. Deshalb gibt es hier weder einen Setup- noch einen Einstellungs-Bericht und keinen Change für sie.

Alle Befunde stammen aus gerendertem, geseedetem Zustand bei 390×844 (DPR 2, iPhone-Klasse, dunkel) mit gemessenen Werten – Screenshots, DOM-Messungen, `getComputedStyle` und Detektor-Läufe – nicht aus einer reinen Code-Lektüre. Wo eine Aussage nur visuell belegt ist, steht das im jeweiligen Bericht ausdrücklich.
