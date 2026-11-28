import { describe, it, expect, vi, beforeEach } from 'vitest'
import { initApp } from './ui/app.js'

vi.mock('./ui/app.js', () => ({
  initApp: vi.fn(),
}))

describe('main startup error', () => {
  beforeEach(() => {
    vi.resetModules()
    document.body.innerHTML = '<main id="app" class="app-shell"></main>'
    delete window.__xss
  })

  it('renders a markup-bearing error message as plain text in #app', async () => {
    const payload = '<img src=x onerror="window.__xss=3">'
    initApp.mockRejectedValueOnce(new Error(payload))

    await import('./main.js')
    // Let the rejected initApp promise settle into its catch handler.
    await new Promise((resolve) => setTimeout(resolve, 0))

    const app = document.querySelector('#app')
    const paragraph = app.querySelector('p.error')
    expect(paragraph).not.toBeNull()
    expect(paragraph.textContent).toBe(`Fehler beim Starten der App: ${payload}`)
    expect(app.querySelector('img')).toBeNull()
    expect(app.children).toHaveLength(1)
    expect(window.__xss).toBeUndefined()
  })
})