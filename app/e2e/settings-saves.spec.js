import { test, expect } from './helpers/lang.js'
import { installVoiceMocks, startSession } from './helpers/voiceMocks.js'
import {
  openSettings,
  openUnit,
  openBag,
  addClub,
  readSettings,
  readStore,
} from './helpers/settings.js'

test.use({ viewport: { width: 390, height: 844 } })

test('saving a club keeps a threshold draft typed before it', async ({ page }) => {
  await openSettings(page)
  await openUnit(page)
  await page.fill('#settings-threshold', '9')
  await expect(page.locator('#settings-threshold')).toHaveValue('9')

  // Leave the unit screen and do an unrelated write on the bag screen.
  await addClub(page, { name: 'SW', min: '60', max: '110' })

  // The typed threshold is neither dropped nor reset to the stored 5.
  await openUnit(page)
  await expect(page.locator('#settings-threshold')).toHaveValue('9')
  await expect(page.locator('#settings-threshold-error')).toBeHidden()
})

test('changing the unit keeps a club draft typed before it', async ({ page }) => {
  await openSettings(page)
  await openBag(page)
  // Empty bag: its single empty-state CTA opens the add form.
  await page.click('#empty-add-club')
  await page.fill('#club-name', 'GW')
  await page.fill('#club-min', '60')
  await page.fill('#club-max', '110')

  // Navigate away and autosave a different setting.
  await openUnit(page)
  await page.selectOption('#settings-unit', 'm')
  await expect
    .poll(() => readSettings(page).then((settings) => settings.unit))
    .toBe('m')

  await openBag(page)
  await expect(page.locator('#club-form')).toBeVisible()
  await expect(page.locator('#club-form-title')).toHaveText('Schläger hinzufügen')
  await expect(page.locator('#club-name')).toHaveValue('GW')
  await expect(page.locator('#club-min')).toHaveValue('60')
  await expect(page.locator('#club-max')).toHaveValue('110')
})

test('going back keeps a change typed just before it', async ({ page }) => {
  await openSettings(page)
  await openUnit(page)
  await page.fill('#settings-threshold', '8')

  // Back to the index and straight into the screen again.
  await page.click('#config-back')
  await expect(page.locator('.settings-index-view')).toBeVisible()
  await page.click('#settings-row-unit')

  await expect(page.locator('#settings-threshold')).toHaveValue('8')
})

test('a unit change keeps the threshold value and moves its unit; sessions, shots and clubs stay', async ({ page }) => {
  await installVoiceMocks(page)
  await openSettings(page)
  await addClub(page, { name: 'SW', min: '60', max: '110' })

  // Record a real session so there is immutable data to protect.
  await startSession(page)
  await page.click('.numpad-key[data-key="8"]')
  await page.click('.numpad-key[data-key="0"]')
  await page.click('text=Weiter')
  await page.click('#confirm-shot')
  await page.click('text=Beenden')
  await expect(page.locator('.stats-view')).toBeVisible()

  const sessionsBefore = await readStore(page, 'sessions')
  const shotsBefore = await readStore(page, 'shots')
  const clubsBefore = await readStore(page, 'clubs')
  expect(sessionsBefore).toHaveLength(1)
  expect(shotsBefore).toHaveLength(1)

  await page.click('#open-config')
  await openUnit(page)
  await page.selectOption('#settings-unit', 'm')
  await expect
    .poll(() => readSettings(page).then((settings) => settings.unit))
    .toBe('m')

  const settings = await readSettings(page)
  expect(settings.unit).toBe('m')
  // The display unit moved; the threshold number stayed and now counts in
  // metres. Mode and voice settings are untouched.
  expect(settings.thresholdMode).toBe('absolute')
  expect(settings.threshold).toBe(5)
  expect(settings.thresholdUnit).toBe('m')
  expect(settings.voiceEnabled).toBe(false)

  // Sessions are immutable and club distances keep their stored unit.
  expect(await readStore(page, 'sessions')).toEqual(sessionsBefore)
  expect(await readStore(page, 'shots')).toEqual(shotsBefore)
  expect(await readStore(page, 'clubs')).toEqual(clubsBefore)
})
