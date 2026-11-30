# Design

## Context

Builds on `app-core-game` (state machine, target selection hook, unit conversion) and `training-pipeline` (model contract: JSON with `unit: "m"`, `weights: [{distance, weight}]`, exploration already mixed in). The download uses the configured `serverUrl` (home network). See proposal.md – Why.

## Goals / Non-Goals

**Goals:**
- A single, clear intervention point in the target selection: model present → draw weighted, otherwise uniform random
- Local model storage with full transparency (date, data situation) for the user
- Statistically correct, testable sampling

**Non-Goals:**
- Inference of ONNX/tree models (the JSON contract stays; more complex formats would be a later change behind the same load interface)
- Automatic model update in the background (loading deliberately remains manual via button)
- Client-side learning or adapting of the weights

## Decisions

1. **Sampling via the inversion method over the cumulative distribution.** When the model is loaded, the CDF of the weights is prepared; per announcement: `u ~ crypto-uniform [0,1)` → binary search in the CDF → distance. O(log n) per draw, exactly weight-faithful, with `crypto.getRandomValues` consistent with the previous random source. Alternative alias method: rejected (unnecessary optimization at ~100 bins).

2. **New IndexedDB store `models`:** `{ clubId, payload, fetchedAt }` – `payload` is the unchanged server JSON. No client-side validation beyond mandatory fields (`club_id`, `weights` not empty); invalid models are discarded and the old one stays active.

3. **Intervention point target selection:** The state machine queries a `TargetSelector` before every announcement: `selectTarget(clubId, rangeMin, rangeMax, unit)` → number in display unit. Implementation: model-guided (conversion m → display unit, rounding) or random fallback. The separation keeps `practice-session` stable and makes the strategy switch testable in one place.

4. **Unit bridge in the selector, not in the model.** The model stays in meters; the conversion (× 1/0.9144 for yards) with integer rounding happens at the announcement. This keeps the model contract unit-stable, regardless of how the user changes the display.

5. **Range conflict only commented, not blocked.** If the model covers a different range than currently configured (e.g. range changed afterwards), the UI shows a notice but keeps using the model – the model range is the more consistent data basis. The user can resolve it by retraining/loading again.

6. **Error handling download:** Distinction 404 (functional: nothing trained yet → notice) vs. network/server error (technical → error message with URL hint). In both cases the inventory remains unchanged.

## Risks / Trade-offs

- Outdated model stays active for a long time → date and `sample_count` always visible; the user controls the update themselves (button).
- Statistical tests on "significantly more often" are prone to flakiness → tests check exactly with a fixed seed / injected random sequence and additionally with large samples against tolerance bands (χ²-like, rough bounds), not with hard thresholds.
- Rounding in the unit conversion can map neighboring bins to the same displayed number (m→yd) → accepted; the variance of the announcements remains practically preserved.
