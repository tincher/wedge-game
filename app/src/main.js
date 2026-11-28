import './style.css'
import { initApp } from './ui/app.js'
import { getBuildStamp } from './buildInfo.js'

// One line on init so a remote/tethered console immediately shows which build
// is running (see src/buildInfo.js and the stamp in the settings footer).
console.log(`[wedge] build ${getBuildStamp()}`)

// Register the service worker ourselves instead of relying on the generated
// registerSW.js: updateViaCache: 'none' makes iOS fetch sw.js (and its
// imports) bypassing the HTTP cache on every update check. Without this, a
// stale HTTP-cached sw.js can keep an outdated worker alive across reboots.
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js', { scope: '/', updateViaCache: 'none' }).catch((err) => {
      console.error('[sw] registration failed:', err)
    })
  })
}

/**
 * Tells the boot watchdog (public/boot.js) that the first screen rendered.
 * Only a successful first render counts – a start error keeps the watchdog
 * from declaring success, and its own error surface explains what happened.
 */
function markBooted() {
  window.__wedgeBooted = true
  window.dispatchEvent(new Event('wedge:booted'))
}

/**
 * Start error surface instead of a raw paragraph: heading, the error message
 * as a text node (never markup, see escape-untrusted-strings) and the same
 * retry action the watchdog offers.
 */
function renderStartError(container, error) {
  const section = document.createElement('section')
  section.className = 'boot-error'

  const heading = document.createElement('h1')
  heading.className = 'boot-error-title'
  heading.textContent = 'Die App konnte nicht gestartet werden.'

  const message = document.createElement('p')
  message.className = 'boot-error-message'
  message.textContent = error instanceof Error ? error.message : String(error)

  const retry = document.createElement('button')
  retry.type = 'button'
  retry.className = 'btn btn-primary boot-error-retry'
  retry.textContent = 'Erneut laden'
  retry.addEventListener('click', () => {
    window.location.reload()
  })

  section.replaceChildren(heading, message, retry)
  container.replaceChildren(section)
}

const app = document.querySelector('#app')
if (app) {
  initApp(app).then(markBooted, (err) => {
    // err.message may contain markup (e.g. from a failed load): keep it a text
    // node (see escape-untrusted-strings).
    renderStartError(app, err)
  })
}
