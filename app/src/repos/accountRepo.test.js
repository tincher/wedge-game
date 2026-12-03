import { describe, it, expect } from 'vitest'
import {
  clearAccount,
  emptyAccount,
  getAccount,
  isSignedIn,
  saveSession,
} from './accountRepo.js'

describe('accountRepo', () => {
  it('starts signed out', async () => {
    const account = await getAccount()
    expect(account).toEqual(emptyAccount())
    expect(isSignedIn(account)).toBe(false)
  })

  it('stores the session token, email and signed-in flag', async () => {
    const stored = await saveSession({
      token: 'session-token',
      expiresAt: '2026-12-04T00:00:00Z',
      user: { id: 'user-1', email: 'a@example.com' },
    })

    expect(stored).toMatchObject({
      id: 'global',
      token: 'session-token',
      email: 'a@example.com',
      userId: 'user-1',
      expiresAt: '2026-12-04T00:00:00Z',
      signedIn: true,
    })
    expect(await getAccount()).toEqual(stored)
    expect(isSignedIn(await getAccount())).toBe(true)
  })

  it('rejects a session without a token', async () => {
    await expect(saveSession({ user: { email: 'a@example.com' } })).rejects.toThrow(
      'session token'
    )
  })

  it('derives signedIn from a stored token written by an older build', async () => {
    // A record without the flag still counts as signed in while it has a token.
    const db = await (await import('../db/database.js')).getDB()
    await db.put('account', { id: 'global', token: 'legacy-token', email: 'b@example.com' })
    const account = await getAccount()
    expect(account.signedIn).toBe(true)
    expect(account.email).toBe('b@example.com')
  })

  it('clears the account on sign-out', async () => {
    await saveSession({ token: 'session-token', user: { email: 'a@example.com' } })
    expect(await clearAccount()).toEqual(emptyAccount())
    expect(await getAccount()).toEqual(emptyAccount())
  })
})
