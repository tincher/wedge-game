/**
 * Weighted sampling of a model distance by the inversion method.
 *
 * A model payload carries `weights: [{ distance, weight }]` (metres, ascending
 * and contiguous, exploration already mixed in by the server). `buildCdf` turns
 * that into the cumulative distribution once per payload; every announcement
 * then needs one uniform value and one binary search – O(log n) and exactly
 * weight-faithful (design decision 1).
 *
 * The random source is injectable so tests can draw deterministically; the
 * default reads the same `crypto.getRandomValues` as the uniform fallback.
 */

/**
 * Uniform value in [0, 1) from `crypto.getRandomValues` (32-bit resolution,
 * enough for the ~100 bins of a model).
 *
 * @returns {number}
 */
export function cryptoUniform() {
  const buffer = new Uint32Array(1)
  crypto.getRandomValues(buffer)
  return buffer[0] / 0x1_0000_0000
}

/**
 * Builds the cumulative distribution of `weights`.
 *
 * @param {{ distance: number, weight: number }[]} weights
 * @returns {{ distances: number[], cumulative: number[] } | null} `null` when
 *   the bins are unusable (empty, negative weight, no positive weight at all) –
 *   the caller then falls back to the uniform draw.
 */
export function buildCdf(weights) {
  if (!Array.isArray(weights) || weights.length === 0) return null

  const distances = []
  const cumulative = []
  let total = 0
  for (const bin of weights) {
    const distance = Number(bin?.distance)
    const weight = Number(bin?.weight)
    if (!Number.isFinite(distance) || !Number.isFinite(weight) || weight < 0) return null
    total += weight
    distances.push(distance)
    cumulative.push(total)
  }
  if (!(total > 0)) return null

  // The server sends weights summing to 1; normalizing keeps the search exact
  // even for a rounded sum that is slightly below 1.
  for (let index = 0; index < cumulative.length; index += 1) {
    cumulative[index] /= total
  }
  cumulative[cumulative.length - 1] = 1

  return { distances, cumulative }
}

/**
 * Draws one distance from a prepared CDF: the first bin whose cumulative
 * weight reaches the uniform value.
 *
 * @param {{ distances: number[], cumulative: number[] }} cdf
 * @param {() => number} [random] - Source of a uniform value in [0, 1).
 * @returns {number} The drawn distance (in the model's unit).
 */
export function sampleDistance(cdf, random = cryptoUniform) {
  const value = random()
  const uniform = Number.isFinite(value) ? Math.min(Math.max(value, 0), 1) : 1

  let low = 0
  let high = cdf.cumulative.length - 1
  while (low < high) {
    const mid = (low + high) >> 1
    if (cdf.cumulative[mid] >= uniform) high = mid
    else low = mid + 1
  }
  return cdf.distances[low]
}

/**
 * Range covered by a model's bins, in the model's unit (metres), or `null` for
 * unusable weights. Used for the setup's range notice.
 *
 * @param {{ distance: number, weight: number }[]} weights
 * @returns {{ min: number, max: number } | null}
 */
export function modelRange(weights) {
  if (!Array.isArray(weights) || weights.length === 0) return null
  let min = Infinity
  let max = -Infinity
  for (const bin of weights) {
    const distance = Number(bin?.distance)
    if (!Number.isFinite(distance)) return null
    min = Math.min(min, distance)
    max = Math.max(max, distance)
  }
  return { min, max }
}
