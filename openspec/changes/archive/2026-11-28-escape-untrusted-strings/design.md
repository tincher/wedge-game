## Context

Die App erzeugt ihre Ansichten mit Template-Strings und `innerHTML` (`setupView.js`, `sessionView.js`, `sessionsView.js`, `statsView.js`, `configView.js`). `configView.js` besitzt bereits einen privaten `escapeHtml`-Helfer und nutzt ihn für Schlägernamen, Server-URL und `aria-label`; die übrigen Ansichten interpolieren `clubName` ungefiltert. `clubName` wird beim Session-Start aus dem Club kopiert und lebt danach in `sessions` – ein Payload reist also mit der Session weiter. Der Sync schreibt Clubs von außen; die lokale Datenbank ist damit keine vertrauenswürdige Quelle.

Statische Auslieferung erfolgt über Caddy (`app/Caddyfile`), der Build über Vite; `index.html` ist die einzige Stelle, die in Dev und Prod gleich durchlaufen wird.

## Goals / Non-Goals

**Goals:**
- Kein Datenwert kann Markup erzeugen oder Code ausführen – unabhängig davon, welcher Screen ihn rendert.
- Eine zweite, unabhängige Schicht (CSP) fängt Inline-Handler ab, auch wenn künftig eine Render-Stelle vergessen wird.
- Der Schutz kostet keine Funktion: Spracheingabe, Sync, Offline-Betrieb und PWA-Installation bleiben unverändert.

**Non-Goals:**
- Keine Sanitizer-Bibliothek und kein Rich-Text: die App zeigt nur Klartext, also genügt Escaping an der Grenze.
- Kein Auth-/Berechtigungsmodell und keine Server-Header-Härtung in Caddy (Meta-CSP deckt das Risiko; Header kann ein eigener Change nachziehen).
- Keine Änderung an Datenmodell, Sync oder Export.

## Decisions

### 1. Escaping an der Render-Grenze, nicht beim Speichern

Ein geteiltes Modul `app/src/ui/escapeHtml.js` exportiert `escapeHtml(value)` (ersetzt `&`, `<`, `>`, `"`, `'`) und wird von `setupView`, `sessionView`, `sessionsView`, `statsView` sowie `configView` (statt der lokalen Kopie) importiert. Gespeichert wird der Rohwert; escaped wird ausschließlich beim Einsetzen in Markup.

- **Warum:** Escaping beim Speichern würde Daten verändern, den CSV-Export verfälschen und den Sync-Wert doppelt escapen.
- **Alternative verworfen:** DOMPurify – für reine Textfelder unnötiges Gewicht und eine Allowlist, die niemand pflegt.

### 2. Optionen und Fehlerabsatz per DOM, nicht per Template

Der Schläger-`<option>`-Baum wird mit `document.createElement('option')` + `textContent` + `dataset` gebaut; die Startfehlermeldung in `main.js` wird über `document.createElement('p')` + `textContent` eingesetzt. Alle übrigen Datenwerte in Template-Strings laufen durch `escapeHtml`, auch Attributwerte.

- **Warum:** DOM-Aufbau schließt Attribut-Kontexte (Anführungszeichen, `onfocus=`) strukturell aus; das ist robuster als das Merken, welche Interpolation in welchem Kontext steht.
- **Alternative verworfen:** Nur das eine bekannte `${c.name}` fixen – lässt `clubName` in Session, Verlauf und Statistik offen.

### 3. Zu prüfende Render-Stellen (vollständige Liste)

| Datei | Wert | Behandlung |
| --- | --- | --- |
| `setupView.js:28` | Schlägername im `<option>` | DOM-Aufbau, `textContent` |
| `sessionView.js:41` | `session.clubName` | `escapeHtml` |
| `sessionsView.js:37` | `session.clubName` | `escapeHtml` |
| `statsView.js:31` | `clubName` in Tabellenzelle | `escapeHtml` |
| `statsView.js:138/139/156` | Eingabewert/`data-id` der Schlag-Bearbeitung | `escapeHtml` (Defense in Depth, Werte sind numerisch) |
| `configView.js:753/757/763/796/805` | Name, `aria-label`, `data-id` | bestehendes Escaping, Import vereinheitlichen |
| `main.js:24` | `err.message` | `textContent` |

- **Warum:** Der Angriff ist heute im Setup reproduziert, der Wert reist aber weiter; eine Teilreparatur wäre ein falsches Sicherheitsgefühl.

### 4. CSP als Meta-Policy mit engen Skript-Ausnahmen

`app/index.html` erhält im `<head>`:

```
default-src 'self';
script-src 'self' 'wasm-unsafe-eval';
worker-src 'self' blob:;
style-src 'self' 'unsafe-inline';
img-src 'self' data: blob:;
font-src 'self' data:;
media-src 'self' blob:;
connect-src 'self' https: http: ws: wss:;
manifest-src 'self';
object-src 'none';
base-uri 'self'
```

- **Warum `script-src` ohne `'unsafe-inline'`:** genau das neutralisiert `onerror=`/`onload=` in eingeschleustem Markup. `'wasm-unsafe-eval'` und `worker-src blob:` sind für Vosk/WASM nötig; `connect-src` bleibt offen, weil die Sync-URL vom Nutzer kommt (auch http im Heimnetz) – die Skript-Ausführung bleibt davon unberührt.
- **Warum `style-src 'unsafe-inline'`:** Vite und einzelne `element.style`-Zugriffe brauchen Inline-Styles; Style-Injection ist kein Skript-Ausführungspfad.
- **Alternative verworfen:** CSP nur als Caddy-Header – gilt nicht im Dev-/Preview-Lauf und ist nicht mit dem App-Stand versioniert; beides wird hier gebraucht.

### 5. Verifikation in Dev, Preview und E2E

CSP wird in `npm run dev`, `npm run preview` und im Docker-Build geprüft, weil Vite in Dev andere Skript-/WebSocket-Pfade nutzt. Der Sicherheits-Spec läuft in der normalen Suite und prüft zusätzlich die Konsolenmeldung bei manuell eingeschleustem `<img onerror>`.

- **Warum:** Eine Policy, die nur im Build greift oder nur in Dev, ist keine Zusicherung.

## Risks / Trade-offs

- **CSP bricht Vosk/WASM oder den Recorder** → `'wasm-unsafe-eval'`, `worker-src blob:`, `media-src blob:` sind explizit erlaubt; `voice-session.spec.js`, `voice-input.spec.js` und `voice-settings.spec.js` sind Teil des Gates.
- **CSP bricht den Vite-Dev-Client (HMR)** → `connect-src` erlaubt `ws:`/`wss:`; wird in `npm run dev` manuell geprüft, bevor der Change abgeschlossen wird.
- **Doppeltes Escaping zeigt `&lt;`** → der Helfer wird nur einmal pro Render-Stelle angewandt; Tests prüfen das Literal `<b>Eisen</b>` in allen vier Ansichten.
- **Bestehende Daten mit `&` werden anders angezeigt** → `escapeHtml` dekodiert nicht, sondern kodiert nur; ein Name „Driver & 3W“ bleibt „Driver & 3W“.
- **Meta-CSP kann `frame-ancestors` nicht setzen** → Clickjacking ist hier nicht das Risiko; ein Header-Change kann das später ergänzen.

## Migration Plan

Keine Migration. Ausrollen mit dem nächsten App-Build; Rollback ist ein Revert von `index.html` und der Render-Stellen. Alte Sessions mit bereits gespeicherten Payloads werden durch das Escaping beim nächsten Render unschädlich.

## Open Questions

Keine.
