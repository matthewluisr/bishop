/**
 * The photos for signing in by face, one for each person who turned it on in this browser. The server locks a photo before it comes here and keeps
 * the only key, so nobody can look at it, change it or put another one in its place. They're too big for a cookie.
 */
export interface LockedPhoto { /** Tells the server which key fits. Says nothing about whose it is. */ slot: string; sealed: string }
const STORE = 'locked-photos'

const open = () => new Promise<IDBDatabase>((done, fail) => {
  const r = indexedDB.open('bishop', 1)
  r.onupgradeneeded = () => { r.result.createObjectStore(STORE, { keyPath: 'slot' }) }
  r.onsuccess = () => done(r.result); r.onerror = () => fail(r.error)
})
async function use<T>(mode: IDBTransactionMode, work: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await open()
  try {
    return await new Promise<T>((done, fail) => {
      const all = db.transaction(STORE, mode), r = work(all.objectStore(STORE))
      all.oncomplete = () => done(r.result); all.onabort = () => fail(all.error)
    })
  } finally { db.close() }
}
/** None, if this browser doesn't let pages keep anything. */
export const lockedPhotos = async (): Promise<LockedPhoto[]> => { try { return await use('readonly', s => s.getAll()) } catch { return [] } }
export const keepPhoto = async (p: LockedPhoto) => { await use('readwrite', s => s.put(p)) }
export const dropPhoto = async (slot: string) => { await use('readwrite', s => s.delete(slot)).catch(() => {}) }
/** Tried out before someone's photo and password are sent, and asks the browser not to clear it by itself. */
export async function canKeepPhotos() {
  try { await keepPhoto({ slot: 'try', sealed: '' }); await dropPhoto('try') } catch { return false }
  navigator.storage?.persist?.().catch(() => {})
  return true
}
