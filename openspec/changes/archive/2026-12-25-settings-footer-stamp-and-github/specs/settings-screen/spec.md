# Delta: settings-screen

## MODIFIED Requirements

### Requirement: Settings index with group rows

The app SHALL open the settings as an index of group rows (clubs, unit and threshold, voice input, data, sync) with value summary, chevron and no save button; each leads to its subpage. A footer (`#settings-footer`) SHALL contain the build stamp, a localized privacy link (`#open-privacy`, opens `#/datenschutz`) and a localized GitHub link (`#open-github`) to `https://github.com/tincher/wedge-game` opening in a new tab with `rel="noopener noreferrer"`. Summaries SHALL show the stored state, never the draft; a deviating sync draft adds „Ungespeicherte Änderung“.

#### Scenario: Index shows groups with summary

- **WHEN** the user opens the settings
- **THEN** he sees a list of group rows with value summary and chevron, without a save button

#### Scenario: Clubs summary updates

- **WHEN** the user creates or deletes a club and returns to the index
- **THEN** the clubs row shows the new count and range

#### Scenario: Sync row shows the stored state plus draft hint

- **WHEN** the user toggles the sync switch without saving and returns to the index
- **THEN** the sync summary still names the stored state („Aus“) and the row additionally shows „Ungespeicherte Änderung“

#### Scenario: The hint disappears after saving

- **WHEN** the user successfully saves the sync draft and returns to the index
- **THEN** the sync summary names „An“ and „Ungespeicherte Änderung“ is no longer visible

#### Scenario: Footer links the privacy notice

- **WHEN** the user opens the settings
- **THEN** the footer shows the build stamp and a „Datenschutz“ link (`#open-privacy`) that opens the privacy notice at `#/datenschutz`

#### Scenario: Footer links the GitHub source in a new tab

- **WHEN** the user opens the settings in German or English
- **THEN** the footer shows the localized GitHub link (`#open-github`) next to `#open-privacy` with href `https://github.com/tincher/wedge-game`, `target="_blank"`, `rel="noopener noreferrer"` and a localized aria-label announcing that it opens in a new tab

#### Scenario: Footer wraps without horizontal overflow

- **WHEN** the settings index is shown at 320×568 or at 390×844 with root font size 32 px
- **THEN** `#open-privacy` and `#open-github` remain visible, at least 44 px high, inside the viewport, and the document has no horizontal overflow

### Requirement: Visible build stamp

In the settings index footer (`#settings-footer`), `#build-stamp` SHALL show the running shell's build stamp as a quiet line: „Build: <short Git HEAD> <UTC build time to the minute, YYYY-MM-DDTHH:MMZ>“, at least 12 px and muted. The stamp SHALL be baked in at build time (`__WEDGE_BUILD__`), shows `dev` without the define, and is logged once at startup in the console.

#### Scenario: Footer shows the running build

- **WHEN** the user opens the settings
- **THEN** a visible build line with short Git HEAD and UTC build time to the minute (`YYYY-MM-DDTHH:MMZ`, no seconds or milliseconds) is present in the footer of the index

#### Scenario: Stamp follows the delivered build

- **WHEN** a new build is delivered and the app is reloaded
- **THEN** the footer names the HEAD of the new build instead of the old one

#### Scenario: Console line uses the same minute stamp

- **WHEN** the app starts up
- **THEN** exactly one `[wedge] build <short HEAD> <YYYY-MM-DDTHH:MMZ>` line appears in the console

### Requirement: Build stamp follows the built commit even without Git metadata

The build stamp (`__WEDGE_BUILD__`, shown as `#build-stamp`) SHALL follow this precedence: (1) `WEDGE_BUILD_STAMP` from the build environment, trimmed and taken over verbatim; (2) otherwise `<short Git HEAD> <UTC build time to the minute, YYYY-MM-DDTHH:MMZ>`; (3) otherwise `unknown`. Empty/whitespace `WEDGE_BUILD_STAMP` counts as not set; the Docker guard and wrapper rules stay unchanged.

#### Scenario: Build env wins against the Git fallback

- **WHEN** the build is executed with `WEDGE_BUILD_STAMP="deadbeef 2026-11-28T00:00Z"`
- **THEN** the built bundle contains exactly this stamp, and the footer shows „Build: deadbeef 2026-11-28T00:00Z“ – even if a different HEAD or no `.git` at all is present in the build context

#### Scenario: Without an env value the local Git fallback remains

- **WHEN** `npm run build` is executed without `WEDGE_BUILD_STAMP`
- **THEN** the stamp consists of the short HEAD of the checkout and the UTC build time to the minute (`YYYY-MM-DDTHH:MMZ`)

#### Scenario: Docker wrapper stamps with minute precision

- **WHEN** `sh scripts/docker-build.sh` runs in a Git checkout
- **THEN** it passes `WEDGE_BUILD_STAMP="<short HEAD> <YYYY-MM-DDTHH:MMZ>"` (UTC, minute precision) to `docker compose build`

#### Scenario: Container build without a stamp is rejected

- **WHEN** a Docker build runs without `WEDGE_BUILD_STAMP` and without `WEDGE_ALLOW_UNSTAMPED=1` (context without `.git`)
- **THEN** the build aborts with exit 1 before `npm run build` produces the bundle, and the message names `sh scripts/docker-build.sh`, `WEDGE_ALLOW_UNSTAMPED=1` as well as „Build: unknown“ and the no longer distinguishable outdated precaches

#### Scenario: Container without stamp and without git stays „unknown“

- **WHEN** a Docker build runs without `WEDGE_BUILD_STAMP`, but with `WEDGE_ALLOW_UNSTAMPED=1` (context without `.git`)
- **THEN** the build does not abort, warns about the deliberately unstamped image, and the footer shows „Build: unknown <UTC-Build-Zeit>“

#### Scenario: Wrapper without git aborts without opt-in

- **WHEN** `sh scripts/docker-build.sh` runs in a checkout without git metadata and `WEDGE_ALLOW_UNSTAMPED` is not 1
- **THEN** the script warns that no stamp can be made and aborts, without calling `docker compose build`
