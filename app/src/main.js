/**
 * Browser entry point: loads the styles, boots the app shell and, when that
 * fails, renders the classified start error surface instead of a raw error.
 */
import './style.css'
import { initApp } from './ui/app.js'
import { getBuildStamp } from './buildInfo.js'

// One line on init so a remote/tethered console immediately shows which build
// is running (see src/buildInfo.js and the stamp in the settings footer).
console.log(`[wedge] build ${getBuildStamp()}`)

// The service worker is registered by ui/appStatusBar.js: the status line owns
// the "Offline-Modus konnte nicht eingerichtet werden." state and its retry, so
// the registration and its error path live in one place.

/**
 * The three start failures the app can actually meet on an iPhone: a blocked
 * or missing IndexedDB (private mode, storage pressure), a full device storage
 * and everything else. Each class has its own cause and next step; the heading
 * and the action stay the same.
 *
 * Pure and heuristic by design: an unknown IndexedDB error is reported as
 * "unexpected", which is honest – the raw engine text stays behind the details
 * disclosure and never becomes the primary line.
 */
const START_ERROR_COPY = {
  storage: {
    message: 'Der Speicher der App ist nicht verfügbar.',
    hint: 'Schließe den Privatmodus oder gib Speicher frei und lade die App neu.',
  },
  quota: {
    message: 'Der Gerätespeicher ist voll.',
    hint: 'Gib Speicher frei und lade die App neu.',
  },
  unknown: {
    message: 'Ein unerwarteter Fehler ist aufgetreten.',
    hint: 'Lade die App neu. Bleibt der Fehler, öffne Wedge Game außerhalb des Privatmodus.',
  },
}

// Names the browser/IndexedDB layer uses when the database is blocked.
const STORAGE_ERROR_NAMES = new Set(['InvalidStateError', 'UnknownError', 'NotAllowedError'])

function errorText(error) {
  if (error === undefined || error === null) return ''
  if (typeof error === 'string') return error
  if (typeof error.message === 'string') return error.message
  return String(error)
}

export function classifyStartError(error) {
  const name = typeof error?.name === 'string' ? error.name : ''
  const message = errorText(error)

  // Quota first: it is the one exact name and can also be raised while the
  // database structure mentions IndexedDB in its message.
  if (name === 'QuotaExceededError' || /quotaexceeded/i.test(message)) {
    return { kind: 'quota', ...START_ERROR_COPY.quota }
  }

  const idbUnavailable = typeof indexedDB === 'undefined' || indexedDB === null
  const mentionsIdb = /indexeddb|\bidb\b/i.test(message)
  if (idbUnavailable || STORAGE_ERROR_NAMES.has(name) || mentionsIdb) {
    return { kind: 'storage', ...START_ERROR_COPY.storage }
  }

  return { kind: 'unknown', ...START_ERROR_COPY.unknown }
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
 * The raw engine message behind "Technische Details". Always a text node,
 * never markup (see escape-untrusted-strings).
 */
function createDetails(raw) {
  const details = document.createElement('details')
  details.className = 'boot-error-details'
  const summary = document.createElement('summary')
  summary.textContent = 'Technische Details'
  const rawText = document.createElement('p')
  rawText.className = 'boot-error-details-text'
  rawText.textContent = raw
  details.appendChild(summary)
  details.appendChild(rawText)
  return details
}

/** The same retry action the boot watchdog offers. */
function createRetryButton() {
  const retry = document.createElement('button')
  retry.type = 'button'
  retry.className = 'btn btn-primary boot-error-retry'
  retry.textContent = 'Erneut laden'
  retry.addEventListener('click', () => {
    window.location.reload()
  })
  return retry
}

/**
 * Start error surface instead of a raw paragraph: heading, the classified
 * German cause and next step, the raw error message behind "Technische
 * Details" and the retry action.
 */
function renderStartError(container, error) {
  const { message: cause, hint } = classifyStartError(error)
  const raw = errorText(error)

  const section = document.createElement('section')
  section.className = 'boot-error'

  const heading = document.createElement('h1')
  heading.className = 'boot-error-title'
  heading.textContent = 'Die App konnte nicht gestartet werden.'

  const message = document.createElement('p')
  message.className = 'boot-error-message'
  message.textContent = cause

  const hintLine = document.createElement('p')
  hintLine.className = 'boot-error-hint'
  hintLine.textContent = hint

  section.replaceChildren(heading, message, hintLine, createDetails(raw), createRetryButton())
  container.replaceChildren(section)
}

const app = document.querySelector('#app')
if (app) {
  initApp(app).then(markBooted, (err) => {
    // err.message may contain markup (e.g. from a failed load): keep it a text
    // node behind the details disclosure (see escape-untrusted-strings).
    renderStartError(app, err)
  })
}
