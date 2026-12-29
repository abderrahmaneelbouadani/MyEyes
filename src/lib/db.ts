import type { SealedBytes } from './crypto'
import { fromBase64 } from './crypto'

/**
 * IndexedDB stores ONLY encrypted blobs and non-sensitive KDF/key-wrapping metadata.
 * Record ids are random UUIDs and carry no information about the record type or contents.
 */

export const DB_NAME = 'myeyes-vault'
export const DB_VERSION = 1
export const META_STORE = 'meta'
export const RECORDS_STORE = 'records'

export interface StoredRecord {
  id: string
  sealed: SealedBytes
}

let dbPromise: Promise<IDBDatabase> | null = null

export function openDb(): Promise<IDBDatabase> {
  if (dbPromise) return dbPromise
  dbPromise = new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION)
    request.onupgradeneeded = () => {
      const db = request.result
      if (!db.objectStoreNames.contains(META_STORE)) {
        db.createObjectStore(META_STORE, { keyPath: 'key' })
      }
      if (!db.objectStoreNames.contains(RECORDS_STORE)) {
        db.createObjectStore(RECORDS_STORE, { keyPath: 'id' })
      }
    }
    request.onsuccess = () => {
      const db = request.result
      db.onversionchange = () => {
        db.close()
        dbPromise = null
      }
      resolve(db)
    }
    request.onerror = () => {
      dbPromise = null
      reject(request.error ?? new Error('Could not open local database'))
    }
  })
  return dbPromise
}

/** Test helper: drops cached connection so a fresh IndexedDB can be used. */
export async function resetDbConnection(): Promise<void> {
  if (dbPromise) {
    const db = await dbPromise.catch(() => null)
    db?.close()
  }
  dbPromise = null
}

function txDone(tx: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve()
    tx.onabort = () => reject(tx.error ?? new Error('Database transaction aborted'))
    tx.onerror = () => reject(tx.error ?? new Error('Database transaction failed'))
  })
}

function reqDone<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error ?? new Error('Database request failed'))
  })
}

export async function getMeta<T>(key: string): Promise<T | undefined> {
  const db = await openDb()
  const tx = db.transaction(META_STORE, 'readonly')
  const row = await reqDone<{ key: string; value: T } | undefined>(
    tx.objectStore(META_STORE).get(key),
  )
  return row?.value
}

export async function setMeta<T>(key: string, value: T): Promise<void> {
  const db = await openDb()
  const tx = db.transaction(META_STORE, 'readwrite')
  tx.objectStore(META_STORE).put({ key, value })
  await txDone(tx)
}

export async function deleteMeta(key: string): Promise<void> {
  const db = await openDb()
  const tx = db.transaction(META_STORE, 'readwrite')
  tx.objectStore(META_STORE).delete(key)
  await txDone(tx)
}

export async function getAllMeta(): Promise<Record<string, unknown>> {
  const db = await openDb()
  const tx = db.transaction(META_STORE, 'readonly')
  const rows = await reqDone<Array<{ key: string; value: unknown }>>(
    tx.objectStore(META_STORE).getAll(),
  )
  return Object.fromEntries(rows.map((r) => [r.key, r.value]))
}

export async function putRecord(record: StoredRecord): Promise<void> {
  const db = await openDb()
  const tx = db.transaction(RECORDS_STORE, 'readwrite')
  tx.objectStore(RECORDS_STORE).put(record)
  await txDone(tx)
}

export async function putRecords(records: StoredRecord[]): Promise<void> {
  if (records.length === 0) return
  const db = await openDb()
  const tx = db.transaction(RECORDS_STORE, 'readwrite')
  const store = tx.objectStore(RECORDS_STORE)
  for (const record of records) store.put(record)
  await txDone(tx)
}

export async function getAllRecords(): Promise<StoredRecord[]> {
  const db = await openDb()
  const tx = db.transaction(RECORDS_STORE, 'readonly')
  return reqDone<StoredRecord[]>(tx.objectStore(RECORDS_STORE).getAll())
}

export async function deleteRecord(id: string): Promise<void> {
  const db = await openDb()
  const tx = db.transaction(RECORDS_STORE, 'readwrite')
  tx.objectStore(RECORDS_STORE).delete(id)
  await txDone(tx)
}

export async function replaceAllRecords(records: StoredRecord[]): Promise<void> {
  const db = await openDb()
  const tx = db.transaction(RECORDS_STORE, 'readwrite')
  const store = tx.objectStore(RECORDS_STORE)
  store.clear()
  for (const record of records) store.put(record)
  await txDone(tx)
}

export async function clearAllData(): Promise<void> {
  const db = await openDb()
  const tx = db.transaction([META_STORE, RECORDS_STORE], 'readwrite')
  tx.objectStore(META_STORE).clear()
  tx.objectStore(RECORDS_STORE).clear()
  await txDone(tx)
}

export interface StorageInfo {
  recordCount: number
  encryptedBytes: number
  quota: number | null
  usage: number | null
}

export async function getStorageInfo(): Promise<StorageInfo> {
  const records = await getAllRecords()
  const encryptedBytes = records.reduce((sum, r) => {
    return sum + fromBase64(r.sealed.iv).length + fromBase64(r.sealed.ciphertext).length
  }, 0)
  let quota: number | null = null
  let usage: number | null = null
  if (typeof navigator !== 'undefined' && navigator.storage?.estimate) {
    try {
      const estimate = await navigator.storage.estimate()
      quota = estimate.quota ?? null
      usage = estimate.usage ?? null
    } catch {
      // estimate() is optional
    }
  }
  return { recordCount: records.length, encryptedBytes, quota, usage }
}
