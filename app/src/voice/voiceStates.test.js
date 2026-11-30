import { describe, it, expect } from 'vitest'
import { VOICE_MODELS, getVoiceModel, getVoiceModels, selectVoiceModelKey } from './voiceStates.js'

const DE_KEY = 'vosk-model-small-de-0.15'
const EN_KEY = 'vosk-model-small-en-us-0.15'

describe('voice model registry', () => {
  it('lists exactly the two supported models with consistent URLs', () => {
    expect(VOICE_MODELS).toHaveLength(2)
    expect(VOICE_MODELS.map((model) => model.key)).toEqual([DE_KEY, EN_KEY])
    expect(VOICE_MODELS.map((model) => model.lang)).toEqual(['de', 'en'])
    for (const model of VOICE_MODELS) {
      expect(model.url).toBe(`/models/${model.key}.zip`)
      expect(model.approxSize).toBeGreaterThan(0)
    }
  })

  it('looks up entries by key and exposes the display list', () => {
    expect(getVoiceModel(EN_KEY)?.lang).toBe('en')
    expect(getVoiceModel('missing')).toBeNull()
    expect(getVoiceModels()).toBe(VOICE_MODELS)
  })
})

describe('selectVoiceModelKey', () => {
  it('prefers the model matching the UI language', () => {
    expect(selectVoiceModelKey({ language: 'de', loadedKeys: [DE_KEY] })).toBe(DE_KEY)
    expect(selectVoiceModelKey({ language: 'en', loadedKeys: [EN_KEY] })).toBe(EN_KEY)
    expect(selectVoiceModelKey({ language: 'en', loadedKeys: [DE_KEY, EN_KEY] })).toBe(EN_KEY)
    expect(selectVoiceModelKey({ language: 'de', loadedKeys: [EN_KEY, DE_KEY] })).toBe(DE_KEY)
  })

  it('falls back to the most recently downloaded model', () => {
    // UI English, only German loaded → German is used and parsing follows it.
    expect(selectVoiceModelKey({ language: 'en', loadedKeys: [DE_KEY] })).toBe(DE_KEY)
    // UI German, only English loaded → English is used.
    expect(selectVoiceModelKey({ language: 'de', loadedKeys: [EN_KEY] })).toBe(EN_KEY)
    // Both loaded but the UI language has no match: the last download wins.
    expect(selectVoiceModelKey({ language: 'fr', loadedKeys: [EN_KEY, DE_KEY] })).toBe(DE_KEY)
  })

  it('returns null when nothing is loaded', () => {
    expect(selectVoiceModelKey({ language: 'en', loadedKeys: [] })).toBeNull()
    expect(selectVoiceModelKey({ language: 'en' })).toBeNull()
    expect(selectVoiceModelKey()).toBeNull()
  })

  it('ignores unknown keys from older records', () => {
    expect(selectVoiceModelKey({ language: 'en', loadedKeys: ['gone', DE_KEY] })).toBe(DE_KEY)
    expect(selectVoiceModelKey({ language: 'en', loadedKeys: ['gone'] })).toBeNull()
  })
})
