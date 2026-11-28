# Practice Session Specification

## ADDED Requirements

### Requirement: Ziel und Ist sind in jedem Zustand getrennt sichtbar

In jedem Zustand der laufenden Session, in dem ein Schlag erfasst oder bestätigt wird (`awaiting-result`, `confirming-countdown` und die Anzeige nach dem Speichern), SHALL die zuletzt angesagte Ziel-Distanz als eigene, dauerhaft sichtbare Zeile über der großen Zahl stehen: Label „Ziel“, Wert und Session-Einheit, z. B. `Ziel 76 yd` (`.target-line`). Die große Zahl SHALL ausschließlich die Ist-Distanz zeigen und ein eigenes Label tragen: „Ist“ in der Eingabe (`.display-label`), „Erkannte Distanz“ für einen per Sprache erkannten Wert und „Eingegebene Distanz“ für einen manuell bestätigten Wert (bestehende `.confirm-label`). Ziel und Ist MUST NOT dasselbe Element sein.

Die Ziel-Zeile MUST beim ersten Zifferntipp, bei `⌫`, bei `C`, beim Nudgen mit ±1/±5 und während des Countdowns unverändert sichtbar bleiben. Ist die Ist-Eingabe mit dem Ziel vorbelegt, SHALL die App das ausdrücklich mit `Ziel übernommen` benennen, solange der Wert unverändert ist; die erste Änderung des Werts SHALL den Hinweis entfernen. `C` SHALL die Ist-Eingabe leeren (Anzeige `0`, „Weiter“ gesperrt) und MUST das Ziel nicht wiederherstellen. Beide Werte SHALL für Hilfstechnologie getrennt benannt sein: die Ziel-Zeile mit `aria-label` `Ziel-Distanz 76 yd`, die große Zahl mit `aria-label` `Ist-Distanz 80 yd` (jeweils aktueller Wert und Einheit). Die Ziel-Zeile MUST NOT in einer Live-Region liegen, damit Zustandswechsel sie nicht erneut vorlesen.

#### Scenario: Ziel bleibt beim Tippen stehen

- **WHEN** die Session mit Ziel 76 yd in `awaiting-result` steht und der Nutzer die Ziffern 8 und 0 tippt
- **THEN** zeigt die Ziel-Zeile weiterhin `Ziel 76 yd`, die große Zahl zeigt `80`, ihr Label lautet `Ist`, und der Hinweis `Ziel übernommen` ist verschwunden

#### Scenario: Ziel bleibt im Countdown stehen

- **WHEN** die App das Ziel 76 yd angesagt hat und der Nutzer den Wert 80 bestätigt oder per Sprache erkennt
- **THEN** zeigt der `confirming-countdown`-Zustand die Ziel-Zeile `Ziel 76 yd`, die große Zahl `80` und das Label `Erkannte Distanz` bzw. `Eingegebene Distanz`

#### Scenario: Vorbelegung ist benannt

- **WHEN** die Session in `awaiting-result` mit dem vorbelegten Ziel 76 yd öffnet
- **THEN** zeigt die große Zahl `76`, ihr Label lautet `Ist`, darunter steht `Ziel übernommen`, und die Ziel-Zeile zeigt ebenfalls `Ziel 76 yd`

#### Scenario: C leert nur die Ist-Eingabe

- **WHEN** der Nutzer 118 eingibt und anschließend `C` tippt
- **THEN** zeigt die große Zahl `0`, „Weiter“ ist gesperrt, und die Ziel-Zeile zeigt unverändert `Ziel 114 yd`

#### Scenario: Screenreader trennt Ziel und Ist

- **WHEN** ein Screenreader die Anzeige bei Ziel 76 yd und Ist 80 yd liest
- **THEN** nennt er `Ziel-Distanz 76 yd` und `Ist-Distanz 80 yd` als getrennte Werte und nicht eine unbenannte Zahl

### Requirement: Voice-Status ist im Display-Block sichtbar und über der Falz

Ist Spracheingabe für die Session aktiviert, SHALL der Voice-Status in jedem Zustand innerhalb des Display-Blocks direkt unter der großen Zahl stehen (`.voice-status`), nicht am unteren Rand der Ansicht und nicht nach der primären Aktion. Er SHALL mit 1rem gesetzt sein, auf dem Hintergrund mindestens 7:1 Kontrast erreichen, `role="status"` und `aria-live="polite"` tragen und den aktuellen Zustand benennen: `Hört zu …` bei aktiver Aufnahme, `Erkennt …`, `Modell wird geladen …`, `Fehler`; ist Sprache aktiviert, aber keine Aufnahme aktiv, SHALL `Sprache bereit` stehen. Bei deaktivierter Spracheingabe MUST die Zeile entfallen.

Der Status SHALL einen zweiten, nicht rein farblichen Hinweis tragen (`.voice-dot`, Punkt oder Ring), der bei aktiver Aufnahme pulsiert und bei `prefers-reduced-motion: reduce` nicht animiert. Seine Höhe SHALL in jedem Zustand reserviert sein, sodass Ziel-Zeile, große Zahl und primäre Aktion beim Wechsel zwischen `Hört zu …`, `Sprache bereit` und `Erkennt …` nicht springen. Die Zeile MUST bei 375×667 und 320×568 ohne Scrollen vollständig im Viewport liegen.

#### Scenario: Status steht unter der Zahl

- **WHEN** der Test eine Session mit aktivierter Sprache bei 390×844 startet
- **THEN** liegt `.voice-status` unterhalb der großen Zahl und oberhalb der primären Aktion, zeigt `Hört zu …` und trägt `role="status"` sowie `aria-live="polite"`

#### Scenario: Status bleibt auf kleinen iPhones sichtbar

- **WHEN** der Test die Session bei 375×667 und bei 320×568 öffnet
- **THEN** liegt `.voice-status` vollständig innerhalb des Viewports (Unterkante ≤ Viewport-Höhe) und ist ohne Scrollen sichtbar

#### Scenario: Zustandswechsel verschiebt nichts

- **WHEN** der Status von `Hört zu …` über `Erkennt …` zurück zu `Hört zu …` wechselt
- **THEN** bleibt die vertikale Position von Ziel-Zeile, großer Zahl und `.voice-status` jeweils innerhalb von 1 px gleich

#### Scenario: Sprache aus und Sprache bereit sind unterscheidbar

- **WHEN** der Test eine Session mit deaktivierter Sprache und eine mit aktivierter, aber ruhender Aufnahme vergleicht
- **THEN** fehlt `.voice-status` bei deaktivierter Sprache vollständig, und bei aktivierter Sprache steht `Sprache bereit`

#### Scenario: Punkt ist kein reiner Farbunterschied

- **WHEN** der Test die Session mit `prefers-reduced-motion: reduce` rendert
- **THEN** ist `.voice-dot` vorhanden, und seine berechnete Animation ist `none`; der Zustand bleibt über den Text lesbar

### Requirement: Jeder gespeicherte Schlag ist beurteilbar und rückgängig zu machen

Nach jedem automatisch oder manuell gespeicherten Schlag SHALL die App im `.shot-feedback`-Block unter der großen Zahl ein Urteil für genau diesen Schlag anzeigen: bei einem Treffer `✓ Innerhalb · <Abweichung> <Einheit>` (bei Abweichung 0: `✓ Innerhalb · genau`), sonst `– <Abweichung> <Einheit> daneben`. Die Abweichung ist `|Ist − Ziel|` in der Session-Einheit, kaufmännisch gerundet; die Trefferentscheidung MUST exakt der Session-Schwelle folgen (Capability `session-tolerance`, keine Rundung der Entscheidung). Das Urteil (`.shot-verdict`) SHALL eine `role="status"`-Live-Region sein.

Zusammen mit dem Urteil SHALL eine sekundäre Aktion `Rückgängig` (`#undo-shot`, mindestens 44 px hoch, zugänglicher Name `Letzten Schlag rückgängig machen`) den zuletzt gespeicherten Schlag anbieten. In `awaiting-result` SHALL das Urteil sichtbar bleiben, bis der nächste Schlag gespeichert oder die Session beendet wird; es MUST NOT nach einer festen Zeit verschwinden. Im Bestätigungs-Countdown sowie vor dem ersten gespeicherten Schlag MUST `#undo-shot` nicht sichtbar sein.

Ein Tipp auf `#undo-shot` SHALL genau den zuletzt gespeicherten Schlag löschen (auch in der Datenbank), die Trefferzahl im Kopf um eins verringern, das Urteil entfernen und die Session offen auf `#/session/<id>` lassen. Anschließend SHALL die App wieder die Ziel-Distanz des gelöschten Schlags als Ziel-Zeile zeigen, die gelöschte Ist-Distanz als vorbelegte Eingabe anbieten und dieses Ziel erneut ansagen, ohne ein neues Ziel zu ziehen. Ein neues Ziel wird erst mit dem nächsten Speichern gezogen. Nach dem Rückgängigmachen MUST der Schlag in Zusammenfassung, Export und Kennzahlen fehlen.

#### Scenario: Treffer wird benannt

- **WHEN** ein Schlag mit Ziel 80 yd und Ist 78 yd bei einer absoluten Schwelle von 5 yd gespeichert wird
- **THEN** zeigt `.shot-verdict` `✓ Innerhalb · 2 yd` und `#undo-shot` ist sichtbar

#### Scenario: Fehlschlag wird benannt

- **WHEN** ein Schlag mit Ziel 80 yd und Ist 70 yd bei einer absoluten Schwelle von 5 yd gespeichert wird
- **THEN** zeigt `.shot-verdict` `– 10 yd daneben` und `#undo-shot` ist sichtbar

#### Scenario: Urteil bleibt bis zum nächsten Schlag

- **WHEN** der Test nach dem Speichern 5 Sekunden wartet
- **THEN** sind `.shot-verdict` und `#undo-shot` weiterhin sichtbar; nach dem Speichern des nächsten Schlags nennt das Urteil den neuen Schlag

#### Scenario: Rückgängig entfernt genau den letzten Schlag

- **WHEN** zwei Schläge gespeichert sind und der Nutzer `#undo-shot` tippt
- **THEN** zeigt der Kopf `1 Schläge`, das Urteil ist entfernt, die URL ist weiterhin `#/session/<id>`, und in IndexedDB existiert nur noch der erste Schlag

#### Scenario: Rückgängig stellt Ziel und Wert wieder her

- **WHEN** ein Schlag mit Ziel 76 yd und Ist 80 yd gespeichert und anschließend `#undo-shot` getippt wird
- **THEN** zeigt die Ziel-Zeile wieder `Ziel 76 yd`, die große Zahl zeigt vorbelegt `80`, und der nächste gespeicherte Schlag zieht ein neues Ziel

#### Scenario: Kein Rückgängig vor dem ersten Schlag oder im Countdown

- **WHEN** die Session vor dem ersten Speichern oder im `confirming-countdown` steht
- **THEN** existiert `#undo-shot` nicht, und es ist keine Rückgängig-Aktion sichtbar

#### Scenario: Rückgängig wirkt auf die Zusammenfassung

- **WHEN** der Nutzer den einzigen gespeicherten Schlag rückgängig macht und die Session beendet
- **THEN** zeigt die Zusammenfassung keine Schläge, und die Kennzahlen zählen die Session ohne diesen Schlag

### Requirement: Primäre Aktion bleibt bei kleinen Screens und großer Schrift erreichbar

In jedem Zustand der laufenden Session SHALL die primäre Aktion („Weiter“ bzw. „Bestätigen“) vollständig innerhalb des Viewports liegen und mindestens 44 px hoch sein, auch bei 375×667, 320×568 und bei 200 % Wurzel-Schriftgröße (32 px). Sie SHALL oberhalb von `env(safe-area-inset-bottom)` am unteren Rand verankert sein. Die große Zahl SHALL gegen die Viewport-Höhe gedeckelt werden, und das Numpad SHALL eine maximale Höhe statt eines festen Seitenverhältnisses erhalten; der Inhalt oberhalb der Aktion darf scrollen, ohne die Aktion zu verschieben oder zu überdecken. Es MUST keinen horizontalen Überlauf geben (`document.documentElement.scrollWidth === clientWidth`). Ziel-Zeile und Voice-Status SHALL ohne Scrollen sichtbar bleiben.

#### Scenario: 375×667 hält die Aktion im Blick

- **WHEN** der Test die Session bei 375×667 öffnet
- **THEN** liegt `#submit-input` vollständig im Viewport (Unterkante ≤ 667), ist mindestens 44 px hoch, und Ziel-Zeile sowie `.voice-status` sind ohne Scrollen sichtbar

#### Scenario: 320×568 hält die Aktion im Blick

- **WHEN** der Test die Session bei 320×568 öffnet
- **THEN** liegt `#submit-input` vollständig im Viewport (Unterkante ≤ 568), ist mindestens 44 px hoch, und es gibt keinen horizontalen Überlauf

#### Scenario: 200 % Text verdrängt die Aktion nicht

- **WHEN** der Test die Session mit 32 px Wurzel-Schriftgröße bei 390×844 öffnet
- **THEN** liegt `#submit-input` vollständig im Viewport, ist mindestens 44 px hoch, und `scrollWidth` ist nicht größer als `clientWidth`

#### Scenario: Countdown-Aktionen bleiben erreichbar

- **WHEN** der Test den `confirming-countdown` bei 320×568 öffnet
- **THEN** liegt `#confirm-shot` vollständig im Viewport und ist mindestens 44 px hoch, und `#correct-shot` ist ohne Scrollen erreichbar, während die Ziel-Zeile sichtbar bleibt
