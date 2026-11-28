import { describe, it, expect, vi, beforeEach } from 'vitest'

// Stable mock reference: `vi.resetModules()` in beforeEach re-imports main.js,
// which must resolve to exactly this function.
const { initApp } = vi.hoisted(() => ({ initApp: vi.fn() }))

vi.mock('./ui/app.js', () => ({
  initApp,
}))

describe('main startup', () => {
  beforeEach(() => {
    vi.resetModules()
    initApp.mockReset()
    document.body.innerHTML = '<main id="app" class="app-shell"></main>'
    delete window.__xss
    delete window.__wedgeBooted
  })

  it('renders a start error surface with the message as text and a retry', async () => {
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
    expect(section.querySelector('.boot-error-message').textContent).toBe(payload)
    expect(section.querySelector('button').textContent).toContain('Erneut laden')
    // No raw markup, exactly one rendered element, no executed payload.
    expect(app.querySelector('img')).toBeNull()
    expect(app.children).toHaveLength(1)
    expect(window.__xss).toBeUndefined()
    // A failed start must not tell the watchdog that the app booted.
    expect(window.__wedgeBooted).toBeUndefined()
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
