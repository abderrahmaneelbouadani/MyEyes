/**
 * Core cryptography for MyEyes — Web Crypto API only, no external libraries.
 *
 * Key hierarchy:
 *   Master Password + unique salt --PBKDF2-HMAC-SHA256 (310,000 iters)--> KEK (AES-256-GCM)
 *   Random 256-bit Vault Data Key (VDK) --encrypted by KEK--> wrappedVdk (stored)
 *   Each record / backup payload --encrypted by VDK--> AES-256-GCM + fresh 96-bit IV
 *
 * The Master Password is never stored. KEK and VDK CryptoKeys are non-extractable.
 */

export const KDF_ITERATIONS = 310_000
export const KDF_HASH = 'SHA-256'
export const VAULT_VERSION = 1

/** Uint8Array backed by a non-shared ArrayBuffer, as required by Web Crypto typings. */
export type Bytes = Uint8Array<ArrayBuffer>

export interface SealedBytes {
  iv: string // base64, 12 bytes
  ciphertext: string // base64, includes 16-byte GCM auth tag
}

export function asBytes(input: Uint8Array): Bytes {
  if (input.buffer instanceof ArrayBuffer) {
    return new Uint8Array(input.buffer, input.byteOffset, input.byteLength)
  }
  const copy: Bytes = new Uint8Array(input.byteLength)
  copy.set(input)
  return copy
}

export function randomBytes(length: number): Bytes {
  const bytes: Bytes = new Uint8Array(length)
  crypto.getRandomValues(bytes)
  return bytes
}

export function toBase64(bytes: Uint8Array): string {
  let binary = ''
  const chunk = 0x8000
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk))
  }
  return btoa(binary)
}

export function fromBase64(value: string): Bytes {
  const binary = atob(value)
  const bytes: Bytes = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i)
  return bytes
}

export function utf8Encode(text: string): Bytes {
  return asBytes(new TextEncoder().encode(text))
}

export function utf8Decode(bytes: Uint8Array): string {
  return new TextDecoder('utf-8', { fatal: true }).decode(asBytes(bytes))
}

/** Best-effort wiping of sensitive byte buffers from JS memory. */
export function wipe(bytes: Uint8Array | null | undefined): void {
  if (bytes) bytes.fill(0)
}

export async function deriveKek(
  password: string,
  saltB64: string,
  iterations = KDF_ITERATIONS,
): Promise<CryptoKey> {
  const baseKey = await crypto.subtle.importKey('raw', utf8Encode(password), 'PBKDF2', false, [
    'deriveBits',
  ])
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt: fromBase64(saltB64), iterations, hash: KDF_HASH },
    baseKey,
    256,
  )
  const raw = new Uint8Array(bits)
  try {
    return await importAesKey(raw)
  } finally {
    wipe(raw)
  }
}

export async function importAesKey(raw: Uint8Array): Promise<CryptoKey> {
  return crypto.subtle.importKey('raw', asBytes(raw), { name: 'AES-GCM' }, false, [
    'encrypt',
    'decrypt',
  ])
}

/** Derive an AES-256-GCM key from WebAuthn PRF output via HKDF-SHA256. */
export async function derivePrfKey(
  prfOutput: Uint8Array,
  salt: Uint8Array,
  info: string,
): Promise<CryptoKey> {
  const baseKey = await crypto.subtle.importKey('raw', asBytes(prfOutput), 'HKDF', false, [
    'deriveBits',
  ])
  const bits = await crypto.subtle.deriveBits(
    { name: 'HKDF', hash: 'SHA-256', salt: asBytes(salt), info: utf8Encode(info) },
    baseKey,
    256,
  )
  const raw = new Uint8Array(bits)
  try {
    return await importAesKey(raw)
  } finally {
    wipe(raw)
  }
}

export async function sealBytes(
  plaintext: Uint8Array,
  key: CryptoKey,
  aad?: string,
): Promise<SealedBytes> {
  const iv = randomBytes(12)
  const params: AesGcmParams = {
    name: 'AES-GCM',
    iv,
    tagLength: 128,
  }
  if (aad) params.additionalData = utf8Encode(aad)
  const encrypted = await crypto.subtle.encrypt(params, key, asBytes(plaintext))
  return { iv: toBase64(iv), ciphertext: toBase64(new Uint8Array(encrypted)) }
}

export async function openBytes(
  sealed: SealedBytes,
  key: CryptoKey,
  aad?: string,
): Promise<Bytes> {
  const params: AesGcmParams = {
    name: 'AES-GCM',
    iv: fromBase64(sealed.iv),
    tagLength: 128,
  }
  if (aad) params.additionalData = utf8Encode(aad)
  const decrypted = await crypto.subtle.decrypt(params, key, fromBase64(sealed.ciphertext))
  return new Uint8Array(decrypted)
}

export async function sealText(
  text: string,
  key: CryptoKey,
  aad?: string,
): Promise<SealedBytes> {
  return sealBytes(utf8Encode(text), key, aad)
}

export async function openText(
  sealed: SealedBytes,
  key: CryptoKey,
  aad?: string,
): Promise<string> {
  return utf8Decode(await openBytes(sealed, key, aad))
}

export async function sha256Hex(data: string | Uint8Array): Promise<string> {
  const bytes = typeof data === 'string' ? utf8Encode(data) : asBytes(data)
  const digest = await crypto.subtle.digest('SHA-256', bytes)
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('')
}

export const AAD = {
  verifier: (v: number) => `myeyes:v${v}:verifier`,
  wrappedVdk: (v: number) => `myeyes:v${v}:wrapped-vdk`,
  record: (v: number, id: string) => `myeyes:v${v}:record:${id}`,
  passkey: (v: number, credentialId: string) => `myeyes:v${v}:passkey:${credentialId}`,
  backupVerifier: (v: number) => `myeyes:v${v}:backup-verifier`,
  backupVdk: (v: number) => `myeyes:v${v}:backup-vdk`,
  backupPayload: (v: number, checksum: string) => `myeyes:v${v}:backup-payload:${checksum}`,
} as const
