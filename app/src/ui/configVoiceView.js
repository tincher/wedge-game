/**
 * "Spracheingabe" settings screen: the voice switch and the model status line.
 */
import { VOICE_STATES } from '../voice/voiceStates.js'
import { getVoiceStatusText } from './configLabels.js'
import { settingsHeader, wireBack } from './configDomHelpers.js'

function voiceSettingsHtml(settings, voiceStatus) {
  return `
    ${settingsHeader('Spracheingabe')}
    <div class="settings-form" id="voice-form">
      <label class="toggle-row" for="settings-voice-enabled">
        <span>Spracheingabe</span>
        <input id="settings-voice-enabled" type="checkbox" role="switch" aria-checked="${settings?.voiceEnabled ? 'true' : 'false'}" ${settings?.voiceEnabled ? 'checked' : ''}>
      </label>
      <p class="voice-model-label">Modell: <strong>Vosk de (1–250)</strong></p>
      <p class="hint">Das Modell wird einmal heruntergeladen und dann offline genutzt. Audio verlässt das Gerät nicht.</p>
      <p id="voice-status" class="voice-status ${voiceStatus?.state === VOICE_STATES.ERROR ? 'error' : ''}">${getVoiceStatusText(voiceStatus, settings)}</p>
      <p class="saved-feedback" id="voice-saved" role="status" aria-live="polite"></p>
    </div>
  `
}

/** Renders the voice screen and persists the switch on every change. */
export function renderVoiceSettingsView({ settings, voiceStatus, onToggleVoiceEnabled, onBack }) {
  const el = document.createElement('section')
  el.className = 'view config-view voice-view'
  el.innerHTML = voiceSettingsHtml(settings, voiceStatus)

  const toggle = el.querySelector('#settings-voice-enabled')
  const savedEl = el.querySelector('#voice-saved')
  // A toggle is a discrete change: save immediately (no debounce) so a session
  // started right afterwards already sees the new voiceEnabled state.
  toggle.addEventListener('change', () => {
    // Keep the ARIA state in sync with the native checkbox state; the visual
    // switch stays the platform checkbox (role=switch makes the intent clear).
    toggle.setAttribute('aria-checked', String(toggle.checked))
    savedEl.textContent = ''
    Promise.resolve(onToggleVoiceEnabled?.(toggle.checked))
      .then(() => {
        if (el.isConnected) savedEl.textContent = 'Gespeichert'
      })
      .catch(() => {})
  })

  wireBack(el, onBack)
  return el
}
