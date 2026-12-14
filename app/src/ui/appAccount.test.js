import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { createClub, getAllClubs } from '../repos/clubsRepo.js'
import { createSession, getAllSessions } from '../repos/sessionsRepo.js'
import { createShot, getAllShots } from '../repos/shotsRepo.js'
import { getSettings, updateSettings } from '../repos/settingsRepo.js'
import { clearAccount, getAccount, saveSession } from '../repos/accountRepo.js'
import { createAccountController, defaultAuthUi } from './appAccount.js'

const SERVER = 'https://sync.example.test'

async function seedTrainingData() {
  const club = await createClub({ name: 'SW', minDistance: 60, maxDistance: 110, unit: 'yd' })
  const session = await createSession({
    clubId: club.id,
    clubName: club.name,
    mode: 'carry',
    rangeMin: 60,
    rangeMax: 110,
    unit: 'yd',
    toleranceMode: 'absolute',
    tolerance: 5,
    toleranceUnit: 'yd',
  })
  await createShot({
    sessionId: session.id,
    clubId: club.id,
    clubName: club.name,
    targetDistance: 80,
    actualDistance: 76,
    unit: 'yd',
    mode: 'carry',
  })
  return { club, session }
}

async function createController() {
  const state = {
    settings: await updateSettings({ serverUrl: SERVER, syncEnabled: true, authMode: 'multi' }),
    account: await saveSession({
      token: 'session-token',
      user: { id: 'user-1', email: 'a@example.com' },
    }),
    pendingCount: 0,
    authUi: defaultAuthUi(),
    setup: { clubId: 'club-1' },
    sessions: [{ id: 'session-1' }],
    historyStats: { total: 1 },
    sessionShots: [{ id: 'shot-1' }],
    syncResult: { status: 'success' },
    syncTestResult: { ok: true },
  }
  const data = {
    countPendingRecords: vi.fn(async () => {
      const [clubs, sessions, shots] = await Promise.all([
        getAllClubs(),
        getAllSessions(),
        getAllShots(),
      ])
      return clubs.length + sessions.length + shots.length
    }),
    loadData: vi.fn(async () => {
      state.settings = await getSettings()
      state.clubs = await getAllClubs()
    }),
  }
  const setError = vi.fn()
  const onSignedIn = vi.fn()
  const updateAuthSectionInPlace = vi.fn()
  const controller = createAccountController({
    state,
    data,
    setError,
    onSignedIn,
    updateAuthSectionInPlace,
  })
  return { controller, state, data, setError, onSignedIn, updateAuthSectionInPlace }
}

describe('account controller', () => {
  beforeEach(() => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(null, { status: 204 })))
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('warns about unsynced records first and keeps the data', async () => {
    await seedTrainingData()
    const { controller, state, updateAuthSectionInPlace } = await createController()

    await controller.handleSignOut()

    expect(state.pendingCount).toBe(3)
    expect(state.authUi.signOutConfirm).toBe(true)
    expect(updateAuthSectionInPlace).toHaveBeenCalled()
    // Nothing is discarded before the confirmation.
    expect(await getAllClubs()).toHaveLength(1)
    expect(await getAllSessions()).toHaveLength(1)
    expect(await getAllShots()).toHaveLength(1)
    expect((await getAccount()).token).toBe('session-token')
  })

  it('cancelling the warning keeps the account and the data', async () => {
    await seedTrainingData()
    const { controller, state } = await createController()
    await controller.handleSignOut()

    controller.handleCancelSignOut()

    expect(state.authUi.signOutConfirm).toBe(false)
    expect((await getAccount()).token).toBe('session-token')
    expect(await getAllClubs()).toHaveLength(1)
  })

  it('confirmed sign-out revokes the token and clears local training data', async () => {
    await seedTrainingData()
    const { controller, state, data, updateAuthSectionInPlace } = await createController()
    await controller.handleSignOut()

    await controller.handleSignOutConfirm()

    // The server session is revoked with the account token.
    expect(fetch).toHaveBeenCalledTimes(1)
    expect(fetch.mock.calls[0][0]).toBe(`${SERVER}/api/auth/logout`)
    expect(fetch.mock.calls[0][1].headers.Authorization).toBe('Bearer session-token')

    // Local training data is gone; settings (server URL, sync switch) stay.
    expect(await getAllClubs()).toHaveLength(0)
    expect(await getAllSessions()).toHaveLength(0)
    expect(await getAllShots()).toHaveLength(0)
    expect((await getSettings()).serverUrl).toBe(SERVER)
    expect((await getSettings()).syncEnabled).toBe(true)

    expect(state.account.signedIn).toBe(false)
    expect(state.pendingCount).toBe(0)
    expect(state.setup).toBeNull()
    expect(state.sessions).toEqual([])
    expect(state.sessionShots).toEqual([])
    expect(state.authUi).toMatchObject({ signOutConfirm: false, busy: false, error: null })
    expect(data.loadData).toHaveBeenCalled()
    expect(updateAuthSectionInPlace).toHaveBeenCalled()
    expect(await getAccount()).toMatchObject({ token: null, signedIn: false })
  })

  it('keeps the account email for the next passkey sign-in after sign-out', async () => {
    const { controller, state } = await createController()
    await controller.handleSignOut()

    await controller.handleSignOutConfirm()

    // The signed-out screen prefills the email field: passkey sign-in narrows
    // the offered credentials to that account, which is the only way to reach a
    // passkey that was registered without discoverability.
    expect(state.authUi.email).toBe('a@example.com')
    expect(state.authUi).toMatchObject({ status: null, error: null, busy: false })
    expect((await getAccount()).signedIn).toBe(false)
    // It also survives a reload: the boot seeds the field from the settings.
    expect((await getSettings()).lastAccountEmail).toBe('a@example.com')
  })

  it('clears the device even when the server cannot revoke the token', async () => {
    await seedTrainingData()
    fetch.mockRejectedValue(new TypeError('offline'))
    const { controller, state } = await createController()
    await controller.handleSignOut()

    await controller.handleSignOutConfirm()

    expect(state.authUi.error).toBe('The server is unreachable. The app stays signed out.')
    expect(await getAllClubs()).toHaveLength(0)
    expect((await getAccount()).token).toBeNull()
  })

  it('requests a magic link and keeps the typed server URL for the boot verify', async () => {
    const { controller, state } = await createController()
    fetch.mockResolvedValue(
      new Response(JSON.stringify({ status: 'accepted' }), {
        status: 202,
        headers: { 'content-type': 'application/json' },
      })
    )
    await updateSettings({ serverUrl: 'https://old.example' })

    await controller.handleRequestMagicLink('b@example.com', 'https://typed.example')

    expect(fetch.mock.calls[0][0]).toBe('https://typed.example/api/auth/magic-link')
    expect(JSON.parse(fetch.mock.calls[0][1].body)).toEqual({ email: 'b@example.com' })
    expect(state.settings.serverUrl).toBe('https://typed.example')
    expect((await getSettings()).serverUrl).toBe('https://typed.example')
    expect(state.authUi).toMatchObject({ status: 'linkSent', busy: false, error: null })
  })

  it('shows the server error of a rejected magic-link request', async () => {
    const { controller, state } = await createController()
    fetch.mockResolvedValue(
      new Response(JSON.stringify({ detail: 'Enter a valid email address.' }), {
        status: 400,
        headers: { 'content-type': 'application/json' },
      })
    )

    await controller.handleRequestMagicLink('nope', SERVER)

    expect(state.authUi.error).toBe('Enter a valid email address.')
    expect(state.authUi.status).toBeNull()
  })

  it('verifies a typed code normalized, stores the session and offers a passkey', async () => {
    const { controller, state, onSignedIn } = await createController()
    fetch.mockResolvedValue(
      new Response(
        JSON.stringify({
          token: 'code-session-token',
          user: { id: 'user-2', email: 'c@example.com' },
        }),
        { status: 200, headers: { 'content-type': 'application/json' } }
      )
    )

    await controller.handleCodeChange('k7mq-2xpd')
    await controller.handleVerifyCode(' k7mq-2xpd ', SERVER)

    expect(fetch).toHaveBeenCalledTimes(1)
    expect(fetch.mock.calls[0][0]).toBe(`${SERVER}/api/auth/verify`)
    expect(JSON.parse(fetch.mock.calls[0][1].body)).toEqual({ code: 'K7MQ2XPD' })
    expect(state.account).toMatchObject({
      token: 'code-session-token',
      email: 'c@example.com',
      signedIn: true,
    })
    expect((await getAccount()).token).toBe('code-session-token')
    expect(state.authUi).toMatchObject({
      status: null,
      error: null,
      busy: false,
      offeredPasskey: true,
    })
    expect(onSignedIn).toHaveBeenCalledTimes(1)
  })

  it('keeps the code field and server error after a rejected code', async () => {
    const { controller, state } = await createController()
    state.account = await clearAccount()
    state.authUi = { ...defaultAuthUi(), email: 'c@example.com', status: 'linkSent' }
    fetch.mockResolvedValue(
      new Response(
        JSON.stringify({ detail: 'This sign-in code is invalid or has expired.' }),
        { status: 400, headers: { 'content-type': 'application/json' } }
      )
    )

    await controller.handleCodeChange('k7mq-bad')
    await controller.handleVerifyCode('k7mq-bad', SERVER)

    expect(state.authUi.error).toBe('This sign-in code is invalid or has expired.')
    expect(state.authUi).toMatchObject({
      status: 'linkSent',
      code: 'k7mq-bad',
      busy: false,
      offeredPasskey: false,
    })
    expect((await getAccount()).token).toBeNull()
    expect((await getAccount()).signedIn).toBe(false)
  })

  it('dismisses the passkey offer and keeps the typed-code session', async () => {
    const { controller, state, updateAuthSectionInPlace } = await createController()
    fetch.mockResolvedValue(
      new Response(
        JSON.stringify({
          token: 'code-session-token',
          user: { id: 'user-2', email: 'c@example.com' },
        }),
        { status: 200, headers: { 'content-type': 'application/json' } }
      )
    )
    await controller.handleVerifyCode('K7MQ2XPD', SERVER)
    updateAuthSectionInPlace.mockClear()

    controller.handleDismissPasskeyOffer()

    expect(state.authUi.offeredPasskey).toBe(false)
    expect(state.account.token).toBe('code-session-token')
    expect((await getAccount()).token).toBe('code-session-token')
    expect(updateAuthSectionInPlace).toHaveBeenCalledTimes(1)
  })
})
