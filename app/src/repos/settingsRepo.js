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
    // Sync is always configured with an explicit URL (never empty, no
    // same-origin fallback). The default points at the public deployment;
    // self-hosters replace it with their own URL. An empty URL means "not
    // configured" and disables every network sync.
    serverUrl: 'https://tincher.de',
    // Sync is off by default; the app is fully local until the user enables it.
    syncEnabled: false,
    syncSecret: '',
    // 'local-first' keeps everything on the device forever; 'minimal-local'
    // removes synced sessions older than `retentionDays` after a successful
    // server contact.
    storageMode: 'local-first',
    retentionDays: 30,
    // Last successful sync (persisted so the settings view can show it after a
    // restart).
    lastSyncAt: null,
    lastSyncCount: 0,
    syncStatus: 'pending',
    voiceEnabled: false,
    voiceModel: 'vosk',
  }
}

export async function getSettings() {
  const db = await getDB()
  const settings = await db.get('settings', SETTINGS_ID)
  if (settings) {
    // Settings records written before newer fields existed are completed with
    // the current defaults (e.g. sync fields after the server-sync change).
    return { ...defaultSettings(), ...settings, id: SETTINGS_ID }
  }
  const created = defaultSettings()
  await db.put('settings', created)
  return created
}

export async function updateSettings(updates) {
  const db = await getDB()
  const existing = await db.get('settings', SETTINGS_ID) ?? defaultSettings()
  const settings = { ...defaultSettings(), ...existing, ...updates, id: SETTINGS_ID, syncStatus: 'pending' }
  await db.put('settings', settings)
  return settings
}
