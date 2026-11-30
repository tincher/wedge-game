import { describe, it, expect, vi, beforeEach } from 'vitest'
import { changeLanguage } from './i18n/index.js'

// Stable mock reference: `vi.resetModules()` in beforeEach re-imports main.js,
// which must resolve to exactly this function.
const { initApp } = vi.hoisted(() => ({ initApp: vi.fn() }))

vi.mock('./ui/app.js', () => ({
  initApp,
}))

const UNKNOWN_CAUSE = 'Ein unerwarteter Fehler ist aufgetreten.'
const STORAGE_CAUSE = 'Der Speicher der App ist nicht verfügbar.'
const QUOTA_CAUSE = 'Der Gerätespeicher ist voll.'

describe('main startup', () => {
  beforeEach(() => {
    vi.resetModules()
    initApp.mockReset()
    initApp.mockResolvedValue(undefined)
    document.body.innerHTML = '<main id="app" class="app-shell"></main>'
    delete window.__xss
    delete window.__wedgeBooted
  })

  describe('classifyStartError', () => {
    it('names a missing IndexedDB as the storage class', async () => {
      const original = globalThis.indexedDB
      globalThis.indexedDB = undefined
      try {
        const { classifyStartError } = await import('./main.js')
        // The exact engine text the critique measured – no "indexedDB" in it.
        const classified = classifyStartError(
          new TypeError("Cannot read properties of undefined (reading 'open')")
        )
        expect(classified.kind).toBe('storage')
        expect(classified.message).toBe(STORAGE_CAUSE)
        expect(classified.hint).toBe(
          'Schließe den Privatmodus oder gib Speicher frei und lade die App neu.'
        )
      } finally {
        globalThis.indexedDB = original
      }
    })

    it('names a blocked database as the storage class', async () => {
      const { classifyStartError } = await import('./main.js')

      const classified = classifyStartError(
        new DOMException('The operation is not allowed.', 'NotAllowedError')
      )
      expect(classified.kind).toBe('storage')
      expect(classified.message).toBe(STORAGE_CAUSE)
    })

    it('recognises QuotaExceededError as full device storage', async () => {
      const { classifyStartError } = await import('./main.js')

      const classified = classifyStartError(
        new DOMException('Der Speicher ist voll.', 'QuotaExceededError')
      )
      expect(classified.kind).toBe('quota')
      expect(classified.message).toBe(QUOTA_CAUSE)
      expect(classified.hint).toBe('Gib Speicher frei und lade die App neu.')
    })

    it('keeps every other error in the unexpected class', async () => {
      const { classifyStartError } = await import('./main.js')

      const classified = classifyStartError(new Error('module exploded'))
      expect(classified.kind).toBe('unknown')
      expect(classified.message).toBe(UNKNOWN_CAUSE)
      expect(classified.hint).toContain('Lade die App neu.')
    })

    it('renders the start error copy in English after a language switch', async () => {
      const { classifyStartError } = await import('./main.js')
      try {
        await changeLanguage('en')
        const classified = classifyStartError(new DOMException('blocked', 'QuotaExceededError'))
        expect(classified.kind).toBe('quota')
        expect(classified.message).toBe('The device storage is full.')
        expect(classified.hint).toBe('Free up storage and reload the app.')
      } finally {
        await changeLanguage('de')
      }
    })
  })

  it('renders a start error surface with the raw message behind the details', async () => {
    const payload = '<img src=x onerror="window.__xss=3">'
    initApp.mockRejectedValueOnce(new Error(payload))

    await import('./main.js')
    // Let the rejected initApp promise settle into its catch handler.
    await new Promise((resolve) => setTimeout(resolve, 0))

    const app = document.querySelector('#app')
    const section = app.querySelector('section.boot-error')
    expect(section).not.toBeNull()
    expect(section.querySelector('.boot-error-title').textContent).toContain(
      'Die App konnte nicht gestartet werden.'
    )
    // The primary line is German; the raw engine text is never the lead.
    const message = section.querySelector('.boot-error-message')
    expect(message.textContent).toBe(UNKNOWN_CAUSE)
    expect(message.textContent).not.toContain(payload)
    expect(section.querySelector('.boot-error-hint').textContent).toContain(
      'Lade die App neu.'
    )
    expect(section.querySelector('button').textContent).toContain('Erneut laden')

    // The details disclosure carries the message as a text node, never markup.
    const details = section.querySelector('details.boot-error-details')
    expect(details.open).toBe(false)
    expect(details.querySelector('summary').textContent).toBe('Technische Details')
    expect(details.querySelector('.boot-error-details-text').textContent).toBe(payload)
    expect(app.querySelector('img')).toBeNull()
    expect(app.children).toHaveLength(1)
    expect(window.__xss).toBeUndefined()
    // A failed start must not tell the watchdog that the app booted.
    expect(window.__wedgeBooted).toBeUndefined()
  })

  it('renders the storage class for a missing IndexedDB', async () => {
    const original = globalThis.indexedDB
    globalThis.indexedDB = undefined
    try {
      initApp.mockRejectedValueOnce(new TypeError("Cannot read properties of undefined (reading 'open')"))

      await import('./main.js')
      await new Promise((resolve) => setTimeout(resolve, 0))

      const section = document.querySelector('section.boot-error')
      expect(section.querySelector('.boot-error-message').textContent).toBe(STORAGE_CAUSE)
      expect(section.querySelector('.boot-error-hint').textContent).toBe(
        'Schließe den Privatmodus oder gib Speicher frei und lade die App neu.'
      )
    } finally {
      globalThis.indexedDB = original
    }
  })

  it('renders the quota class for a full device storage', async () => {
    initApp.mockRejectedValueOnce(new DOMException('voll', 'QuotaExceededError'))

    await import('./main.js')
    await new Promise((resolve) => setTimeout(resolve, 0))

    const section = document.querySelector('section.boot-error')
    expect(section.querySelector('.boot-error-message').textContent).toBe(QUOTA_CAUSE)
    expect(section.querySelector('.boot-error-hint').textContent).toBe(
      'Gib Speicher frei und lade die App neu.'
    )
    expect(section.querySelector('.boot-error-details-text').textContent).toBe('voll')
  })

  it('marks the boot as done and dispatches wedge:booted after a successful initApp', async () => {
    initApp.mockResolvedValueOnce(undefined)
    const onBooted = vi.fn()
    window.addEventListener('wedge:booted', onBooted)

    await import('./main.js')
    await new Promise((resolve) => setTimeout(resolve, 0))

    expect(window.__wedgeBooted).toBe(true)
    expect(onBooted).toHaveBeenCalledTimes(1)
    window.removeEventListener('wedge:booted', onBooted)
  })
})
