/**
 * Random target distances for a session: uniformly distributed integers in an
 * inclusive range, without modulo bias.
 */

/**
 * Returns a uniformly distributed integer in the inclusive range [min, max]
 * using crypto.getRandomValues with rejection sampling to avoid modulo bias.
 */
export function randomInteger(min, max) {
  if (!Number.isInteger(min) || !Number.isInteger(max)) {
    throw new Error('min and max must be integers')
  }
  if (min > max) {
    throw new Error('min must not be greater than max')
  }
  if (min === max) {
    return min
  }

  const range = max - min + 1
  const upper = 0x1_0000_0000 // 2^32
  const limit = upper - (upper % range)

  const buffer = new Uint32Array(1)
  // eslint-disable-next-line no-constant-condition
  while (true) {
    crypto.getRandomValues(buffer)
    const value = buffer[0]
    if (value < limit) {
      return min + (value % range)
    }
  }
}
