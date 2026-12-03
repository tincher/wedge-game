import { describe, it, expect } from 'vitest'
import {
  deleteStoredModel,
  getAllStoredModels,
  getStoredModel,
  saveModel,
} from './modelsRepo.js'
import { getDB } from '../db/database.js'

/** Minimal payload of the server contract; only `club_id` and `weights` matter. */
function payload(clubId, distance = 80) {
  return {
    club_id: clubId,
    club_name: 'SW',
    unit: 'm',
    threshold: 10,
    epsilon: 0.1,
    generated_at: '2026-11-30T12:00:00+00:00',
    sample_count: 42,
    weights: [{ distance, weight: 1 }],
  }
}

describe('modelsRepo', () => {
  it('saves a model and reads it back per club id', async () => {
    const model = payload('club-1')
    const record = await saveModel(model, { fetchedAt: '2026-12-01T08:00:00.000Z' })

    expect(record).toEqual({
      clubId: 'club-1',
      payload: model,
      fetchedAt: '2026-12-01T08:00:00.000Z',
    })
    expect(await getStoredModel('club-1')).toEqual(model)
    expect(await getStoredModel('club-2')).toBeNull()
    expect(await getStoredModel()).toBeNull()
  })

  it('replaces the model of the same club and keeps the other clubs', async () => {
    await saveModel(payload('club-1', 80))
    await saveModel(payload('club-2', 100))
    await saveModel(payload('club-1', 90))

    expect((await getStoredModel('club-1')).weights[0].distance).toBe(90)
    expect((await getStoredModel('club-2')).weights[0].distance).toBe(100)

    const all = await getAllStoredModels()
    expect(all.map((record) => record.clubId).sort()).toEqual(['club-1', 'club-2'])
  })

  it('deletes exactly one club model', async () => {
    await saveModel(payload('club-1'))
    await saveModel(payload('club-2'))

    await deleteStoredModel('club-1')

    expect(await getStoredModel('club-1')).toBeNull()
    expect(await getStoredModel('club-2')).not.toBeNull()
    await deleteStoredModel('club-1')
    expect(await getAllStoredModels()).toHaveLength(1)
  })

  it('rejects a payload without a club id', async () => {
    await expect(saveModel({ weights: [{ distance: 80, weight: 1 }] })).rejects.toThrow(
      /club_id/
    )
  })

  it('stores models in their own store, not in the training data stores', async () => {
    await saveModel(payload('club-1'))

    const db = await getDB()
    expect(Array.from(db.objectStoreNames)).toContain('models')
    expect(await db.getAll('clubs')).toHaveLength(0)
    expect(await db.getAll('sessions')).toHaveLength(0)
    expect(await db.getAll('shots')).toHaveLength(0)
  })
})
