/**
 * The one decision point for a target distance.
 *
 * If a model was loaded for the active club, the target is drawn according to
 * the model weights; otherwise it is uniformly random from the configured range
 * (`practice-session`). The session flow asks the selector before every
 * announcement, so the strategy switch lives in exactly one place and the
 * state machine stays unchanged.
 *
 * The model delivers metres, the announcement happens in the active display
 * unit: the conversion with whole-number rounding happens here, not in the
 * model (design decision 4). A model whose range deviates from the configured
 * range is still used – its range is the more consistent data basis – and the
 * setup shows a notice instead (design decision 5).
 */

import { randomInteger } from './randomTarget.js'
import { displayValue } from './units.js'
import { buildCdf, cryptoUniform, sampleDistance } from './weightedSampler.js'

/**
 * Creates the selector of one app instance.
 *
 * @param {{
 *   getModel?: (clubId: string) => object|null,
 *   random?: () => number,
 *   drawInteger?: (min: number, max: number) => number,
 * }} [options]
 *   `getModel` returns the cached model payload of a club synchronously (the
 *   app keeps the downloaded payloads in memory); `random`/`drawInteger` are
 *   injectable for deterministic tests, the defaults are the crypto sources.
 */
export function createTargetSelector({
  getModel = () => null,
  random = cryptoUniform,
  drawInteger = randomInteger,
} = {}) {
  // The CDF is built once per payload object (design decision 1); a newly
  // downloaded model is a new object and therefore rebuilt.
  const cdfs = new WeakMap()

  function cdfFor(payload) {
    if (!payload || typeof payload !== 'object') return null
    let cdf = cdfs.get(payload)
    if (cdf === undefined) {
      cdf = buildCdf(payload.weights)
      cdfs.set(payload, cdf)
    }
    return cdf
  }

  /**
   * Draws one target distance for an announcement.
   *
   * @param {string} clubId
   * @param {number} rangeMin - Configured range in `unit` (whole numbers).
   * @param {number} rangeMax
   * @param {'yd'|'m'} unit - Active display unit.
   * @returns {{ distance: number, source: 'model'|'random' }} The distance in
   *   the display unit and which path drew it (the session shows a badge for a
   *   model-guided target).
   */
  function selectTarget(clubId, rangeMin, rangeMax, unit) {
    const payload = typeof clubId === 'string' ? getModel(clubId) : null
    const cdf = cdfFor(payload)

    if (!cdf) {
      return { distance: drawInteger(rangeMin, rangeMax), source: 'random' }
    }

    const metres = sampleDistance(cdf, random)
    return { distance: displayValue(metres, 'm', unit), source: 'model' }
  }

  return { selectTarget }
}
