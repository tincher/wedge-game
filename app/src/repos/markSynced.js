/**
 * Shared "Keep-and-Mark" write: flips `syncStatus` to `synced` for exactly the
 * given IDs after a server ACK. Never deletes anything; unknown IDs are ignored.
 */

import { getDB } from '../db/database.js'

export async function markRecordsSynced(storeName, ids) {
  if (!ids?.length) return
  const db = await getDB()
  const transaction = db.transaction(storeName, 'readwrite')
  for (const id of ids) {
    const record = await transaction.store.get(id)
    if (record && record.syncStatus !== 'synced') {
      await transaction.store.put({ ...record, syncStatus: 'synced' })
    }
  }
  await transaction.done
}
