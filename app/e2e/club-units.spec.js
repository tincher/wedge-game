import { test, expect } from './helpers/lang.js'
import { openSettings, openUnit, openBag, addClub } from './helpers/settings.js'

async function readClubsFromIndexedDB(page) {
  return page.evaluate(
    () =>
      new Promise((resolve, reject) => {
        const request = indexedDB.open('wedge-game')
        request.onerror = () => reject(request.error)
        request.onsuccess = () => {
          const db = request.result
          const transaction = db.transaction('clubs', 'readonly')
          const clubsRequest = transaction.objectStore('clubs').getAll()
          clubsRequest.onerror = () => reject(clubsRequest.error)
          clubsRequest.onsuccess = () => {
            resolve(
              clubsRequest.result.map(({ name, minDistance, maxDistance, unit }) => ({
                name,
                minDistance,
                maxDistance,
                unit,
              }))
            )
            db.close()
          }
        }
      })
  )
}

async function readDisplayUnitFromIndexedDB(page) {
  return page.evaluate(
    () =>
      new Promise((resolve, reject) => {
        const request = indexedDB.open('wedge-game')
        request.onerror = () => reject(request.error)
        request.onsuccess = () => {
          const db = request.result
          const transaction = db.transaction('settings', 'readonly')
          const settingsRequest = transaction.objectStore('settings').get('global')
          settingsRequest.onerror = () => reject(settingsRequest.error)
          settingsRequest.onsuccess = () => {
            resolve(settingsRequest.result?.unit)
            db.close()
          }
        }
      })
  )
}

// The display unit autosaves on change (no save button); wait for persistence.
async function setDisplayUnit(page, unit) {
  await openUnit(page)
  await page.selectOption('#settings-unit', unit)
  await expect.poll(() => readDisplayUnitFromIndexedDB(page)).toBe(unit)
}

test('editing a yard club while displaying meters preserves its stored unit and distances', async ({ page }) => {
  await openSettings(page)
  await addClub(page, { name: 'PW', min: '100', max: '135' })

  await setDisplayUnit(page, 'm')
  await openBag(page)
  await expect(page.locator('.club-list li')).toContainText('PW')
  await expect(page.locator('.club-list li')).toContainText('91–123 m')

  // Open the explicit edit panel and save unchanged.
  await page.click('.club-row-main')
  await expect(page.locator('#club-form-title')).toContainText('Schläger bearbeiten')
  await expect(page.locator('.unit-label')).toHaveText('m')
  await page.click('#save-club')
  // The app's submit handler persists asynchronously without exposing a save
  // completion signal; wait before checking the no-op edit's rendered result.
  await page.waitForTimeout(500)
  await expect(page.locator('.club-list li')).toContainText('91–123 m')

  await setDisplayUnit(page, 'yd')
  await openBag(page)
  await expect(page.locator('.club-list li')).toContainText('100–135 yd')

  await expect.poll(() => readClubsFromIndexedDB(page)).toEqual([
    { name: 'PW', minDistance: 100, maxDistance: 135, unit: 'yd' },
  ])
})

test('creating a club while displaying meters stores meter values and unit', async ({ page }) => {
  await openSettings(page)
  await setDisplayUnit(page, 'm')

  await addClub(page, { name: 'Meter-Wedge', min: '60', max: '110' })

  await expect.poll(() => readClubsFromIndexedDB(page)).toEqual([
    { name: 'Meter-Wedge', minDistance: 60, maxDistance: 110, unit: 'm' },
  ])
})