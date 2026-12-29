import {
  AAD,
  KDF_ITERATIONS,
  VAULT_VERSION,
  deriveKek,
  openBytes,
  openText,
  randomBytes,
  sealBytes,
  sealText,
  sha256Hex,
  toBase64,
  wipe,
  type SealedBytes,
} from './crypto'
import { setMeta } from './db'
import {
  META_KEY_VAULT,
  getVaultMeta,
  importRecords,
  isVaultRecord,
  listRecords,
  sessionFromRawVdk,
  unwrapVdk,
  unwrapVdkWithPassword,
  wrapVdk,
  type VaultMeta,
  type VaultSession,
} from './vault'
import type { VaultRecord } from '../types'

export const BACKUP_FORMAT = 'myeyes-encrypted-backup' as const
export const BACKUP_VERSION = 1 as const

export interface EncryptedBackup {
  format: typeof BACKUP_FORMAT
  version: typeof BACKUP_VERSION
  createdAt: string
  kdf: { salt: string; iterations: number }
  verifier: SealedBytes
  wrappedVdk: SealedBytes
  payload: SealedBytes
  checksum: string
}

const BACKUP_VERIFIER = 'MYEYES_BACKUP_VERIFIER_V1'

function isSealed(value: unknown): value is SealedBytes {
  if (!value || typeof value !== 'object') return false
  const s = value as Record<string, unknown>
  return typeof s.iv === 'string' && typeof s.ciphertext === 'string'
}

export function parseBackup(text: string): EncryptedBackup {
  let parsed: unknown
  try {
    parsed = JSON.parse(text)
  } catch {
    throw new Error('Backup file is not valid JSON')
  }
  if (!parsed || typeof parsed !== 'object') throw new Error('Invalid backup file')
  const b = parsed as Record<string, unknown>
  if (b.format !== BACKUP_FORMAT) throw new Error('This is not a MyEyes encrypted backup')
  if (b.version !== BACKUP_VERSION) throw new Error('Unsupported backup version')
  if (typeof b.createdAt !== 'string') throw new Error('Backup is missing a creation date')
  const kdf = b.kdf as Record<string, unknown> | undefined
  if (!kdf || typeof kdf.salt !== 'string' || typeof kdf.iterations !== 'number') {
    throw new Error('Backup KDF metadata is invalid')
  }
  if (
    !isSealed(b.verifier) ||
    !isSealed(b.wrappedVdk) ||
    !isSealed(b.payload) ||
    typeof b.checksum !== 'string'
  ) {
    throw new Error('Backup structure is incomplete')
  }
  return parsed as EncryptedBackup
}

function canonicalEnvelope(b: Omit<EncryptedBackup, 'checksum'>): string {
  return [
    b.format,
    b.version,
    b.createdAt,
    b.kdf.salt,
    b.kdf.iterations,
    b.verifier.iv,
    b.verifier.ciphertext,
    b.wrappedVdk.iv,
    b.wrappedVdk.ciphertext,
    b.payload.iv,
    b.payload.ciphertext,
  ].join('|')
}

function payloadAad(
  b: Pick<EncryptedBackup, 'kdf' | 'verifier' | 'wrappedVdk'>,
): string {
  return AAD.backupPayload(
    BACKUP_VERSION,
    `${b.kdf.salt}|${b.verifier.ciphertext}|${b.wrappedVdk.ciphertext}`,
  )
}

/** Verifies SHA-256 integrity checksum before any decryption is attempted. */
export async function verifyBackupIntegrity(backup: EncryptedBackup): Promise<void> {
  const expected = await sha256Hex(canonicalEnvelope(backup))
  if (expected !== backup.checksum) {
    throw new Error('Backup integrity check failed — the file was modified or is corrupted')
  }
}

export async function createBackup(options: {
  masterPassword: string
  backupPassphrase: string
  session: VaultSession
}): Promise<string> {
  const { masterPassword, backupPassphrase, session } = options
  const { rawVdk } = await unwrapVdkWithPassword(masterPassword)
  try {
    const records = await listRecords(session)
    const salt = toBase64(randomBytes(16))
    const kek = await deriveKek(backupPassphrase, salt, KDF_ITERATIONS)

    const verifier = await sealText(BACKUP_VERIFIER, kek, AAD.backupVerifier(BACKUP_VERSION))
    const wrappedVdk = await wrapVdk(kek, rawVdk)
    const body = JSON.stringify({
      vaultVersion: VAULT_VERSION,
      exportedAt: new Date().toISOString(),
      records,
    })
    const payload = await sealBytes(
      new TextEncoder().encode(body),
      kek,
      payloadAad({ kdf: { salt, iterations: KDF_ITERATIONS }, verifier, wrappedVdk }),
    )
    const envelope: Omit<EncryptedBackup, 'checksum'> = {
      format: BACKUP_FORMAT,
      version: BACKUP_VERSION,
      createdAt: new Date().toISOString(),
      kdf: { salt, iterations: KDF_ITERATIONS },
      verifier,
      wrappedVdk,
      payload,
    }
    const checksum = await sha256Hex(canonicalEnvelope(envelope))
    return JSON.stringify({ ...envelope, checksum }, null, 2)
  } finally {
    wipe(rawVdk)
  }
}

/** Decrypts and fully validates a backup. Caller MUST wipe returned rawVdk. */
export async function openBackup(
  backup: EncryptedBackup,
  backupPassphrase: string,
): Promise<{ rawVdk: Uint8Array; records: VaultRecord[] }> {
  await verifyBackupIntegrity(backup)
  const kek = await deriveKek(
    backupPassphrase,
    backup.kdf.salt,
    backup.kdf.iterations || KDF_ITERATIONS,
  )
  let rawVdk: Uint8Array | null = null
  try {
    const verifierText = await openText(
      backup.verifier,
      kek,
      AAD.backupVerifier(BACKUP_VERSION),
    )
    if (verifierText !== BACKUP_VERIFIER) {
      throw new Error('Incorrect backup passphrase')
    }
    rawVdk = await unwrapVdk(kek, backup.wrappedVdk)
    const aad = payloadAad(backup)
    const payloadBytes = await openBytes(backup.payload, kek, aad)
    const parsed: unknown = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(payloadBytes))
    if (!parsed || typeof parsed !== 'object') throw new Error('Backup payload is invalid')
    const list = (parsed as { records?: unknown }).records
    if (!Array.isArray(list) || !list.every(isVaultRecord)) {
      throw new Error('Backup contains invalid records')
    }
    return { rawVdk, records: list }
  } catch (err) {
    if (rawVdk) wipe(rawVdk)
    if (err instanceof Error && err.message === 'Incorrect backup passphrase') throw err
    throw new Error('Could not decrypt backup — check your backup passphrase')
  }
}

/** Imports a verified backup into the current vault, keeping current master password & passkey. */
export async function importBackupIntoCurrentVault(
  text: string,
  backupPassphrase: string,
  session: VaultSession,
): Promise<number> {
  const backup = parseBackup(text)
  await verifyBackupIntegrity(backup)
  const { rawVdk, records } = await openBackup(backup, backupPassphrase)
  wipe(rawVdk)
  await importRecords(records, session)
  return records.length
}

/**
 * Full disaster recovery on a fresh device: unwraps the VDK from the backup and
 * re-wraps that same VDK under a new Master Password, then restores all records.
 */
export async function restoreVaultFromBackup(
  text: string,
  backupPassphrase: string,
  newMasterPassword: string,
): Promise<VaultSession> {
  if (newMasterPassword.length < 8) {
    throw new Error('Master password must be at least 8 characters')
  }
  if (await getVaultMeta()) {
    throw new Error('A vault already exists — clear data before restoring a new vault')
  }
  const backup = parseBackup(text)
  const { rawVdk, records } = await openBackup(backup, backupPassphrase)
  try {
    const salt = toBase64(randomBytes(16))
    const kek = await deriveKek(newMasterPassword, salt, KDF_ITERATIONS)
    const wrappedVdk = await wrapVdk(kek, rawVdk)
    const verifier = await sealText(
      'MYEYES_VAULT_VERIFIER_V1',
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
    const session = await sessionFromRawVdk(rawVdk)
    await importRecords(records, session)
    return session
  } finally {
    wipe(rawVdk)
  }
}
