# App-Shell & Startup — Design Critique

⚠️ DEGRADED: single-context (no sub-agent tool)

**Target:** Wedge Game app shell and startup surfaces — `app/index.html` (`#boot`), `app/public/boot.js`, `app/src/main.js` (start error), `app/src/ui/app.js` (status bar `getStatusInfo`/`renderStatus`, global error banner), `app/src/style.css` (`.boot*`, `.status-bar`, `.error-banner`).
**Date:** 2026-11-28
**Engine:** Impeccable 4.11.1 (`impeccable context`, `detect`); detector ran against a live Chromium 1248 (Playwright headless shell) via `--cdp`.
**Viewports:** 390×844 (DSF 2, iPhone iOS 17.5 UA, de-DE, dark) primary; 320×568; large text (root font 24 px) at 390 and 320. Desktop 1280 not assessed (mobile-only shell; the 480 px column is the only desktop adaptation).
**States:** boot loading, boot watchdog error, start error, status "Wird vorbereitet …", "Offline-fähig", "Offline – App funktioniert lokal weiter", global sync/DB error banner.

**Evidence**
- Screenshots, 390×844: `…/wedge-sweep/captures/b1/boot-loading.viewport.png`, `boot-watchdog-error.viewport.png`, `start-error.viewport.png`, `status-pending.viewport.png`, `status-ready.viewport.png`, `status-offline.viewport.png`.
- Screenshots, 320×568 and large text: `…/captures/b1b/` — `boot-loading-320`, `boot-loading-large`, `boot-watchdog-320`, `boot-watchdog-large`, `boot-watchdog-320-large`, `start-error-320`, `start-error-large`, `start-error-320-large`, `status-pending-320`, `status-ready-320`, `status-offline-320`, `status-offline-large`, `status-offline-320-large`, `error-banner`, `error-banner-320`, `error-banner-large`, `error-banner-320-large` (all `.viewport.png`; full-page `.png` identical except on 320).
- Metrics: `…/metrics/b1.json`, `…/metrics/b1b-extra.json`.
- Detector: `…/metrics/detect-cdp.json` (live URL, 0 findings), `…/metrics/detect-html.json` (`app/index.html`, 0 findings).
- Focus check: default Chromium `outline: auto 1px` dual-tone ring, visible on both retry buttons; not a finding.

**Method note:** no sub-agent tool was exposed, so Assessments A and B ran as two separated passes in one context. The direct `detect --json http://127.0.0.1:4312/` URL scan failed twice (no installed Chrome; then Chromium's sandbox refused to launch), so the live page was scanned through an externally started headless Chromium with `detect --cdp`.

---

## Design Health Score

| # | Heuristic | Score | Key Issue |
|---|-----------|-------|-----------|
| 1 | Visibility of System Status | 2 | Loading and offline states are named, but the boot line never shows progress and "Wird vorbereitet …" has no terminal failure state. |
| 2 | Match System / Real World | 2 | German shell except the start error prints `Cannot read properties of undefined (reading 'open')`; banner copy leads with HTTP `(401)`. |
| 3 | User Control and Freedom | 2 | Every failure offers only "Erneut laden"; the error banner cannot be dismissed or actioned and persists until another sync runs. |
| 4 | Consistency and Standards | 2 | Two different failure designs for the same event: top strip (12 px, retry at y=28.8) vs. full surface (18 px title, retry at bottom); full-bleed banner vs. 16 px gutter everywhere else. |
| 5 | Error Prevention | 2 | Watchdog prevents an endless wait, but a retry into a missing/stale cached shell simply repeats the failure. |
| 6 | Recognition Rather Than Recall | 3 | Retry is labelled, status is visible, no memory required; the cause of a failure is never recognizable. |
| 7 | Flexibility and Efficiency | 2 | One path only (reload); appropriate for one-action states, but no alternative diagnosis or exit. |
| 8 | Aesthetic and Minimalist Design | 3 | Boot strip is clean and jump-free; the full-bleed red banner is the loudest surface in the system for a non-destructive event. |
| 9 | Error Recovery | 1 | Raw engine text, no cause, no recovery beyond reload; sync failure has no retry/dismiss in place. |
| 10 | Help and Documentation | 1 | No contextual help anywhere in these states, including the two dead-end screens. |
| **Total** | | **20/40** | **Acceptable (low end)** |

The 12 px status copy passes contrast: ready 8.42:1, offline 6.83:1, pending 11.86:1 on `#1f2937`; start-error message 6.41:1 on `#111827`; banner 4.83:1 (white on `#dc2626`). Contrast is not this screen's problem; semantics, recovery and hierarchy are.

---

## Design Specificity Verdict

**LLM assessment:** The status bar is authored for this product: it carries the offline promise in the product's own voice ("Offline-fähig" green, "Offline – App funktioniert lokal weiter" amber, never red) and mirrors the boot strip so nothing jumps. The failure surfaces are category-interchangeable: a thin status strip for the watchdog, a red band for sync, a generic "something went wrong" page for startup. The start error is actively anti-specific — it speaks in the browser's voice, in English, inside a German product.

**Deterministic scan:** 0 findings for the live URL and 0 for `app/index.html`; the detector does not judge layout, copy language, prominence or semantics, so the full-bleed banner, the raw English text and the touch placement come from manual review. No live overlay was injected; no user-visible overlay is claimed.

---

## Overall Impression

The shell is calm where it matters: offline is framed as normal, the boot strip avoids a layout jump, and every retry target is at least 44 px. But the moment something goes wrong, the product stops speaking like itself — an English exception string, a red band that cannot be dismissed, and a "Wird vorbereitet …" that can stay forever without ever admitting failure. The single biggest opportunity: make the three failure states one honest, German, actionable pattern instead of three unrelated reflexes.

**Cognitive load:** low while loading (one signal, no decisions); high at failure (one indeterminate phrase or an engine string, one action, no explanation, no exit).
**Emotional journey:** calm → uncertainty at the empty boot field → alarm/foreignness at the red banner or English error → no closure after tapping "Erneut laden".

---

## What's Working

- **Offline is framed as normal, not broken.** "Offline – App funktioniert lokal weiter" in amber (6.83:1) and "Offline-fähig" in green (8.42:1) tell a golfer the app still works; no red, no error tone, no modal.
- **The boot shell does not jump.** Both `#boot` and `.status-bar` are 25.8 px tall at 390/320 (12 px text, 4 px/16 px padding, same surface and border), so the first render replaces the strip in place; verified in `boot-loading.viewport.png` and `status-ready.viewport.png`.
- **Touch sizes hold up.** Boot retry 288×44 at 320 and 358×54 at large text; start-error retry 288×44 at 320 and 358×52 at 24 px root; no horizontal overflow at 320 or large text (scrollWidth = innerWidth = 320).

---

## Priority Issues

### [P1] Start error prints a raw English exception in a German UI
**What:** `start-error.viewport.png` shows "Die App konnte nicht gestartet werden." followed by `Cannot read properties of undefined (reading 'open')` in 16 px `#f87171` (6.41:1), then "Erneut laden". The string comes from `main.js:46` (`error.message`) and identifies nothing a golfer can act on.
**Why it matters:** This is the screen shown when IndexedDB is unavailable (private mode, storage pressure, corrupted DB) — exactly the case where the user needs a cause and a next step. Instead they get a framework message; trust in "your data stays on the device" collapses at the worst moment, and the only action is a reload that will usually fail the same way.
**Fix:** Map the known failure classes to German explanations and a next step ("Speicher nicht verfügbar — schließe den Privatmodus / gib Speicher frei"), keep the technical text behind a "Details" disclosure, and offer a second, non-reload path where possible. Do not render raw `error.message` as the primary copy.
**Suggested command:** `/impeccable clarify` → `/impeccable harden`

### [P1] Boot watchdog is a dead end with the retry outside the thumb zone
**What:** `boot-watchdog-error.viewport.png` / `boot-watchdog-320` shows one line "Die App konnte nicht geladen werden." at 12 px and a 288×44 retry at y=28.8 on a 568 px screen — the top 13 % — with 495 px of empty field below. It gives no cause and no alternative; if the cached shell is missing or stale, "Erneut laden" repeats the same 10 s wait and the same error (`boot.js:17`).
**Why it matters:** The product's promise is range use after install. A golfer who opens the app at the range and hits this gets a failure that looks like a status message, a reload loop, and no way to tell whether waiting, network or storage is the problem. At 320 the retry is physically out of one-handed reach.
**Fix:** Promote the failure to a real full-surface state (heading, one sentence of cause, one primary action, one way out such as a diagnostic/support hint), move the action into the bottom third, and after a second failure stop offering the same reload unchanged — escalate the explanation.
**Suggested command:** `/impeccable harden` → `/impeccable layout`

### [P1] "Wird vorbereitet …" can never fail
**What:** `status-pending.viewport.png` / `status-pending-320` shows a 12 px, 25.8 px-tall strip reading "Wird vorbereitet …" while the service worker is not active. `getStatusInfo()` (`app.js:554-563`) has only `pending` for "no active worker"; there is no timeout, no failure copy, no retry. If registration fails (insecure origin, storage blocked, SW error), the strip stays "Wird vorbereitet …" for the life of the page.
**Why it matters:** This is the one place the app states whether its core offline promise is actually available. A permanent "being prepared" reads as "almost done", so the golfer trusts offline capability that may not exist — and discovers it only when the app will not open without network at the range.
**Fix:** Time-bound the preparation; after a few seconds switch to an explicit state ("Offline-Modus konnte nicht eingerichtet werden") with a reason and a retry/support action, and keep the ready state distinguishable from "still preparing".
**Suggested command:** `/impeccable harden` → `/impeccable clarify`

### [P2] Global error banner is full-bleed, undismissable, and red for a safe event
**What:** `error-banner.viewport.png` / `-320` / `-large` / `-320-large`: the banner spans x=0 to the full viewport width (390/320 px) with a 10 px radius, while every other surface respects the 16 px gutter. It uses danger red `#dc2626` (white text 4.83:1) for "Sync abgelehnt (401): Server-URL und Secret prüfen. Daten bleiben lokal." — a failure where the app explicitly says data is safe. It has no `role="alert"`/`aria-live`, no action, no dismiss, and persists across screens until another sync runs.
**Why it matters:** It is the loudest surface in the system, permanently occupying 66 px (118.5 px at 390 large text; 150 px at 320 large text) above the session start screen, for an event that does not put the session at risk. A golfer reads "red = something is broken" every launch while the fix lives two screens away in Settings → Sync. Screen-reader users are not told at all.
**Fix:** Inset it to the 16 px gutter; reserve danger red for data-at-risk, and use amber/neutral for sync-only failures; add an in-place "Erneut synchronisieren" and a dismiss; expose it as an alert/live region. Keep the German sentence, drop the raw `(401)` code from the lead.
**Suggested command:** `/impeccable layout` → `/impeccable clarify` → `/impeccable harden`

### [P2] Start-error retry sits in the iOS home-indicator zone
**What:** `.boot-error` uses `padding: 24px 16px` with no `env(safe-area-inset-bottom)` (`style.css:100-126`). Measured at 390×844: retry top y=768, height 52 → bottom edge 820, i.e. 24 px from the physical bottom, inside the 34 px home-indicator area. At 390 default: top y=500, height 44, bottom 544 on a 568 screen (24 px). The setup card already does this correctly with `padding-bottom: calc(16px + env(safe-area-inset-bottom))`.
**Why it matters:** The primary recovery action is the one control a one-handed user reaches for, and on a notched iPhone it collides with the system gesture zone; a mis-swipe dismisses the app instead of retrying.
**Fix:** Add the bottom safe-area inset to `.boot-error`, and keep the action at least 16 px above the indicator.
**Suggested command:** `/impeccable adapt`

---

## Persona Red Flags

**Casey (distracted mobile user, one-handed):** Boot watchdog error puts "Erneut laden" at y=28.8–72.8 on a 568 px screen (top 13 %), with 495 px of dead space below; she must regrip the phone to recover. The global banner at 320 large text takes 150 px and has no dismiss, so it follows her into the session start screen while her thumb is at the bottom.

**Jordan (first-timer):** "Wird vorbereitet …" never says what is being prepared or what happens if it fails; the start error answers "Die App konnte nicht gestartet werden." with English framework text; no help link, no "was kann ich tun". Will abandon at the first failure.

**Sam (screen reader / low vision):** The global banner has no `role="alert"` or live region (measured `role: null`), so an async sync failure is silent. The status bar is re-created inside `aria-live="polite"` on every full render (`app.js:714`), so "Offline-fähig" can be re-announced on each screen change. Boot error lives in `role="status"` without a heading; the start error at least has an `h1`.

**Der Range-Golfer (project persona — builder, glove, Flugmodus):** The two states that decide whether he can trust the app at the range are "Wird vorbereitet …" and the boot failure. One can stay pending forever; the other offers only a top-of-screen reload with no diagnosis. He cannot distinguish "still loading" from "offline caching failed" — the exact distinction the product promises to make irrelevant.

---

## Minor Observations

- Status bar is a 25.8 px strip (3.1 % of 844; 4.5 % of 568). At 320 + 24 px root it grows to 59.4 px (10.5 %) over two lines, still without clipping or horizontal overflow.
- The status copy is 12 px at every phone width; contrast passes, but it is the smallest type in the app carrying the most consequential system state (outdoor legibility is a stated product requirement).
- The two retry buttons share the label "Erneut laden" but different hierarchy: boot uses the secondary style, start error the primary green. Same action, two meanings.
- Boot text is static for the whole 10 s timeout; there is no sign of life or elapsed hint between first paint and the watchdog.
- The boot strip has no wordmark or icon; the first impression of an installed app is an empty field with a status line.
- The start-error title is 18 px/600 while the app's screen title is 20 px/700; the error is quieter than the screen it replaces.
- The banner's 8 px margin below plus the view's 16 px padding produces a 24 px gap above content, breaking the 16 px rhythm.
- The banner copy leads with the HTTP code `(401)` before the human instruction; the code means nothing to the target user.
- "Wird geladen …" and "Wird vorbereitet …" use the same spaced ellipsis; typographic voice is consistent.
- No P0: every state still exposes a working retry path, even where the cause is opaque.

---

Questions skipped: delegated run (sub-agent, read-only critique).
