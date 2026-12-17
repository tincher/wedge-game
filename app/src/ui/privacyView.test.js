import { describe, it, expect, vi } from 'vitest'
import { renderPrivacyView } from './privacyView.js'
import { changeLanguage, t } from '../i18n/index.js'

describe('privacy view', () => {
  it('renders the German notice with header, date, sections and placeholders', () => {
    const el = renderPrivacyView({ onBack: vi.fn() })

    expect(el.querySelector('h1').textContent).toBe('Datenschutzerklärung')
    expect(el.querySelector('#privacy-back')).not.toBeNull()
    expect(el.querySelector('.privacy-updated').textContent).toContain('Dezember 2026')

    const sections = el.querySelectorAll('.privacy-section')
    expect(sections.length).toBeGreaterThanOrEqual(11)
    expect(el.textContent).toContain('Verantwortlicher')
    expect(el.textContent).toContain('[PLATZHALTER: Vor- und Nachname]')
    expect(el.textContent).toContain('[PLATZHALTER: Kontakt-E-Mail-Adresse]')
    expect(el.textContent).toContain('Keine Cookies')
    expect(el.textContent).toContain('Vosk')
    expect(el.textContent).toContain('Cloudflare')
    expect(el.textContent).toContain('Gmail')
    expect(el.textContent).toContain('Aufsichtsbehörde')
    expect(el.querySelectorAll('.privacy-section ul').length).toBeGreaterThan(0)
  })

  it('renders the English translation with the same structure and placeholders', async () => {
    await changeLanguage('en')
    const el = renderPrivacyView({ onBack: vi.fn() })

    expect(el.querySelector('h1').textContent).toBe('Privacy Notice')
    expect(el.querySelector('.privacy-updated').textContent).toContain('December 2026')
    expect(el.textContent).toContain('[PLACEHOLDER: First and last name]')
    expect(el.textContent).toContain('[PLACEHOLDER: Contact email address]')
    expect(el.textContent).toContain('supervisory authority')
    expect(el.querySelectorAll('.privacy-section').length).toBe(
      (t('privacy.sections', { returnObjects: true }) ?? []).length
    )
  })

  it('wires the back chevron to onBack', () => {
    const onBack = vi.fn()
    const el = renderPrivacyView({ onBack })
    el.querySelector('#privacy-back').click()
    expect(onBack).toHaveBeenCalledTimes(1)
  })

  it('renders the configured runtime identity instead of placeholders', () => {
    const legalConfig = {
      name: 'Erika Mustermann',
      street: 'Musterweg 3',
      postalCode: '12345',
      city: 'Musterstadt',
      country: 'AT',
      email: 'privacy@example.test',
      updated: '2027-01',
    }
    const el = renderPrivacyView({
      onBack: vi.fn(),
      legalConfig,
      origin: 'https://wedge.example.test',
    })

    const text = el.textContent
    expect(text).toContain('Erika Mustermann')
    expect(text).toContain('Musterweg 3')
    expect(text).toContain('12345 Musterstadt')
    expect(text).toContain('Österreich')
    expect(text).toContain('privacy@example.test')
    expect(text).toContain('Januar 2027')
    expect(text).toContain('https://wedge.example.test')
    expect(text).not.toContain('PLATZHALTER')
    expect(text).not.toContain('PLACEHOLDER')
    expect(text).not.toContain('tincher.de')
  })

  it('localizes country and month in English without leaking German', async () => {
    await changeLanguage('en')
    const el = renderPrivacyView({
      onBack: vi.fn(),
      legalConfig: {
        name: 'Erika Mustermann',
        street: 'Musterweg 3',
        postalCode: '12345',
        city: 'Musterstadt',
        country: 'DE',
        email: 'privacy@example.test',
        updated: '2027-01',
      },
      origin: 'https://wedge.example.test',
    })

    const text = el.textContent
    expect(text).toContain('Germany')
    expect(text).toContain('January 2027')
    expect(text).not.toContain('Deutschland')
    expect(text).not.toContain('Januar 2027')
  })

  it('escapes injected legal values at the render boundary', () => {
    const el = renderPrivacyView({
      onBack: vi.fn(),
      legalConfig: {
        name: '<script>alert(1)</script>',
        street: 'A & B',
        postalCode: '1',
        city: 'X',
        country: 'DE',
        email: 'a@b.test',
        updated: '2026-12',
      },
      origin: 'javascript:alert(1)',
    })
    // No raw HTML from the notice or from config values may become markup.
    expect(el.querySelectorAll('.privacy-document script')).toHaveLength(0)
    expect(el.textContent).toContain('<script>alert(1)</script>')
    expect(el.textContent).toContain('A & B')
    // A non-http origin falls back to the localized placeholder.
    expect(el.textContent).toContain('[PLATZHALTER: URL der Instanz]')
  })
})
