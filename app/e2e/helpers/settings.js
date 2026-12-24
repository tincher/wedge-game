import { expect } from '@playwright/test'

/**
 * Shared navigation helpers for the settings index + sub-screens.
 *
 * The settings are an index (Schläger, Einheit und Schwelle, Spracheingabe,
 * Daten, Sync) with one sub-screen per group. These helpers keep the specs
 * independent of the exact navigation so a UI change only touches this file.
 */

/** Opens the app and navigates to the settings index. */
export async function openSettings(page) {
  await page.goto('/')
  await page.getByRole('button', { name: 'Einstellungen' }).click()
  await expect(page.locator('.settings-index-view')).toBeVisible()
}

/** Returns to the settings index from any sub-screen. */
export async function gotoSettingsIndex(page) {
  // openConfig is async (it counts pending records before rendering), so wait
  // until the settings are actually on screen before navigating.
  await expect(page.locator('.config-view')).toBeVisible({ timeout: 10000 })
  for (let i = 0; i < 5 && !(await page.locator('.settings-index-view').isVisible()); i += 1) {
    await page.click('#config-back')
  }
  await expect(page.locator('.settings-index-view')).toBeVisible()
}

/** Opens the Schläger (bag) sub-screen. */
export async function openBag(page) {
  if (!(await page.locator('.bag-view').isVisible())) {
    await gotoSettingsIndex(page)
    await page.click('#settings-row-clubs')
  }
  await expect(page.locator('.bag-view')).toBeVisible()
}

/** Adds a club from the bag screen and waits until its row shows in the list. */
export async function addClub(page, { name = 'SW', min = '60', max = '110' } = {}) {
  await openBag(page)
  // The empty bag offers exactly one CTA; once clubs exist the header carries
  // the add action instead.
  if (await page.locator('#empty-add-club').isVisible()) {
    await page.click('#empty-add-club')
  } else {
    await page.click('#add-club')
  }
  await expect(page.locator('#club-form')).toBeVisible()
  await page.fill('#club-name', name)
  await page.fill('#club-min', String(min))
  await page.fill('#club-max', String(max))
  await page.click('#save-club')
  await expect(page.locator('.club-list li').filter({ hasText: name }).first()).toBeVisible({
    timeout: 10000,
  })
}

/** Reads the rendered club rows (name + range text) in display order. */
export async function readClubRows(page) {
  return page.locator('.club-list li').evaluateAll((lis) =>
    lis.map((li) => ({
      id: li.dataset.id,
      name: li.querySelector('.club-row-name')?.textContent ?? '',
      range: li.querySelector('.club-row-range')?.textContent ?? '',
    }))
  )
}

/** Opens a specific settings sub-screen from anywhere in the settings. */
async function openScreen(page, rowId, viewClass) {
  if (!(await page.locator(viewClass).isVisible())) {
    await gotoSettingsIndex(page)
    await page.click(rowId)
  }
  await expect(page.locator(viewClass)).toBeVisible()
}

export async function openUnit(page) {
  await openScreen(page, '#settings-row-unit', '.unit-view')
}

export async function openSync(page) {
  await openScreen(page, '#settings-row-sync', '.sync-view')
}

export async function openData(page) {
  await openScreen(page, '#settings-row-data', '.data-view')
}

export async function openVoice(page) {
  await openScreen(page, '#settings-row-voice', '.voice-view')
}

/**
 * Opens the sync "Advanced" disclosure so storage mode and retention period
 * are visible. Idempotent: a panel that is already expanded stays open.
 */
export async function expandSyncAdvanced(page) {
  const toggle = page.locator('#sync-advanced-toggle')
  await expect(toggle).toBeVisible()
  if ((await toggle.getAttribute('aria-expanded')) !== 'true') {
    await toggle.click()
  }
  await expect(toggle).toHaveAttribute('aria-expanded', 'true')
  await expect(page.locator('#sync-advanced')).toBeVisible()
}

/** Reads the persisted settings record from IndexedDB. */
export async function readSettings(page) {
  return page.evaluate(
    () =>
      new Promise((resolve, reject) => {
        const request = indexedDB.open('wedge-game')
        request.onerror = () => reject(request.error)
        request.onsuccess = () => {
          const db = request.result
          const get = db.transaction('settings', 'readonly').objectStore('settings').get('global')
          get.onsuccess = () => resolve(get.result)
          get.onerror = () => reject(get.error)
        }
      })
  )
}

/**
 * Writes a settings record directly, for upgrading an existing installation
 * before the next app boot (e.g. a legacy stored unit).
 */
export async function writeSettings(page, settings) {
  return page.evaluate(
    (record) =>
      new Promise((resolve, reject) => {
        const request = indexedDB.open('wedge-game')
        request.onerror = () => reject(request.error)
        request.onsuccess = () => {
          const db = request.result
          const tx = db.transaction('settings', 'readwrite')
          tx.objectStore('settings').put(record)
          tx.oncomplete = () => resolve()
          tx.onerror = () => reject(tx.error)
          tx.onabort = () => reject(tx.error)
        }
      }),
    { id: 'global', ...settings }
  )
}

/** Reads every record of one IndexedDB object store (e.g. 'sessions', 'shots'). */
export async function readStore(page, storeName) {
  return page.evaluate(
    (store) =>
      new Promise((resolve, reject) => {
        const request = indexedDB.open('wedge-game')
        request.onerror = () => reject(request.error)
        request.onsuccess = () => {
          const db = request.result
          const getAll = db.transaction(store, 'readonly').objectStore(store).getAll()
          getAll.onsuccess = () => resolve(getAll.result)
          getAll.onerror = () => reject(getAll.error)
        }
      }),
    storeName
  )
}

/**
 * Writes records into one object store, for seeding a device before the next
 * boot (e.g. a locally pending record that a pull must not lose).
 */
export async function writeStore(page, storeName, records) {
  return page.evaluate(
    ({ store, rows }) =>
      new Promise((resolve, reject) => {
        const request = indexedDB.open('wedge-game')
        request.onerror = () => reject(request.error)
        request.onsuccess = () => {
          const db = request.result
          const tx = db.transaction(store, 'readwrite')
          for (const row of rows) tx.objectStore(store).put(row)
          tx.oncomplete = () => resolve()
          tx.onerror = () => reject(tx.error)
          tx.onabort = () => reject(tx.error)
        }
      }),
    { store: storeName, rows: records }
  )
}
