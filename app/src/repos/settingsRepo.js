import { getDB } from '../db/database.js'

const SETTINGS_ID = 'global'

export function defaultSettings() {
  return {
    id: SETTINGS_ID,
    unit: 'yd',
    // Default failure threshold for new sessions. `thresholdMode` selects how
    // `threshold` is interpreted: 'absolute' = distance in `thresholdUnit`,
    // 'percent' = share of the target distance (decimals allowed).
    thresholdMode: 'absolute',
    threshold: 5,
    thresholdUnit: 'm',
    ttsLang: 'de-DE',
    serverUrl: 'http://wedge.internal',
    syncStatus: 'pending',
    voiceEnabled: false,
    voiceModel: 'vosk',
  }
}

export async function getSettings() {
  const db = await getDB()
  const settings = await db.get('settings', SETTINGS_ID)
  if (settings) {
    return settings
  }
  const created = defaultSettings()
  await db.put('settings', created)
  return created
}

export async function updateSettings(updates) {
  const db = await getDB()
  const existing = await db.get('settings', SETTINGS_ID) ?? defaultSettings()
  const settings = { ...existing, ...updates, id: SETTINGS_ID, syncStatus: 'pending' }
  await db.put('settings', settings)
  return settings
}
