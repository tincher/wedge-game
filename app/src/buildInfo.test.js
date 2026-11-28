import { describe, it, expect } from 'vitest'
import { getBuildStamp } from './buildInfo.js'

describe('getBuildStamp', () => {
  it('falls back to dev when no build define is present (vitest, plain import)', () => {
    // The real stamp comes from `define: { __WEDGE_BUILD__ }` in vite.config.js;
    // vitest has no define, so the UI shows "dev" instead of crashing.
    expect(getBuildStamp()).toBe('dev')
  })
})
