/**
 * Boot watchdog for the static shell in index.html.
 *
 * A classic, dependency-free script (no imports, no inline code – the CSP
 * forbids inline scripts). It is the only thing that can react when the app
 * module itself never loads or never renders: after ~10 s the loading line
 * becomes a full failure surface with a heading, a cause, details and a retry
 * action instead of an endless spinner.
 *
 * src/main.js sets `window.__wedgeBooted` and dispatches `wedge:booted` after
 * the first successful render; the timer is cleared and the attempt counter
 * dropped then. The flag is checked again inside the timeout, so a late timer
 * can never overwrite a rendered screen (the boot shell is gone by then
 * anyway).
 *
 * A failed reload escalates instead of offering the same attempt again: the
 * counter lives in sessionStorage (per tab, survives exactly one reload, no
 * cleanup logic). When storage is blocked (private mode) the base explanation
 * stays – no error, just no escalation.
 */
;(function bootWatchdog() {
  'use strict'

  var BOOT_TIMEOUT_MS = 10000
  var RELOAD_COUNT_KEY = 'wedge.bootReloads'
  var BASE_CAUSE =
    'Die App wurde nicht rechtzeitig geladen. Prüfe deine Verbindung und lade neu.'
  var ESCALATED_CAUSE =
    'Auch nach dem Neuladen wurde die App nicht geladen. Öffne sie mit Internetverbindung, damit sie sich speichern kann, und lade danach neu.'
  var timer = null

  function isBooted() {
    return window.__wedgeBooted === true
  }

  function readReloads() {
    try {
      var value = parseInt(window.sessionStorage.getItem(RELOAD_COUNT_KEY), 10)
      return isNaN(value) || value < 0 ? 0 : value
    } catch (error) {
      return 0
    }
  }

  function writeReloads(count) {
    try {
      window.sessionStorage.setItem(RELOAD_COUNT_KEY, String(count))
    } catch (error) {
      // No storage (private mode): the base explanation stays, the retry
      // itself still works.
    }
  }

  function clearReloads() {
    try {
      window.sessionStorage.removeItem(RELOAD_COUNT_KEY)
    } catch (error) {
      // Nothing to clear when storage is blocked.
    }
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

    var boot = document.getElementById('boot')
    if (!boot) return

    // 1-based: the first failure is attempt 1, a failure after one reload is 2.
    var attempt = readReloads() + 1

    boot.className = 'boot boot-failed'
    boot.setAttribute('role', 'alert')
    boot.setAttribute('aria-live', 'assertive')

    var title = document.getElementById('boot-title')
    if (title) {
      title.textContent = 'Die App konnte nicht geladen werden.'
      title.hidden = false
    }

    var text = document.getElementById('boot-text')
    if (text) text.textContent = attempt > 1 ? ESCALATED_CAUSE : BASE_CAUSE

    var details = document.getElementById('boot-details')
    if (details) details.hidden = false

    var detailsText = document.getElementById('boot-details-text')
    if (detailsText) {
      detailsText.textContent =
        'Verbindung: ' +
        (navigator.onLine === false ? 'offline' : 'online') +
        ' · Versuch: ' +
        attempt
    }

    var retry = document.getElementById('boot-retry')
    if (retry) {
      retry.hidden = false
      retry.addEventListener('click', function () {
        writeReloads(readReloads() + 1)
        window.location.reload()
      })
    }
  }

  window.addEventListener('wedge:booted', function () {
    clearWatchdog()
    clearReloads()
  })

  if (isBooted()) return
  timer = setTimeout(showFailure, BOOT_TIMEOUT_MS)
})()
