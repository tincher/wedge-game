/**
 * Boot watchdog for the static shell in index.html.
 *
 * A classic, dependency-free script (no imports, no inline code – the CSP
 * forbids inline scripts). It is the only thing that can react when the app
 * module itself never loads or never renders: after ~10 s the loading line
 * becomes a full failure surface with a heading, a cause, details and a retry
 * action instead of an endless spinner.
 *
 * The boot copy is bilingual without loading the app catalog: the script
 * carries the same strings as `src/i18n/locales/*.json` under `boot.*`. It is
 * duplicated because a classic script cannot import a module; a unit test
 * guards the duplicate against drift. The browser language decides before the
 * app module runs (`de*` → German, everything else English).
 *
 * Error and diagnostic text is English in both branches (user rule: errors are
 * always English, only the surrounding screen text is localized). It mirrors
 * `errors.boot.*` in `src/i18n/locales/errors.json`; the loading line and the
 * action labels stay localized.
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

  var COPY = {
    de: {
      loading: 'Wird geladen …',
      details: 'Details',
      retry: 'Erneut laden',
      title: 'The app could not be loaded.',
      baseCause: 'The app did not load in time. Check your connection and reload.',
      escalatedCause:
        'The app still did not load after reloading. Open it with an internet connection so it can cache itself, then reload.',
      detailsLine: 'Connection: {state} · attempt: {attempt}',
      online: 'online',
      offline: 'offline',
    },
    en: {
      loading: 'Loading …',
      details: 'Details',
      retry: 'Reload',
      title: 'The app could not be loaded.',
      baseCause: 'The app did not load in time. Check your connection and reload.',
      escalatedCause:
        'The app still did not load after reloading. Open it with an internet connection so it can cache itself, then reload.',
      detailsLine: 'Connection: {state} · attempt: {attempt}',
      online: 'online',
      offline: 'offline',
    },
  }

  var BOOT_TIMEOUT_MS = 10000
  var RELOAD_COUNT_KEY = 'wedge.bootReloads'
  var language =
    String(window.navigator.language || '').toLowerCase().indexOf('de') === 0 ? 'de' : 'en'
  var text = COPY[language]
  var timer = null

  // The served HTML defaults to lang="de"; the watchdog corrects it before the
  // app module renders (spec: app-startup, boot language by browser language).
  document.documentElement.lang = language

  function setText(id, value) {
    var node = document.getElementById(id)
    if (node) node.textContent = value
  }

  /** Replaces the static German shell copy with the browser language's copy. */
  function fillStaticShell() {
    setText('boot-text', text.loading)
    setText('boot-retry', text.retry)
    var summary = document.querySelector('#boot-details summary')
    if (summary) summary.textContent = text.details
  }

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
      title.textContent = text.title
      title.hidden = false
    }

    var body = document.getElementById('boot-text')
    if (body) body.textContent = attempt > 1 ? text.escalatedCause : text.baseCause

    var details = document.getElementById('boot-details')
    if (details) details.hidden = false

    var detailsText = document.getElementById('boot-details-text')
    if (detailsText) {
      detailsText.textContent = text.detailsLine
        .replace('{state}', window.navigator.onLine === false ? text.offline : text.online)
        .replace('{attempt}', String(attempt))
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
  fillStaticShell()
  timer = setTimeout(showFailure, BOOT_TIMEOUT_MS)
})()
