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

  it('escapes catalog text at the render boundary', () => {
    const el = renderPrivacyView({ onBack: vi.fn() })
    // No raw HTML from the notice may be interpreted as markup.
    expect(el.querySelectorAll('.privacy-document script')).toHaveLength(0)
  })
})
