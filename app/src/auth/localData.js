/**
 * Local training data of the device: the records sign-out clears.
 *
 * The device holds at most one account. Signing out removes clubs, sessions and
 * shots from this device only – the server keeps its copy. Settings (server
 * URL, sync switch, language, voice models) stay, so signing back in needs no
 * reconfiguration.
 */

import { getDB } from '../db/database.js'

const TRAINING_STORES = ['clubs', 'sessions', 'shots']

/** Deletes every club, session and shot of this device in one transaction. */
export async function clearLocalTrainingData() {
  const db = await getDB()
  const tx = db.transaction(TRAINING_STORES, 'readwrite')
  await Promise.all(TRAINING_STORES.map((store) => tx.objectStore(store).clear()))
  await tx.done
}
