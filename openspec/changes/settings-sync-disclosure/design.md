# Design

## Context

See `proposal.md` for motivation. Current implementation (`app/src/ui/configSyncView.js`, `configSyncAccountView.js`) always renders the complete form: toggle, URL, storage mode/retention, credential block, two action buttons, status lines, iOS warning, and a sticky save bar that is always visible and always has a primary „Speichern“. The credential block is updated in place by `refreshCredentialSection` (mode discovery, sign-in state); full renders are avoided because they would rebuild the form from stored settings and drop a typed URL/focus/draft.

Prerequisite: change 2 (`settings-system-controls`) supplies the shared control styling (`btn*`, inputs/selects, accessible switch row, `color-scheme: dark`, 44 px hit areas) and changes 1 (`settings-responsive-reflow`) supplies narrow-width/200 % reflow. This change must not redefine global button/input tokens. Its CSS additions are sync-specific only (`.sync-disclosure`, `.sync-steps`, `.sync-save-bar` dirty state, `.sync-mode-status`, `.sync-signout-warning` layout).

No sync/auth/export semantics, data model, IndexedDB schema, server endpoints, or draft persistence change. `configSyncDraft.js` and `settingsDraftStorage.js` stay untouched; all field IDs remain present in the DOM so dirty detection and draft restore keep working, and the secret never enters the `sessionStorage` mirror.

## Goals / Non-Goals

**Goals:**
- Calm default state and a guided, one-primary-at-a-time sync flow with progressive disclosure.
- Dirty-only sticky save bar with the existing explicit-save semantics and in-place „Gespeichert“ confirmation/focus.
- Predictable focus after code request, sign-out, and failed manual sync; failure banner visible in the viewport.
- Keep existing IDs/selectors where possible; migrate existing unit/E2E assertions without weakening.

**Non-Goals:**
- No new server calls, endpoint changes, auth-mode logic, sync triggers, retention rules, or export behavior.
- No secret handling or draft-storage redesign; no new global design tokens.
- No copy/jargon rewrite (change 4); only the minimal new labels needed for the disclosure/steps go into both `de.json` and `en.json`.

## Decisions

### 1. Default off: compact card + Erweitert disclosure

Markup in `configSyncView.js`:

- Toggle row (`#settings-sync-enabled`, existing label `config.sync.enable`) and one short hint (`config.sync.hint`) plus `#sync-status` (the permanently visible pending/last-sync line required by `shot-sync`).
- Server URL field (`#settings-server`) remains visible in the off state: it is the target the toggle's discovery probes and lets a user preconfigure without enabling. It is not policy clutter.
- One full-width 44 px disclosure button `#sync-advanced-toggle` (`.setup-disclosure` pattern: 1 px `Rope Line`, 10 px radius, no green, `aria-expanded`, `aria-controls="sync-advanced"`) with localized label „Erweitert“ (new key `config.sync.advanced`, both catalogs). Panel `#sync-advanced` (`hidden` by default) contains storage mode (`#settings-storage-mode`) and retention period (`#settings-retention-days`, `#settings-retention-error`). Opening sets `aria-expanded="true"`, unhides the panel and focuses `#settings-storage-mode`; closing reverses it without touching values. The panel stays available when sync is on.
- Hidden in the off state (using the `hidden` attribute, not opacity): `#sync-credentials`, `#sync-actions`, iOS warning (`.ios-warning`), and the dirty save bar. Hidden form fields stay in the DOM so `readSyncFormValues` / draft capture still see them (e.g. a preserved draft), and the hidden credential container is still updated in place by the existing mode probe/credential refresh so it has the right flow ready when revealed.
- **Discovery while sync is off stays active, visibility does not:** typing in `#settings-server` while sync is off still runs the existing debounced `onDiscoverAuthMode` probe (no secret, no save before probe, no connection test), and its answer remains the live override as before. Because `#sync-credentials` is hidden in the compact off state, no sign-in/secret/neutral flow is visible while sync is off; switching sync on reveals the already-discovered answer immediately without another probe or save (saving the URL while sync stays off keeps the compact state and the stored mode, and a later enablement shows the flow). A fresh screen with sync off makes no request until the user types, toggles or saves.
- On submit with invalid retention inside a closed panel, validation opens the disclosure first, then shows the error, sets `aria-invalid="true"` and focuses the retention input; nothing is persisted (reuse `readValidRetention`).

Alternative considered: native `<details>`/`<summary>` — rejected because the app already uses a button + `aria-expanded`/`aria-controls` disclosure pattern with predictable focus, and `<details>` styling differs from the system. Alternative: hide server URL too — rejected because enabling needs the URL and toggle-time discovery uses the typed/prefilled URL; it also avoids an extra reveal before the first step.

### 2. Enabled flow: ordered steps, later steps hidden until usable

Use a derived step model (pure helper in `configSyncView.js` or small module) from form `syncEnabled`, live `authMode`/`authProbe`, `account`, and `authUi`:

| State | Visible content | Hidden |
| --- | --- | --- |
| off | toggle, hint, `#sync-status`, server URL, Erweitert | credentials, actions/test/sync, iOS warning, save bar |
| on, mode unknown/unavailable/offline | Step 1 „Server“ (URL + mode status block with `#auth-mode-status` and inline `#auth-mode-retry`), Step 2 container neutral status | test/sync actions, secret/account fields, save bar unless dirty |
| on, `single` | Step 1, Step 2 shared-secret field, Step 3 test/sync actions + result/status lines, iOS warning | account flow |
| on, `multi`, signed out | Step 1, Step 2 account flow (passkey primary initially; code entry state verify primary/passkey secondary), iOS warning | test/sync actions, secret field |
| on, `multi`, signed in | Step 1, Step 2 signed-in account + passkey offer/actions, Step 3 test/sync actions, iOS warning | secret field, signed-out form |

Step wrappers: `#sync-step-server`, `#sync-step-credentials`, `#sync-step-actions` with step labels/numbering and `aria-current="step"` on the current step. Visibility changes are applied in place (`hidden` toggles in `refreshSyncDirtyState` and credential refresh) — never a full render on toggle/input, so typed URL/secret, node identity, focus and the draft survive. When sync is off, `#sync-credentials` and `#sync-actions` are hidden/neutral; the existing `onDiscoverAuthMode` callbacks stay wired for both typed URLs and the toggle, but their result is only shown once `syncEnabled` is on. Switching sync on reveals the stored live override immediately (multi sign-in or single shared-secret field) without a second probe; switching off hides the credential block again without probing.

The `#auth-mode-retry` button lives inside the same `.sync-mode-status` block as `#auth-mode-status`, not in a `.sync-actions` row; while mode is unknown there are no `#test-connection` / `#sync-now` controls visible. Existing discovery triggers, debounce, live-override persistence rules, neutral-silent failure rules and the save-probe path remain unchanged. Test connection semantics stay unchanged: in single mode step 3 is visible once mode is known (test failure keeps URL/focus, successful test persists nothing); in multi mode step 3 requires sign-in.

### 3. One primary action at a time

Define visibility/primary assignment centrally so CSS and unit tests agree:

- **Dirty:** `#save-sync` in the sticky bar is the sole `.btn-primary`; all step actions render as `btn-secondary` (including passkey sign-in, verify code, test/sync). On save, dirty becomes false and the current step action may become primary again.
- **Clean, multi signed-out initial:** `#auth-passkey-signin` primary; email send-code secondary (existing behavior/tests preserved).
- **Clean, multi code entry (`status === 'linkSent'`):** `#auth-verify-code` is the sole primary; `#auth-passkey-signin` and `#auth-send-link` are secondary. This resolves the critique's competing green actions while keeping passkey available and preserving the fallback flow.
- **Clean, signed-in with passkey offer:** `#auth-passkey-offer-save` may be the sole primary; add-passkey/sign-out/test/sync remain secondary. Without offer, all are secondary (no mandatory primary in a configuration form).
- **Clean, single:** no green action needed; test/sync are secondary; the dirty save bar appears on first edit.

Implementation: pass `dirty` into `buildAuthViewModel` (`appConfigScreen.js` `buildAuthState`/credential refresh) or set a class on the view/form and let the credential renderer choose button classes from `phase` (`primaryAction: 'passkey' | 'verify' | 'offer' | null`). When dirty toggles, update only the credential block via the existing in-place `updateAuthSection()` (it preserves focus/selection inside credential inputs) and toggle classes of the stored test/sync buttons; do not re-render the form.

Actions layout: `.sync-actions` stacks full-width buttons (`flex-direction: column`, gap 8 px) with `min-height: 44px` and `white-space: nowrap`; no `flex: 1` two-column squeeze. This removes wrapped labels („Verbindung testen“, „Jetzt synchronisieren“, „Neuen Code senden“, „Abmelden und lokal löschen“) without shortening user-facing text.

### 4. Dirty-only sticky save bar

- Keep `#sync-save-bar`, `#sync-saved` (`role="status"`, `aria-live="polite"`, `tabindex="-1"`) and `#save-sync` IDs.
- Clean bar: not sticky, no border/surface/top edge; `#save-sync` hidden (`hidden` attribute + CSS) so it cannot be focused or cover content; `#sync-saved` stays in the DOM for live-region updates and shows empty initially. After a save the line shows „Gespeichert“ (Sight Green text, no green surface) and receives focus; the form stays clean until the next edit.
- Dirty bar (`.sync-save-bar.dirty`): sticky at the bottom viewport edge, opaque `Night Turf` bar with top `Rope Line`, status text „Ungespeicherte Änderungen“ and full-width primary `#save-sync` ≥44 px, visible without scrolling (`boundingBox().bottom <= innerHeight` at 390×844). Clicking an action inside the bar must not require scrolling the form. `refreshSyncDirtyState` toggles `.dirty` and `#save-sync.hidden`; `markSyncSaved` clears `.dirty`, hides the button, updates/focuses `#sync-saved` in place (no re-render).
- Dirty detection (`syncValuesDiffer`) is unchanged and includes hidden advanced fields and the secret; toggling alone still persists nothing.

Trade-off: existing E2E assertions that expect `#save-sync` visible on a clean freshly opened sync screen are migrated to enter a dirty state first (explicitly allowed by scope); the three draft scenarios keep their assertions and titles.

### 5. Account focus and sign-out warning priority

- `refreshCredentialSection` currently restores focus only if the active element was inside the credential block and still exists. Extend it to accept an explicit focus target: after a successful `handleRequestMagicLink` transitions `status` to `linkSent`, request focus on `#settings-auth-code` (and do not restore focus to the removed send button). Keep preservation for email/code typing during background updates.
- Signed-out code-entry block keeps passkey available but secondary (see decision 3).
- Opening sign-out confirmation (`authUi.signOutConfirm`): render only account title/email + `#auth-signout-warning` (`role="alert"`, `tabindex="-1"`, warning text, pending sentence if any, full-width danger `#auth-signout-confirm`, secondary `#auth-signout-cancel`); do not render passkey offer/add-passkey/sign-out row, and hide `#sync-save-bar` while the warning is open. Focus moves to `#auth-signout-warning` after the in-place patch. Cancel restores the signed-in actions and focuses `#auth-sign-out`; confirm keeps existing warn-then-discard/revoke behavior and the existing English error surface.
- The warning's amber border remains; the destructive action is the only danger surface; no green primary is visible during confirmation.

### 6. Manual sync failure banner: in view and focused

- Reuse the existing calm `.error-banner-sync` (`createErrorBanner`): `role="alert"`, neutral `Night Turf` surface with `Marshal Amber` border, English message from `errors.json`, localized actions `#error-banner-retry` („Erneut synchronisieren“) and `#error-banner-dismiss` („Hinweis schließen“). Add `tabindex="-1"` to the sync banner root.
- When the manual sync is triggered from the sync view (`#sync-now`, i.e. `state.view === 'config'` and `configScreen === 'sync'` and force/manual sync), set a one-shot focus request in `app.js`/`appSync.js` before the post-sync render. After the render that mounts the banner, scroll it into view (`scrollIntoView({ block: 'start' })` or nearest) and focus the banner root. `#sync-status` may still contain the diagnostic message, but the banner with actions is the primary feedback.
- Dismiss (`#error-banner-dismiss`) hides the occurrence as today and returns focus to `#sync-now` when it is present and enabled, otherwise the sync view `h1`. Retry (`#error-banner-retry`) triggers the existing forced sync; a repeated failure creates a fresh banner occurrence that gets focused again.
- Automatic/boot/session-end sync failures keep the banner but do not set the focus request, so user focus (e.g. typing URL) is never stolen.

### 7. Sync-specific component styling and DESIGN.md

CSS additions in `app/src/style.css` are scoped: `.sync-disclosure` (reuse `.setup-disclosure` geometry, 44 px), `.sync-steps`/`.sync-step`, `.sync-mode-status` (status + inline retry), `.sync-save-bar.dirty` sticky/opaque, clean `.sync-save-bar` in flow without button, `.sync-signout-warning` full-width action stack, `.sync-actions` stacked full-width single-line buttons, `[hidden]` layout handling. Use change 2 tokens (`--surface`, `--border`, `--text`, `--text-h`, `--warning`, `--accent-text`, etc.); no new global tokens, no shadows/gradients, no new font families. If implementation needs to document the sync-specific disclosure/sticky-bar in root `DESIGN.md`, keep it to a narrow sync note that references the change 2 control tokens and does not redefine global components.

## Risks / Trade-offs

- **Discoverability of explicit save:** hiding „Speichern“ when clean could make users wonder how to save; mitigation: the bar appears immediately on the first change with the standard „Ungespeicherte Änderungen“ text, and `/` + index still show the stored state and unsaved marker. The explicit-save rule is unchanged.
- **In-place visibility complexity:** toggling sync on/off and auth state changes must update `hidden`/classes without a full render or draft/focus loss; mitigation: central `applySyncStepVisibility` + credential refresh, and unit tests for node identity after toggle/refresh.
- **Focus moves on manual sync failure:** could surprise a user mid-typing, but only manual `#sync-now` failures request focus; auto failures do not. Dismiss restores the trigger.
- **Existing tests depend on clean-state save button / visible advanced fields:** migrate with `expandSyncAdvanced` and dirty-first setup; preserve the three verbatim sync draft scenarios and all existing assertions. Keep IDs (`#save-sync`, `#sync-saved`, `#sync-credentials`, `#auth-*`, `#settings-server`) intact. `app/e2e/settings-controls.spec.js` from change 2 asserts `#save-sync` as `.btn-primary` with a sticky bar in the clean sync state; migrate that assertion to the new contract (clean: hidden save button and non-sticky bar; dirty: visible sole primary, ≥44 px, sticky within viewport) without deleting or weakening it. `app/e2e/settings-responsive.spec.js` from change 1 only checks sync header geometry and horizontal overflow; it has no sync-control/sticky-bar assumption and needs no assertion change, but must stay green in the full suite.
- **Discovery while off updates a hidden credential block:** typing a URL while sync is off still probes and updates the hidden `#sync-credentials`; accepted because it preserves existing discovery semantics, never exposes credentials while off, needs no secret/save and raises no banner on failure. Toggling sync on shows the already-discovered answer immediately.
- **Dependency on change 2:** if change 2 has not landed, switch/colour/global button contrast fixes are inconsistent; apply this change only after change 2. CSS additions must not duplicate change 2 tokens.
- **Long existing requirement texts in the delta:** under `MODIFIED`, the original scenarios stay complete but the descriptions were narrowed to the core behavior (≤500 characters for strict validation); the removed detail lives in added requirements (discovery/unknown state, clean save/test status, focus/sign-out priority, single primary action) with their own scenarios.

## Migration Plan

No data or API migration. Deploy with the next app build after changes 1 and 2; rollback is reverting the UI/CSS/test commits (no stored data shape changed). Existing settings drafts in `sessionStorage` remain compatible because field IDs and `configSyncDraft.js` are unchanged; drafts for hidden advanced fields restore and dirty detection still works. Playwright migration includes `app/e2e/settings-controls.spec.js` (clean/dirty save-bar assertion) and the existing sync/settings specs; `app/e2e/settings-responsive.spec.js` remains unchanged and green.

## Open Questions

None blocking. Exact step-label copy (beyond the minimal disclosure/steps labels) remains part of change 4; implementation uses existing keys plus the minimal new bilingual keys (`config.sync.advanced` and step labels).
