import { test, expect } from '@playwright/test'
import { addClub, openSettings } from './helpers/voiceMocks.js'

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

async function setDisplayUnit(page, unit) {
  await page.selectOption('#settings-unit', unit)
  await page.click('text=Einstellungen speichern')
  await expect.poll(() => readDisplayUnitFromIndexedDB(page)).toBe(unit)
  await expect(page.locator('.unit-label')).toHaveText(unit)
}

test('editing a yard club while displaying meters preserves its stored unit and distances', async ({ page }) => {
  await openSettings(page)
  await addClub(page, { name: 'PW', min: '100', max: '135' })

  await setDisplayUnit(page, 'm')
  await expect(page.locator('.club-list li')).toContainText('PW — 91–123 m')

  await page.click('.btn-edit')
  await page.click('#save-club')
  await expect(page.locator('#save-club')).toHaveText('Hinzufügen')
  // The app's submit handler persists asynchronously without exposing a save
  // completion signal; wait before checking the no-op edit's rendered result.
  await page.waitForTimeout(500)
  await expect(page.locator('.club-list li')).toContainText('PW — 91–123 m')

  await setDisplayUnit(page, 'yd')
  await expect(page.locator('.club-list li')).toContainText('PW — 100–135 yd')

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
