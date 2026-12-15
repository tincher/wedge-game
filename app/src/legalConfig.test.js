import { describe, it, expect } from 'vitest'
import { readBuildLegalConfig, resolvePrivacyValues } from './legalConfig.js'

const placeholders = {
  name: '[PH name]',
  street: '[PH street]',
  postalCode: '[PH postal]',
  city: '[PH city]',
  country: '[PH country]',
  email: '[PH email]',
  origin: '[PH origin]',
}

describe('legalConfig', () => {
  it('returns empty strings when no build values were injected', () => {
    const config = readBuildLegalConfig()
    expect(config).toEqual({
      name: '',
      street: '',
      postalCode: '',
      city: '',
      country: '',
      email: '',
      updated: '',
    })
  })

  it('trims configured values and resolves origin', () => {
    const values = resolvePrivacyValues({
      config: {
        name: '  Erika Mustermann ',
        street: ' Musterweg 3 ',
        postalCode: ' 12345 ',
        city: ' Musterstadt ',
        country: ' de ',
        email: ' privacy@example.test ',
        updated: ' 2027-01 ',
      },
      language: 'de',
      origin: 'https://wedge.example.test',
      placeholders,
    })
    expect(values).toMatchObject({
      name: 'Erika Mustermann',
      street: 'Musterweg 3',
      postalCode: '12345',
      city: 'Musterstadt',
      country: 'Deutschland',
      email: 'privacy@example.test',
      date: 'Januar 2027',
      origin: 'https://wedge.example.test',
    })
  })

  it('falls back to placeholders for missing fields and invalid origin', () => {
    const values = resolvePrivacyValues({
      config: { name: 'Erika Mustermann' },
      language: 'en',
      origin: 'javascript:alert(1)',
      placeholders,
    })
    expect(values.name).toBe('Erika Mustermann')
    expect(values.street).toBe('[PH street]')
    expect(values.postalCode).toBe('[PH postal]')
    expect(values.city).toBe('[PH city]')
    expect(values.country).toBe('[PH country]')
    expect(values.email).toBe('[PH email]')
    expect(values.origin).toBe('[PH origin]')
    expect(values.date).toBe('December 2026')
  })

  it('keeps an unknown country code verbatim and falls back on invalid date', () => {
    const values = resolvePrivacyValues({
      config: { country: 'XX', updated: 'not-a-month' },
      language: 'de',
      origin: '',
      placeholders,
    })
    expect(values.country).toBe('XX')
    expect(values.date).toBe('Dezember 2026')
    expect(values.origin).toBe('[PH origin]')
  })
})
