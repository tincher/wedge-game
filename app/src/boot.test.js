import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'

// public/boot.js is a classic script (no imports/exports): importing it
// executes it once, exactly like the deferred <script> in index.html.
const BOOT_PATH = '../public/boot.js'

function renderBootShell() {
  document.body.innerHTML = `
    <main id="app">
      <div id="boot" role="status" aria-live="polite">
        <p id="boot-text">Wird geladen …</p>
        <button id="boot-retry" type="button" hidden>Erneut laden</button>
      </div>
    </main>
  `
}

describe('boot watchdog', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.resetModules()
    renderBootShell()
    delete window.__wedgeBooted
  })

  afterEach(() => {
    vi.useRealTimers()
    delete window.__wedgeBooted
  })

  it('replaces the loading line with an explanation and a retry after ~10 s', async () => {
    await import(BOOT_PATH)

    await vi.advanceTimersByTimeAsync(9999)
    expect(document.getElementById('boot-text').textContent).toBe('Wird geladen …')
    expect(document.getElementById('boot-retry').hidden).toBe(true)

    await vi.advanceTimersByTimeAsync(1)
    expect(document.getElementById('boot-text').textContent).toBe(
      'Die App konnte nicht geladen werden.'
    )
    expect(document.getElementById('boot-retry').hidden).toBe(false)
  })

  it('does nothing when the app was already marked as booted', async () => {
    window.__wedgeBooted = true
    await import(BOOT_PATH)

    await vi.advanceTimersByTimeAsync(10000)

    expect(document.getElementById('boot-text').textContent).toBe('Wird geladen …')
    expect(document.getElementById('boot-retry').hidden).toBe(true)
  })

  it('clears the watchdog on wedge:booted', async () => {
    await import(BOOT_PATH)

    window.__wedgeBooted = true
    window.dispatchEvent(new Event('wedge:booted'))
    await vi.advanceTimersByTimeAsync(10000)

    expect(document.getElementById('boot-text').textContent).toBe('Wird geladen …')
    expect(document.getElementById('boot-retry').hidden).toBe(true)
  })

  it('never overwrites a rendered screen when the flag is set late', async () => {
    await import(BOOT_PATH)

    // A successful render removed the shell; the flag is the second guard.
    document.getElementById('boot').remove()
    window.__wedgeBooted = true
    await vi.advanceTimersByTimeAsync(10000)

    expect(document.getElementById('boot')).toBeNull()
  })
})
