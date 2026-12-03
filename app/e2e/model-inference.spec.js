import { test, expect } from './helpers/lang.js'
import { installVoiceMocks } from './helpers/voiceMocks.js'
import { addClub, openSettings, readStore } from './helpers/settings.js'

/**
 * Model-guided target announcements (`model-inference-app`).
 *
 * `GET /api/model/<club_id>` is mocked per test, so no trained server is
 * needed: the spec proves the download/status path in the setup, the local
 * persistence across a reload, the 404/technical notices, the weighted
 * announcement with its badge and the uniform fallback without a model.
 */

/** A model whose whole weight sits on one distance (metres). */
function modelPayload(clubId, overrides = {}) {
  return {
    club_id: clubId,
    club_name: 'SW',
    unit: 'm',
    threshold: 10,
    epsilon: 0.1,
    generated_at: '2026-11-30T12:00:00+00:00',
    sample_count: 42,
    weights: [{ distance: 80, weight: 1 }],
    ...overrides,
  }
}

/**
 * Intercepts the model endpoint. `state.response` is mutable so a test can
 * switch from a valid model to a 404 or a network failure between clicks.
 */
async function mockModelEndpoint(page, state) {
  state.requests = []
  await page.route('**/api/model/**', async (route) => {
    state.requests.push(route.request().url())
    const response = state.response
    if (response.fail) {
      await route.abort('failed')
      return
    }
    if (response.status === 404) {
      await route.fulfill({
        status: 404,
        contentType: 'application/json',
        body: JSON.stringify({ detail: 'No model is registered for club.' }),
      })
      return
    }
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify(response.body),
    })
  })
}

/** The club id the setup currently uses (the only club of the test device). */
async function clubId(page) {
  const clubs = await readStore(page, 'clubs')
  expect(clubs).toHaveLength(1)
  return clubs[0].id
}

/** Leaves the settings for the setup card. */
async function openSetup(page) {
  while (await page.locator('#config-back').isVisible()) {
    await page.click('#config-back')
  }
  await expect(page.locator('#load-model')).toBeVisible()
}

test.beforeEach(async ({ page }) => {
  await installVoiceMocks(page)
  await openSettings(page)
  await addClub(page)
})

test('loads the model, shows its status and keeps it across a reload', async ({ page }) => {
  const state = { response: { status: 200 } }
  await mockModelEndpoint(page, state)
  state.response.body = modelPayload(await clubId(page))

  await openSetup(page)
  await expect(page.locator('#model-status')).toHaveText(
    'Kein Modell geladen'
  )

  await page.click('#load-model')

  await expect(page.locator('#model-status')).toContainText('Modell aktiv')
  await expect(page.locator('#model-status')).toContainText('Stand 30.11.2026')
  await expect(page.locator('#model-status')).toContainText('42 Schläge')
  await expect(page.locator('#model-notice')).toBeHidden()

  // Exactly one request, and the payload is cached locally.
  expect(state.requests).toHaveLength(1)
  const models = await readStore(page, 'models')
  expect(models).toHaveLength(1)
  expect(models[0].clubId).toBe(await clubId(page))
  expect(models[0].payload.sample_count).toBe(42)
  expect(models[0].fetchedAt).toEqual(expect.any(String))

  // A reload reads the local model: the status stays, no new download.
  await page.reload()
  await expect(page.locator('#model-status')).toContainText('Modell aktiv')
  await expect(page.locator('#model-status')).toContainText('42 Schläge')
  expect(state.requests).toHaveLength(1)
})

test('shows the 404 notice and keeps the previously loaded model', async ({ page }) => {
  const state = { response: { status: 200 } }
  await mockModelEndpoint(page, state)
  state.response.body = modelPayload(await clubId(page))

  await openSetup(page)
  await page.click('#load-model')
  await expect(page.locator('#model-status')).toContainText('42 Schläge')

  state.response = { status: 404 }
  await page.click('#load-model')

  await expect(page.locator('#model-notice')).toHaveText('Noch kein Modell verfügbar')
  await expect(page.locator('#model-notice')).toBeVisible()
  // The old model stays active and stored.
  await expect(page.locator('#model-status')).toContainText('Modell aktiv')
  await expect(page.locator('#model-status')).toContainText('42 Schläge')
  expect(await readStore(page, 'models')).toHaveLength(1)
})

test('shows a technical error notice and keeps the local model unchanged', async ({ page }) => {
  const state = { response: { fail: true } }
  await mockModelEndpoint(page, state)

  await openSetup(page)
  await page.click('#load-model')

  const notice = page.locator('#model-notice')
  await expect(notice).toBeVisible()
  await expect(notice).toHaveText('Server unreachable. The local model stays unchanged.')
  await expect(page.locator('#model-status')).toHaveText(
    'Kein Modell geladen'
  )
  expect(await readStore(page, 'models')).toHaveLength(0)
})

test('announces the model distance with a badge and notes the range deviation', async ({
  page,
}) => {
  const state = { response: { status: 200 } }
  await mockModelEndpoint(page, state)
  state.response.body = modelPayload(await clubId(page), {
    // 80 m at a configured range of 60–110 yd: 87 yd, outside the club range's
    // centre but inside the configured range – the notice appears either way
    // because the model covers only one distance.
    weights: [{ distance: 80, weight: 1 }],
  })

  await openSetup(page)
  await page.click('#load-model')
  await expect(page.locator('#model-status')).toContainText('Modell aktiv')
  // The model range is shown as a notice, not enforced (design decision 5).
  await expect(page.locator('#model-range-notice')).toHaveText(
    'Modellbereich 87–87 yd weicht von der eingestellten Spanne ab.'
  )

  await page.click('#start-session')
  await expect(page.locator('.numpad')).toBeVisible({ timeout: 5000 })

  // Every announcement is 80 m converted into the display unit.
  await expect(page.locator('.target-line')).toHaveText('Ziel 87 yd')
  await expect(page.locator('.model-badge')).toBeVisible()
  await expect(page.locator('.model-badge')).toHaveText('Modell aktiv')

  for (let index = 0; index < 2; index += 1) {
    await page.click('#submit-input')
    await expect(page.locator('.confirm-value')).toBeVisible()
    await page.click('#confirm-shot')
    await expect(page.locator('.numpad')).toBeVisible({ timeout: 5000 })
    await expect(page.locator('.target-line')).toHaveText('Ziel 87 yd')
    await expect(page.locator('.model-badge')).toBeVisible()
  }
})

test('draws uniformly inside the range and shows no badge without a model', async ({ page }) => {
  const state = { response: { status: 404 } }
  await mockModelEndpoint(page, state)

  await openSetup(page)
  await page.click('#load-model')
  await expect(page.locator('#model-notice')).toHaveText('Noch kein Modell verfügbar')

  await page.click('#start-session')
  await expect(page.locator('.numpad')).toBeVisible({ timeout: 5000 })
  await expect(page.locator('.model-badge')).toHaveCount(0)

  for (let index = 0; index < 4; index += 1) {
    const text = (await page.locator('.target-line').innerText()).replace(/\s+/g, ' ').trim()
    const match = text.match(/^Ziel (\d+) yd$/)
    expect(match, text).not.toBeNull()
    const target = Number(match[1])
    expect(target).toBeGreaterThanOrEqual(60)
    expect(target).toBeLessThanOrEqual(110)

    await page.click('#submit-input')
    await expect(page.locator('.confirm-value')).toBeVisible()
    await page.click('#confirm-shot')
    await expect(page.locator('.numpad')).toBeVisible({ timeout: 5000 })
    await expect(page.locator('.model-badge')).toHaveCount(0)
  }
})

test('records model-guided shots as pending and lists them in the history', async ({ page }) => {
  const state = { response: { status: 200 } }
  await mockModelEndpoint(page, state)
  state.response.body = modelPayload(await clubId(page))

  await openSetup(page)
  await page.click('#load-model')
  await expect(page.locator('#model-status')).toContainText('Modell aktiv')

  await page.click('#start-session')
  await expect(page.locator('.numpad')).toBeVisible({ timeout: 5000 })
  await expect(page.locator('.target-line')).toHaveText('Ziel 87 yd')

  for (let index = 0; index < 2; index += 1) {
    await page.click('#submit-input')
    await expect(page.locator('.confirm-value')).toBeVisible()
    await page.click('#confirm-shot')
    await expect(page.locator('.numpad')).toBeVisible({ timeout: 5000 })
  }

  await page.click('#end-session')
  await expect(page.locator('.stats-view')).toBeVisible({ timeout: 5000 })

  // Stored like every other shot, still pending for the sync – the app itself
  // never trains.
  const shots = await readStore(page, 'shots')
  expect(shots).toHaveLength(2)
  for (const shot of shots) {
    expect(shot.targetDistance).toBe(87)
    expect(shot.unit).toBe('yd')
    expect(shot.syncStatus).toBe('pending')
  }
  expect(await readStore(page, 'models')).toHaveLength(1)

  // The session appears in the history with its shot count.
  await page.click('#new-session')
  await expect(page.locator('#load-model')).toBeVisible()
  await page.click('#open-sessions')
  await expect(page.locator('.sessions-view')).toBeVisible()
  await expect(page.locator('.session-item').first()).toContainText('SW')
  await expect(page.locator('.session-item').first()).toContainText('2 von 2 in Schwelle')
})
