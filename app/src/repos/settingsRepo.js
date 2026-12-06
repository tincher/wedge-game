/**
 * Settings store: the single `global` record. Reads complete older records with
 * the current defaults; every write marks the settings pending for sync.
 */

import { getDB } from '../db/database.js'

const SETTINGS_ID = 'global'

/**
 * An absolute threshold is a setting in the active display unit, not a second
 * unit choice next to it. The number is kept exactly as entered; only the
 * stored unit follows the display unit (a unit switch never converts the
 * value). Percent thresholds are unit-independent.
 */
function alignThresholdUnit(settings) {
  const unit = settings.unit ?? 'yd'
  if (settings.thresholdUnit === unit) return settings
  return { ...settings, thresholdUnit: unit }
}

/** A complete settings record with the app defaults. */
export function defaultSettings() {
  return {
    id: SETTINGS_ID,
    unit: 'yd',
    // Default failure threshold for new sessions. 'absolute' = distance in
    // `thresholdUnit`, 'percent' = share of the target distance (decimals
    // allowed). An absolute threshold is always entered in the active display
    // unit, so `thresholdUnit` follows `unit`.
    thresholdMode: 'absolute',
    threshold: 5,
    thresholdUnit: 'yd',
    // Keys of the downloaded voice models, in download order (the last entry
    // is the most recently downloaded one). Empty means "voice input offline
    // unavailable until the user downloads a model in the settings".
    voiceModels: [],
    // Sync is always configured with an explicit URL (never empty, no
    // same-origin fallback). The default points at the public deployment;
    // self-hosters replace it with their own URL. An empty URL means "not
    // configured" and disables every network sync.
    serverUrl: 'https://tincher.de',
    // Sync is off by default; the app is fully local until the user enables it.
    syncEnabled: false,
    syncSecret: '',
    // The server's auth mode, discovered as soon as a server URL is available
    // (boot with sync enabled, typed URL, toggle and explicit save in the sync
    // screen). `null` is the explicit "not known yet" default: the sync screen
    // then shows neither credential and reveals the correct one once the public
    // probe answered. `single` keeps the shared-secret flow, `multi` the account
    // sign-in. The network path treats "not known" like `single` (see
    // auth/credentials.js), so an old installation keeps syncing as before.
    authMode: null,
    // 'local-first' keeps everything on the device forever; 'minimal-local'
    // removes synced sessions older than `retentionDays` after a successful
    // server contact.
    storageMode: 'local-first',
    retentionDays: 30,
    // Last successful sync, persisted so the settings view can show it after a
    // restart.
    lastSyncAt: null,
    lastSyncCount: 0,
    syncStatus: 'pending',
    voiceEnabled: false,
    // Explicit UI language choice. `undefined` means "never chosen": the app
    // applies browser detection once and then persists the resolved value
    // (see src/i18n/index.js and initApp). Settings sync is push-only, so a
    // server can never overwrite this device choice.
    language: undefined,
    // Email of the account this device last signed in to, kept after sign-out so
    // the sign-in field can prefill it: passkey sign-in narrows the offered
    // credentials to that account, which is the only way to reach a passkey that
    // was registered without discoverability. Device-local, never uploaded.
    lastAccountEmail: '',
  }
}

/** The stored settings, completed with defaults and migrated once if needed. */
export async function getSettings() {
  const db = await getDB()
  const settings = await db.get('settings', SETTINGS_ID)
  if (!settings) {
    const created = defaultSettings()
    await db.put('settings', created)
    return created
  }

  // Records written before newer fields existed are completed with the current
  // defaults (e.g. the sync fields after the server-sync change).
  const merged = alignThresholdUnit({ ...defaultSettings(), ...settings, id: SETTINGS_ID })
  // Older records kept the threshold in a fixed unit (metres) next to the
  // display unit. Persist the one-time alignment, but never convert the number:
  // the user's "5" stays "5" and now means 5 of the displayed unit.
  if (merged.thresholdUnit !== settings.thresholdUnit) {
    await db.put('settings', merged)
  }
  return merged
}

/** Merges `updates` into the stored settings and marks them pending. */
export async function updateSettings(updates) {
  const db = await getDB()
  const existing = (await db.get('settings', SETTINGS_ID)) ?? defaultSettings()
  const settings = alignThresholdUnit({
    ...defaultSettings(),
    ...existing,
    ...updates,
    id: SETTINGS_ID,
    syncStatus: 'pending',
  })
  await db.put('settings', settings)
  return settings
}
