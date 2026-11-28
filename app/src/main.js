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

const app = document.querySelector('#app')
if (app) {
  initApp(app).catch((err) => {
    // err.message may contain markup (e.g. from a failed load): build the
    // paragraph per DOM so it stays plain text (see escape-untrusted-strings).
    const paragraph = document.createElement('p')
    paragraph.className = 'error'
    paragraph.textContent = `Fehler beim Starten der App: ${err.message}`
    app.replaceChildren(paragraph)
  })
}
