import { loadModelForClub } from '../models/modelService.js'

/**
 * Model downloads of the setup screen.
 *
 * The controller owns only what a download changes: the in-memory cache of
 * downloaded payloads (`state.models`), the in-flight club (`modelLoading`) and
 * the notice of the last attempt (`modelNotice`). Everything else – the badge,
 * the sample size, the range notice – is derived from the cache by the view.
 *
 * A download never replaces a cached model unless it succeeded with a valid
 * payload; a 404 and a technical failure leave the previous model active.
 *
 * @param {{
 *   state: object,
 *   render: () => void,
 * }} options
 */
export function createModelController({ state, render }) {
  /** Renders only when the setup screen is the visible one. */
  function renderSetup() {
    if (state.view === 'setup') render()
  }

  /**
   * Explicit download for the selected club (the setup's "Modell laden").
   * The service reports every outcome as a result, so no error escapes here.
   */
  async function handleLoadModel(clubId) {
    if (!clubId || state.modelLoading) return

    state.modelLoading = clubId
    state.modelNotice = null
    renderSetup()

    const result = await loadModelForClub(clubId)

    state.modelLoading = null
    if (result.status === 'loaded') {
      state.models = new Map(state.models).set(clubId, result.model.payload)
      state.modelNotice = null
    } else if (result.status === 'not-found') {
      // Functional answer: nothing trained for this club (yet). The cached
      // model stays as it is.
      state.modelNotice = { clubId, kind: 'notFound' }
    } else {
      // Technical failure: the message is the English diagnostic text.
      state.modelNotice = { clubId, kind: 'error', message: result.message }
      console.error(result.message)
    }
    renderSetup()
  }

  /** Cached payload of a club, for the setup status and the selector. */
  function modelFor(clubId) {
    return state.models?.get(clubId) ?? null
  }

  return { handleLoadModel, modelFor }
}
