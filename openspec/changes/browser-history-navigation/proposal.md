# Proposal

## Why

Die PWA rendert heute aus einem reinen In-Memory-Zustand (`state.view`, `state.configScreen`) und lässt die URL unverändert. Deshalb tut der Zurück-Button des Browsers nicht, was Nutzer erwarten: Er verlässt die App oder springt zu einem beliebigen früheren Dokument, statt zur vorherigen Ansicht. Screens lassen sich nicht verlinken, ein Reload landet immer im Setup, und die iOS-Zurück-Geste (die den Browser-Verlauf nutzt) ist im Home-Screen-Betrieb wirkungslos.

## What Changes

- **Jeder Top-Level-Screen bekommt eine lesbare URL** (Hash-Routing, damit der Service-Worker-Precache von `/` unverändert offline funktioniert): Setup, Session, Statistik, Sessions-Liste, Einstellungen und die fünf Einstellungs-Unterseiten.
- **Browser-Verlauf wird zum Navigationsmodell**: Ein Screen-Wechsel legt genau einen History-Eintrag an; Back/Forward stellen den Screen wieder her; Back auf dem ersten Screen verlässt die App (kein Trap).
- **In-App-Zurück arbeitet mit dem Verlauf**: `#config-back`, `#back-to-setup` und die übrigen Zurück-Affordances springen einen Verlaufseintrag zurück statt einen neuen anzulegen. Auf einem Deep-Link (kein interner Vorgänger) ersetzen sie den Eintrag durch das sinnvolle Ziel, damit Back die App verlässt.
- **Reload und Deep-Link stellen den Screen wieder her, auch offline**: Die Session-/Statistik-URL trägt die Session-ID; nach einem Reload werden Session und Schläge aus IndexedDB geladen. Eine laufende Session wird fortgesetzt, eine beendete auf ihre Zusammenfassung umgeleitet.
- **Entwürfe bleiben unverändert**: Einstellungs-Entwürfe überleben jede Navigation innerhalb der Einstellungen; erst das Verlassen des Einstellungsbereichs (per In-App-Zurück oder Browser-Zurück) verwirft sie wie heute.
- **Keine visuellen Änderungen, kein Framework, keine neue Abhängigkeit.**

## Capabilities

### New Capabilities

- `screen-routing`: URL-Schema je Screen, History-Modell (Push/Replace/Back/Forward), Deep-Link-/Reload-Wiederherstellung inklusive Session-Resume, Integration der bestehenden In-App-Zurück-Buttons und Entwurfssicherheit.
- `e2e-tests`: Browser-Regression für Zurück/Vorwärts, Einstellungs-Unterseiten im Verlauf, Deep-Link-Reload (auch offline), In-App-Zurück und unveränderte Bestandsflüsse (`app/e2e/navigation.spec.js`).

### Modified Capabilities

Keine. Die bestehenden Capability-Specs (`settings-screen`, `practice-session`, `session-history`, `session-stats`, `pwa-home-screen-branding`) beschreiben Aussehen und Semantik der Screens; sie bleiben unverändert, weil nur die Adressierbarkeit und der Verlauf hinzukommen.

## Impact

- **App:** neues `app/src/ui/router.js` (Parsen/Formatieren der Routen, History-Adapter); `app/src/ui/app.js` navigiert nur noch über den Router, wendet Routen an (Daten laden, Session/Statistik aus IndexedDB wiederherstellen) und leitet ungültige bzw. beendete Ziele um. Keine Änderung an Views, Styles, Repositories, Service Worker oder Manifest.
- **Tests:** neue Vitest-Suite `app/src/ui/router.test.js`; `app/src/ui/app.test.js` bekommt eine Fake-History und Fälle für Deep-Link, Push/Replace und Entwurfsverwerfen beim Verlassen; neue Playwright-Spec `app/e2e/navigation.spec.js`, bestehende Specs und Helfer bleiben unverändert.
- **Offline:** Hash-Routen erzeugen keine zusätzlichen Netzwerk-Requests; der precache von `/` und die NavigationRoute des Service Workers bleiben unverändert.
- **Out of scope:** server- oder config-seitige Routen, echte Pfad-Routen ohne Hash (bräuchten SPA-Fallback im Caddy/Server), UI-Redesign, Änderungen an Session-, Sync- oder Export-Semantik.
