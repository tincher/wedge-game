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

### Requirement: Controller identity is build-time configuration, never committed

Because the repository is public and self-hosters operate their own instances, the notice SHALL NOT contain committed controller identity. Controller name, street, postal code, city, country (ISO 3166-1 alpha-2, localized in the notice’s language), contact email and notice month (`YYYY-MM`, localized) SHALL be resolved at runtime from build-time `WEDGE_LEGAL_*` values injected by `vite.config.js` via `__WEDGE_LEGAL__` (`app/src/legalConfig.js`). The instance URL in the notice text SHALL come from `location.origin` rather than a committed domain.

Development/test builds without values SHALL render localized placeholders from `privacy.placeholders` (`[PLATZHALTER: …]` / `[PLACEHOLDER: …]`). A container web build (`app/Dockerfile`) SHALL run `scripts/check-legal-config.sh` before `npm run build` and abort when values are missing or malformed, naming the missing/invalid variables and the opt-in; only `WEDGE_ALLOW_LEGAL_PLACEHOLDERS=1` SHALL allow a deliberate placeholder build with a warning. `docker-compose.yml` SHALL pass the values as web build args. `.github/workflows/docker-publish.yml` SHALL forward the same `WEDGE_LEGAL_*` names from repository Actions variables into the stamped build so published images carry the configured identity without committing it. `.env.schema` SHALL declare all `WEDGE_LEGAL_*` names without values.

#### Scenario: Local build shows localized placeholders

- **WHEN** the app is built without `WEDGE_LEGAL_*` values
- **THEN** the notice shows the German placeholders in the German UI and the English placeholders in the English UI, and no personal data is baked into the bundle

#### Scenario: Configured build renders the operator identity

- **WHEN** the app is built with complete `WEDGE_LEGAL_*` values
- **THEN** the notice shows name, street, postal code and city, the localized country name, the contact email in all three places, the localized notice month, and the running origin instead of `tincher.de`

#### Scenario: Container build without identity aborts

- **WHEN** `scripts/check-legal-config.sh` runs with a missing or invalid variable and without `WEDGE_ALLOW_LEGAL_PLACEHOLDERS=1`
- **THEN** it exits non-zero and names the missing/invalid variables

#### Scenario: Deliberate placeholder build warns

- **WHEN** `scripts/check-legal-config.sh` runs with incomplete values and `WEDGE_ALLOW_LEGAL_PLACEHOLDERS=1`
- **THEN** it exits zero and prints a warning that the published notice will show placeholders

#### Scenario: Config values are escaped

- **WHEN** a configured value or origin contains HTML or a non-http scheme
- **THEN** it is rendered as escaped text, never as markup, and a non-http origin falls back to the localized placeholder

### Requirement: Notice content covers the processing truthfully as a template

The notice SHALL be available in German and English from the catalogs (`privacy` tree in `de.json`/`en.json`) with identical structure and key set, and SHALL disclose, in language appropriate for users:

- the controller slot structure (name, street, postal code/city, country, contact email) filled from build configuration and that no data protection officer is appointed;
- that the app works locally and offline without sync, and that sync is off by default;
- local storage on the device (IndexedDB, sessionStorage draft, localStorage hint, Cache Storage for app shell and voice models), its purpose, the § 25(2) TDDDG / Art. 6(1)(b) basis and local deletion paths (sign-out removes local training data, clearing site data/uninstall, OS storage eviction);
- that no cookies, analytics, tracking or advertising are used and no third-party content origins are contacted;
- that microphone audio is processed on-device (Vosk WASM), not stored persistently and not transmitted, and that voice output uses device speech synthesis;
- optional sync and accounts: synced data categories (clubs, sessions, shots, transmitted language), email address for magic-link sign-in, hashed magic-link codes and session tokens (30-day TTL), passkey public keys and counters (biometrics stay on the device), legal bases (Art. 6(1)(b) and (f));
- recipients/processors as a deployment template: the served text names the example deployment’s own server in Germany, Cloudflare (tunnel/TLS/edge), Google (Gmail SMTP for magic-link emails), and the third-country transfer basis (EU-US Data Privacy Framework and/or standard contractual clauses);
- retention: server account and sync data until erasure requested by email to the contact address; session token validity/revocation; server logs (uvicorn access log on the operator’s server, Docker json-file rotation 10 MB × 3 files) and purpose/legitimate-interest basis;
- data-subject rights (Art. 15–21, 77 GDPR) including the right to lodge a complaint with a supervisory authority, that local data can be erased by the user, that server-side erasure is requested by email, and that the CSV export supports data portability;
- that no automated decision-making or profiling takes place, that participation is voluntary, and that the notice may be updated (with a date).

Because the notice is a template for self-hosters, `README.md` SHALL document that sections 7–8 (processors/hosting/retention specifics) describe the `tincher.de` example and MUST be reviewed and adapted by other operators before publishing, and that the notice is not legal advice.

#### Scenario: German and English template structure stays in parity

- **WHEN** the notice catalogs are validated
- **THEN** both languages have the same key set and structure, with `{{name}}`, `{{street}}`, `{{postalCode}}`, `{{city}}`, `{{country}}`, `{{email}}`, `{{origin}}` and `{{date}}` slots and localized `privacy.placeholders`

#### Scenario: Key statements are present

- **WHEN** the notice is rendered
- **THEN** it contains statements on local storage, no cookies/tracking, on-device audio, optional sync with Cloudflare and Gmail as recipients, erasure by email request, and the right to complain to a supervisory authority

#### Scenario: Self-hoster guidance is documented

- **WHEN** a self-hoster reads the README privacy notice section
- **THEN** it names the `WEDGE_LEGAL_*` build variables, the guard/opt-in and the requirement to adapt sections 7–8 to their own infrastructure
