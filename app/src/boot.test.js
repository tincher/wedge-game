import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'

// public/boot.js is a classic script (no imports/exports): importing it
// executes it once, exactly like the deferred <script> in index.html.
const BOOT_PATH = '../public/boot.js'

const RELOAD_KEY = 'wedge.bootReloads'
const BASE_CAUSE = 'Die App wurde nicht rechtzeitig geladen. Prüfe deine Verbindung und lade neu.'
const ESCALATED_CAUSE =
  'Auch nach dem Neuladen wurde die App nicht geladen. Öffne sie mit Internetverbindung, damit sie sich speichern kann, und lade danach neu.'

function renderBootShell() {
  document.body.innerHTML = `
    <main id="app">
      <div id="boot" class="boot" role="status" aria-live="polite">
        <h1 id="boot-title" class="boot-title" hidden></h1>
        <p id="boot-text" class="boot-text">Wird geladen …</p>
        <details id="boot-details" class="boot-details" hidden>
          <summary>Details</summary>
          <p id="boot-details-text" class="boot-details-text"></p>
        </details>
        <button id="boot-retry" class="btn btn-primary boot-retry" type="button" hidden>
          Erneut laden
        </button>
      </div>
    </main>
  `
}

describe('boot watchdog', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.resetModules()
    renderBootShell()
    window.sessionStorage.clear()
    delete window.__wedgeBooted
  })

  afterEach(() => {
    vi.useRealTimers()
    window.sessionStorage.clear()
    delete window.__wedgeBooted
  })

  it('turns the loading line into a full failure surface after ~10 s', async () => {
    await import(BOOT_PATH)

    await vi.advanceTimersByTimeAsync(9999)
    expect(document.getElementById('boot-text').textContent).toBe('Wird geladen …')
    expect(document.getElementById('boot-retry').hidden).toBe(true)
    expect(document.getElementById('boot-title').hidden).toBe(true)

    await vi.advanceTimersByTimeAsync(1)
    const boot = document.getElementById('boot')
    expect(boot.className).toBe('boot boot-failed')
    expect(boot.getAttribute('role')).toBe('alert')
    expect(boot.getAttribute('aria-live')).toBe('assertive')
    expect(document.getElementById('boot-title').hidden).toBe(false)
    expect(document.getElementById('boot-title').textContent).toBe(
      'Die App konnte nicht geladen werden.'
    )
    expect(document.getElementById('boot-text').textContent).toBe(BASE_CAUSE)
    expect(document.getElementById('boot-details').hidden).toBe(false)
    expect(document.getElementById('boot-details-text').textContent).toBe(
      'Verbindung: online · Versuch: 1'
    )
    expect(document.getElementById('boot-retry').hidden).toBe(false)
  })

  it('reports the connection state in the details', async () => {
    Object.defineProperty(globalThis.navigator, 'onLine', { value: false, configurable: true })
    try {
      await import(BOOT_PATH)
      await vi.advanceTimersByTimeAsync(10000)
      expect(document.getElementById('boot-details-text').textContent).toBe(
        'Verbindung: offline · Versuch: 1'
      )
    } finally {
      Object.defineProperty(globalThis.navigator, 'onLine', { value: true, configurable: true })
    }
  })

  it('counts the reload and escalates after the second failure', async () => {
    await import(BOOT_PATH)
    await vi.advanceTimersByTimeAsync(10000)

    // jsdom cannot navigate; it reports "Not implemented" through the console.
    // The counter is written before the reload call, which is what matters.
    const quiet = vi.spyOn(console, 'error').mockImplementation(() => {})
    try {
      document.getElementById('boot-retry').click()
    } finally {
      quiet.mockRestore()
    }
    expect(window.sessionStorage.getItem(RELOAD_KEY)).toBe('1')

    // A reload starts a fresh document: the same script runs again, the
    // counter survived (sessionStorage is per tab).
    vi.resetModules()
    renderBootShell()
    await import(BOOT_PATH)
    await vi.advanceTimersByTimeAsync(10000)

    expect(document.getElementById('boot-text').textContent).toBe(ESCALATED_CAUSE)
    expect(document.getElementById('boot-details-text').textContent).toBe(
      'Verbindung: online · Versuch: 2'
    )
  })

  it('drops the attempt counter after a successful boot', async () => {
    window.sessionStorage.setItem(RELOAD_KEY, '2')
    await import(BOOT_PATH)

    window.__wedgeBooted = true
    window.dispatchEvent(new Event('wedge:booted'))

    expect(window.sessionStorage.getItem(RELOAD_KEY)).toBeNull()
  })

  it('does nothing when the app was already marked as booted', async () => {
    window.__wedgeBooted = true
    await import(BOOT_PATH)

    await vi.advanceTimersByTimeAsync(10000)

    expect(document.getElementById('boot-text').textContent).toBe('Wird geladen …')
    expect(document.getElementById('boot-retry').hidden).toBe(true)
    expect(document.getElementById('boot-title').hidden).toBe(true)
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
