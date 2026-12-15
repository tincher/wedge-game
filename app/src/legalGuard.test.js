import { describe, it, expect } from 'vitest'
import { spawnSync } from 'node:child_process'
import { resolve } from 'node:path'

const SCRIPT = resolve(process.cwd(), '../scripts/check-legal-config.sh')

const COMPLETE = {
  WEDGE_LEGAL_NAME: 'Erika Mustermann',
  WEDGE_LEGAL_STREET: 'Musterweg 3',
  WEDGE_LEGAL_POSTAL_CODE: '12345',
  WEDGE_LEGAL_CITY: 'Musterstadt',
  WEDGE_LEGAL_COUNTRY: 'DE',
  WEDGE_LEGAL_EMAIL: 'privacy@example.test',
  WEDGE_LEGAL_UPDATED: '2026-12',
}

function run(overrides = {}) {
  const env = { ...process.env }
  for (const key of Object.keys(COMPLETE)) delete env[key]
  delete env.WEDGE_ALLOW_LEGAL_PLACEHOLDERS
  Object.assign(env, overrides)
  return spawnSync('sh', [SCRIPT], { env, encoding: 'utf8' })
}

describe('check-legal-config.sh', () => {
  it('accepts a complete identity', () => {
    const result = run(COMPLETE)
    expect(result.status).toBe(0)
    expect(result.stderr).toBe('')
  })

  it('rejects missing values by default', () => {
    const result = run({ ...COMPLETE, WEDGE_LEGAL_NAME: '  ' })
    expect(result.status).toBe(1)
    expect(result.stderr).toContain('incomplete privacy notice identity')
    expect(result.stderr).toContain('missing: WEDGE_LEGAL_NAME')
  })

  it('rejects invalid country, email and date formats', () => {
    const result = run({
      ...COMPLETE,
      WEDGE_LEGAL_COUNTRY: 'DEU',
      WEDGE_LEGAL_EMAIL: 'not-an-email',
      WEDGE_LEGAL_UPDATED: '2026-13',
    })
    expect(result.status).toBe(1)
    expect(result.stderr).toContain('WEDGE_LEGAL_COUNTRY')
    expect(result.stderr).toContain('WEDGE_LEGAL_EMAIL')
    expect(result.stderr).toContain('WEDGE_LEGAL_UPDATED')
  })

  it('allows placeholders only with the explicit opt-in', () => {
    const result = run({ WEDGE_ALLOW_LEGAL_PLACEHOLDERS: '1' })
    expect(result.status).toBe(0)
    expect(result.stderr).toContain('WARNING')
    expect(result.stderr).toContain('WEDGE_ALLOW_LEGAL_PLACEHOLDERS=1')
  })
})
