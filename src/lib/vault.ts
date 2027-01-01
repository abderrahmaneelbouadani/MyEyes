import {
  AAD,
  KDF_ITERATIONS,
  VAULT_VERSION,
  deriveKek,
  importAesKey,
  openBytes,
  openText,
  randomBytes,
  sealBytes,
  sealText,
  toBase64,
  wipe,
  type SealedBytes,
} from './crypto'

import {
  deleteMeta,
  getAllRecords,
  getMeta,
  putRecord,
  replaceAllRecords,
  setMeta,
  deleteRecord,
  type StoredRecord,
} from './db'
import type { VaultRecord } from '../types'

export interface KdfMeta {
  salt: string
  iterations: number
}

export interface VaultMeta {
  version: number
  kdf: KdfMeta
  wrappedVdk: SealedBytes
  verifier: SealedBytes
}

export interface PasskeyWrapMeta {
  credentialId: string
  prfSalt: string
  wrappedVdk: SealedBytes
  createdAt: number
}

export interface VaultSession {
  /** Non-extractable AES-256-GCM Vault Data Key. */
  key: CryptoKey
}

export const META_KEY_VAULT = 'vault:v1'
export const META_KEY_PASSKEY = 'passkey:v1'
const VERIFIER_SECRET = 'MYEYES_VAULT_VERIFIER_V1'

export async function getVaultMeta(): Promise<VaultMeta | undefined> {
  return getMeta<VaultMeta>(META_KEY_VAULT)
}

export async function getPasskeyWrap(): Promise<PasskeyWrapMeta | undefined> {
  return getMeta<PasskeyWrapMeta>(META_KEY_PASSKEY)
}

export async function vaultStatus(): Promise<'setup' | 'locked'> {
  const meta = await getVaultMeta()
  return meta ? 'locked' : 'setup'
}

/** Wraps raw VDK bytes with the given key encryption key. */
export async function wrapVdk(kek: CryptoKey, rawVdk: Uint8Array): Promise<SealedBytes> {
  return sealBytes(rawVdk, kek, AAD.wrappedVdk(VAULT_VERSION))
}

/** Returns raw VDK bytes — caller MUST wipe them after importing they no longer need them. */
export async function unwrapVdk(kek: CryptoKey, wrapped: SealedBytes): Promise<Uint8Array> {
  const raw = await openBytes(wrapped, kek, AAD.wrappedVdk(VAULT_VERSION))
  if (raw.length !== 32) {
    wipe(raw)
    throw new Error('Invalid vault key')
  }
  return raw
}

/** Creates a session from raw VDK and immediately zeroizes the raw buffer. */
export async function sessionFromRawVdk(rawVdk: Uint8Array): Promise<VaultSession> {
  try {
    return { key: await importAesKey(rawVdk) }
  } finally {
    wipe(rawVdk)
  }
}

export async function setupVault(masterPassword: string): Promise<VaultSession> {
  if (masterPassword.length < 8) throw new Error('Master password must be at least 8 characters')
  const existing = await getVaultMeta()
  if (existing) throw new Error('Vault already exists')

  const salt = toBase64(randomBytes(16))
  const kek = await deriveKek(masterPassword, salt, KDF_ITERATIONS)
  const rawVdk = randomBytes(32)
  try {
    const wrappedVdk = await wrapVdk(kek, rawVdk)
    const verifier = await sealText(
      VERIFIER_SECRET,
      kek,
      AAD.verifier(VAULT_VERSION),
    )
    const meta: VaultMeta = {
      version: VAULT_VERSION,
      kdf: { salt, iterations: KDF_ITERATIONS },
      wrappedVdk,
      verifier,
    }
    await setMeta(META_KEY_VAULT, meta)
    return await sessionFromRawVdk(rawVdk)
  } finally {
    wipe(rawVdk)
  }
}

export async function unlockWithPassword(masterPassword: string): Promise<VaultSession> {
  const meta = await getVaultMeta()
  if (!meta) throw new Error('No vault found on this device')

  const kek = await deriveKek(
    masterPassword,
    meta.kdf.salt,
    meta.kdf.iterations || KDF_ITERATIONS,
  )
  try {
    const check = await openText(meta.verifier, kek, AAD.verifier(meta.version))
    if (check !== VERIFIER_SECRET) throw new Error('Invalid master password')
    const rawVdk = await unwrapVdk(kek, meta.wrappedVdk)
    return await sessionFromRawVdk(rawVdk)
  } catch {
    throw new Error('Incorrect master password')
  }
}

/** Used by master-password change & passkey registration after confirming current password. */
export async function unwrapVdkWithPassword(
  masterPassword: string,
): Promise<{ rawVdk: Uint8Array; meta: VaultMeta }> {
  const meta = await getVaultMeta()
  if (!meta) throw new Error('No vault found on this device')
  const kek = await deriveKek(
    masterPassword,
    meta.kdf.salt,
    meta.kdf.iterations || KDF_ITERATIONS,
  )
  try {
    const check = await openText(meta.verifier, kek, AAD.verifier(meta.version))
    if (check !== VERIFIER_SECRET) throw new Error('Incorrect master password')
    const rawVdk = await unwrapVdk(kek, meta.wrappedVdk)
    return { rawVdk, meta }
  } catch {
    throw new Error('Incorrect master password')
  }
}

export async function changeMasterPassword(
  currentPassword: string,
  newPassword: string,
): Promise<void> {
  if (newPassword.length < 8) throw new Error('New master password must be at least 8 characters')
  const { rawVdk } = await unwrapVdkWithPassword(currentPassword)
  try {
    const salt = toBase64(randomBytes(16))
    const newKek = await deriveKek(newPassword, salt, KDF_ITERATIONS)
    const wrappedVdk = await wrapVdk(newKek, rawVdk)
    const verifier = await sealText(VERIFIER_SECRET, newKek, AAD.verifier(VAULT_VERSION))
    const meta: VaultMeta = {
      version: VAULT_VERSION,
      kdf: { salt, iterations: KDF_ITERATIONS },
      wrappedVdk,
      verifier,
    }
    await setMeta(META_KEY_VAULT, meta)
  } finally {
    wipe(rawVdk)
  }
}

export async function savePasskeyWrap(wrap: PasskeyWrapMeta): Promise<void> {
  await setMeta(META_KEY_PASSKEY, wrap)
}

export async function removePasskeyWrap(): Promise<void> {
  await deleteMeta(META_KEY_PASSKEY)
}

export async function encryptRecord(
  record: VaultRecord,
  session: VaultSession,
): Promise<StoredRecord> {
  const plaintext = JSON.stringify(record)
  const sealed = await sealText(plaintext, session.key, AAD.record(VAULT_VERSION, record.id))
  return { id: record.id, sealed }
}

function isNoteImage(value: unknown): boolean {
  if (!value || typeof value !== 'object') return false
  const image = value as Record<string, unknown>
  return (
    typeof image.id === 'string' &&
    image.id.length > 0 &&
    typeof image.dataUrl === 'string' &&
    /^data:image\/(?:png|jpe?g|webp);base64,[A-Za-z0-9+/=]+$/.test(image.dataUrl) &&
    typeof image.width === 'number' &&
    Number.isFinite(image.width) &&
    image.width >= 0 &&
    typeof image.height === 'number' &&
    Number.isFinite(image.height) &&
    image.height >= 0 &&
    typeof image.createdAt === 'number' &&
    Number.isFinite(image.createdAt)
  )
}

export function isVaultRecord(value: unknown): value is VaultRecord {
  if (!value || typeof value !== 'object') return false
  const r = value as Record<string, unknown>
  if (typeof r.id !== 'string' || !r.id) return false
  if (typeof r.createdAt !== 'number' || typeof r.updatedAt !== 'number') return false
  switch (r.kind) {
    case 'password':
      return typeof r.name === 'string' && typeof r.password === 'string'
    case 'note':
      if (typeof r.title !== 'string' || typeof r.content !== 'string') return false
      if (r.richContent !== undefined && typeof r.richContent !== 'string') return false
      if (r.images !== undefined && (!Array.isArray(r.images) || !r.images.every(isNoteImage))) {
        return false
      }
      return true
    case 'checklist':
      return typeof r.name === 'string'
    case 'task':
      return typeof r.title === 'string' && typeof r.completed === 'boolean'
    default:
      return false
  }
}

export async function decryptStoredRecord(
  stored: StoredRecord,
  session: VaultSession,
): Promise<VaultRecord | null> {
  try {
    const json = await openText(stored.sealed, session.key, AAD.record(VAULT_VERSION, stored.id))
    const parsed: unknown = JSON.parse(json)
    if (!isVaultRecord(parsed) || parsed.id !== stored.id) return null
    return parsed
  } catch {
    return null
  }
}

export async function listRecords(session: VaultSession): Promise<VaultRecord[]> {
  const stored = await getAllRecords()
  const results = await Promise.all(stored.map((s) => decryptStoredRecord(s, session)))
  return results.filter((r): r is VaultRecord => r !== null)
}

export async function putVaultRecord(record: VaultRecord, session: VaultSession): Promise<void> {
  await putRecord(await encryptRecord(record, session))
}

export async function removeVaultRecord(id: string): Promise<void> {
  await deleteRecord(id)
}

export async function importRecords(records: VaultRecord[], session: VaultSession): Promise<void> {
  const encrypted = await Promise.all(records.map((r) => encryptRecord(r, session)))
  await replaceAllRecords(encrypted)
}

/** Used by backup module to rebuild stored records from decrypted plaintext. */
export async function sealRecordList(
  records: VaultRecord[],
  session: VaultSession,
): Promise<StoredRecord[]> {
  return Promise.all(records.map((r) => encryptRecord(r, session)))
}

