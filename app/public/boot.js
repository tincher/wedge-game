/**
 * Boot watchdog for the static shell in index.html.
 *
 * A classic, dependency-free script (no imports, no inline code – the CSP
 * forbids inline scripts). It is the only thing that can react when the app
 * module itself never loads or never renders: after ~10 s the loading line
 * becomes an explanation plus a retry action instead of an endless spinner.
 *
 * src/main.js sets `window.__wedgeBooted` and dispatches `wedge:booted` after
 * the first successful render; the timer is cleared then. The flag is checked
 * again inside the timeout, so a late timer can never overwrite a rendered
 * screen (the boot shell is gone by then anyway).
 */
;(function bootWatchdog() {
  'use strict'

  var BOOT_TIMEOUT_MS = 10000
  var timer = null

  function isBooted() {
    return window.__wedgeBooted === true
  }

  function clearWatchdog() {
    if (timer !== null) {
      clearTimeout(timer)
      timer = null
    }
  }

  function showFailure() {
    timer = null
    if (isBooted()) return

    var text = document.getElementById('boot-text')
    var retry = document.getElementById('boot-retry')
    if (text) text.textContent = 'Die App konnte nicht geladen werden.'
    if (retry) {
      retry.hidden = false
      retry.addEventListener('click', function () {
        window.location.reload()
      })
    }
  }

  window.addEventListener('wedge:booted', clearWatchdog)

  if (isBooted()) return
  timer = setTimeout(showFailure, BOOT_TIMEOUT_MS)
})()
