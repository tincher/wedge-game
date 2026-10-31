import { describe, it, expect } from 'vitest'
import { generateUUID } from './uuid.js'

describe('generateUUID', () => {
  it('returns a valid UUID v4 string', () => {
    const uuid = generateUUID()
    expect(typeof uuid).toBe('string')
    expect(uuid).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/)
  })

  it('generates unique values', () => {
    const ids = new Set()
    for (let i = 0; i < 100; i++) {
      ids.add(generateUUID())
    }
    expect(ids.size).toBe(100)
  })
})
