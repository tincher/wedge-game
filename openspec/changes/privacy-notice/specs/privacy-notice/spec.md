## ADDED Requirements

### Requirement: In-app privacy notice available offline

The app SHALL provide a privacy notice screen (`app/src/ui/privacyView.js`) at the route `#/datenschutz` (view `privacy`) with the shared subpage header (back chevron `#privacy-back`, single-line title „Datenschutzerklärung“ / “Privacy Notice”). The notice SHALL be part of the bundled app shell, rendered from the localized catalogs without any network request, and stay readable at iPhone width. Back SHALL return to the previous screen via the router stack (the settings index when opened from there, the setup on a direct deep link).

#### Scenario: Notice opens offline from the settings

- **WHEN** the app is loaded from cache without network and the user opens the notice from the settings index footer
- **THEN** the privacy notice screen renders with its heading and complete content, without any network request

#### Scenario: Deep link and back

- **WHEN** the app is opened directly at `#/datenschutz`
- **THEN** the privacy notice is shown and back (`#privacy-back`) replaces the route with the setup screen

### Requirement: Notice reaches the settings index footer

The settings index footer (`#settings-footer`) SHALL contain a localized privacy link (`#open-privacy`: „Datenschutz“ / “Privacy”) next to the build stamp. Activating it SHALL navigate to `#/datenschutz`. The five settings group rows SHALL remain unchanged.

#### Scenario: Footer link opens the notice

- **WHEN** the user opens the settings index and activates `#open-privacy`
- **THEN** the fragment reads `#/datenschutz` and the privacy notice is visible

### Requirement: Notice content covers the processing truthfully

The notice SHALL be available in German and English from the catalogs (`privacy` tree in `de.json`/`en.json`) with identical structure and key set, and SHALL disclose, in language appropriate for users:

- the controller with clearly marked placeholders for name, postal address and contact email (`[PLATZHALTER: …]` in German, `[PLACEHOLDER: …]` in English) because the operator is a private person and must fill them in before publication, and that no data protection officer is appointed;
- that the app works locally and offline without sync, and that sync is off by default;
- local storage on the device (IndexedDB, sessionStorage draft, localStorage hint, Cache Storage for app shell and voice models), its purpose, the § 25(2) TDDDG / Art. 6(1)(b) basis and local deletion paths (sign-out removes local training data, clearing site data/uninstall, OS storage eviction);
- that no cookies, analytics, tracking or advertising are used and no third-party content origins are contacted;
- that microphone audio is processed on-device (Vosk WASM), not stored persistently and not transmitted, and that voice output uses device speech synthesis;
- optional sync and accounts: synced data categories (clubs, sessions, shots, transmitted language), email address for magic-link sign-in, hashed magic-link codes and session tokens (30-day TTL), passkey public keys and counters (biometrics stay on the device), legal bases (Art. 6(1)(b) and (f));
- recipients/processors: operator's own server in Germany, Cloudflare (tunnel/TLS/edge), Google (Gmail SMTP for magic-link emails), and the third-country transfer basis (EU-US Data Privacy Framework and/or standard contractual clauses);
- retention: server account and sync data until erasure requested by email to the contact address; session token validity/revocation; server logs (uvicorn access log on the operator's server, Docker json-file rotation 10 MB × 3 files) and purpose/legitimate-interest basis;
- data-subject rights (Art. 15–21, 77 GDPR) including the right to lodge a complaint with a supervisory authority, that local data can be erased by the user, that server-side erasure is requested by email, and that the CSV export supports data portability;
- that no automated decision-making or profiling takes place, that participation is voluntary, and that the notice may be updated (with a date).

#### Scenario: German and English content with placeholders

- **WHEN** the notice is rendered in German and in English
- **THEN** both render the same sections; the German text contains `[PLATZHALTER:` markers for controller name, address and contact email, and the English text contains the corresponding `[PLACEHOLDER:` markers

#### Scenario: Key statements are present

- **WHEN** the notice is rendered
- **THEN** it contains statements on local storage, no cookies/tracking, on-device audio, optional sync with Cloudflare and Gmail as recipients, erasure by email request, and the right to complain to a supervisory authority
