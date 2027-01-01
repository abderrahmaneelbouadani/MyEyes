import {
  AAD,
  VAULT_VERSION,
  derivePrfKey,
  fromBase64,
  openBytes,
  randomBytes,
  sealBytes,
  toBase64,
} from './crypto'
import { getPasskeyWrap, removePasskeyWrap, savePasskeyWrap, sessionFromRawVdk, unwrapVdkWithPassword, type VaultSession } from './vault'

/**
 * Passkey / Face ID unlock using the WebAuthn PRF extension.
 *
 * A passkey alone only proves device presence; it does NOT contain the vault key.
 * With PRF (Pseudo-Random Function), the platform authenticator returns 32 bytes of
 * deterministic secret key material for a fixed salt. We derive a Passkey KEK via
 * HKDF-SHA256 and use it to encrypt the Vault Data Key (VDK).
 *
 * If a browser does not return PRF output, registration is refused — we never
 * create a fake "Face ID unlock" that merely toggles a flag.
 */

interface PrfExtensionResults {
  prf?: { results?: { first?: ArrayBuffer } }
}

export interface CapabilityReport {
  secureContext: boolean
  webAuthn: boolean
  platformAuthenticator: boolean | null
  prfApiDetected: boolean
  rpId: string
  validRpId: boolean
}

export class PrfUnsupportedError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'PrfUnsupportedError'
  }
}

function rpId(): string {
  return typeof location !== 'undefined' ? location.hostname : ''
}

function validRpId(host: string): boolean {
  return Boolean(host) && (host === 'localhost' || !/^\d+\.\d+\.\d+\.\d+$/.test(host))
}

export async function getCapabilityReport(): Promise<CapabilityReport> {
  const secureContext = typeof window !== 'undefined' ? window.isSecureContext : false
  const webAuthn =
    typeof window !== 'undefined' &&
    typeof PublicKeyCredential !== 'undefined' &&
    typeof navigator !== 'undefined' &&
    typeof navigator.credentials?.create === 'function'

  let platformAuthenticator: boolean | null = null
  if (webAuthn && PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable) {
    try {
      platformAuthenticator =
        await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable()
    } catch {
      platformAuthenticator = null
    }
  }

  let prfApiDetected = false
  const caps = (PublicKeyCredential as unknown as {
    getClientCapabilities?: () => Promise<Record<string, unknown>>
  }).getClientCapabilities
  if (typeof caps === 'function') {
    try {
      const result = await caps.call(PublicKeyCredential)
      prfApiDetected = Boolean(result?.prf)
    } catch {
      prfApiDetected = false
    }
  }

  const host = rpId()
  return {
    secureContext,
    webAuthn,
    platformAuthenticator,
    prfApiDetected,
    rpId: host,
    validRpId: validRpId(host),
  }
}

export async function isPasskeyAvailable(): Promise<boolean> {
  const cap = await getCapabilityReport()
  return cap.secureContext && cap.webAuthn && cap.platformAuthenticator === true && cap.validRpId
}

export async function registerPasskey(masterPassword: string): Promise<string> {
  const cap = await getCapabilityReport()
  if (!cap.secureContext) {
    throw new PrfUnsupportedError('Passkeys require a secure (HTTPS) connection.')
  }
  if (!cap.webAuthn || cap.platformAuthenticator === false) {
    throw new PrfUnsupportedError('This device or browser does not support platform passkeys.')
  }
  if (!cap.validRpId) {
    throw new PrfUnsupportedError(
      'Passkeys cannot be registered on a raw IP address. Use an HTTPS domain (such as GitHub Pages) or localhost.',
    )
  }

  const { rawVdk } = await unwrapVdkWithPassword(masterPassword)
  try {
    const challenge = randomBytes(32)
    const userId = randomBytes(16)
    const prfSalt = randomBytes(32)
    const extensions = { prf: { eval: { first: prfSalt } } }

    const creationOptions = {
      challenge,
      rp: { name: 'MyEyes', id: cap.rpId },
      user: { id: userId, name: 'myeyes-vault', displayName: 'MyEyes Vault' },
      pubKeyCredParams: [
        { type: 'public-key', alg: -7 },
        { type: 'public-key', alg: -257 },
      ],
      authenticatorSelection: {
        authenticatorAttachment: 'platform',
        residentKey: 'required',
        userVerification: 'required',
      },
      timeout: 60_000,
      attestation: 'none',
      extensions,
    } as unknown as PublicKeyCredentialCreationOptions

    const credential = (await navigator.credentials.create({
      publicKey: creationOptions,
    })) as PublicKeyCredential | null

    if (!credential) throw new Error('Passkey registration was cancelled')

    const extResults = credential.getClientExtensionResults() as PrfExtensionResults
    const prfOutput = extResults.prf?.results?.first
    if (!prfOutput || prfOutput.byteLength !== 32) {
      throw new PrfUnsupportedError(
        'This device/browser did not return WebAuthn PRF key material. Face ID unlock cannot securely protect your vault key here. Use your Master Password instead.',
      )
    }

    const credentialId = toBase64(new Uint8Array(credential.rawId))
    const prfKey = await derivePrfKey(
      new Uint8Array(prfOutput),
      prfSalt,
      `myeyes:v${VAULT_VERSION}:passkey:${credentialId}`,
    )
    const wrappedVdk = await sealBytes(
      rawVdk,
      prfKey,
      AAD.passkey(VAULT_VERSION, credentialId),
    )
    await savePasskeyWrap({
      credentialId,
      prfSalt: toBase64(prfSalt),
      wrappedVdk,
      createdAt: Date.now(),
    })
    return credentialId
  } finally {
    rawVdk.fill(0)
  }
}

let passkeyUnlockArmedUntil = 0

/** Arm unlock only for a direct Face ID button press. */
export function armPasskeyUnlock(): void {
  passkeyUnlockArmedUntil = Date.now() + 15_000
}

export async function unlockWithPasskey(): Promise<VaultSession> {
  if (Date.now() > passkeyUnlockArmedUntil) {
    throw new Error('Tap Use Face ID to unlock with a passkey')
  }
  passkeyUnlockArmedUntil = 0
  const wrap = await getPasskeyWrap()
  if (!wrap) throw new Error('No passkey is configured for this vault')

  const cap = await getCapabilityReport()
  if (!cap.secureContext || !cap.webAuthn || !cap.validRpId) {
    throw new Error('Passkey unlock is unavailable in this context; use your Master Password')
  }

  const challenge = randomBytes(32)
  const prfSalt = fromBase64(wrap.prfSalt)
  const requestOptions = {
    challenge,
    rpId: cap.rpId,
    allowCredentials: [
      { id: fromBase64(wrap.credentialId), type: 'public-key' },
    ],
    userVerification: 'required',
    timeout: 60_000,
    extensions: { prf: { eval: { first: prfSalt } } },
  } as unknown as PublicKeyCredentialRequestOptions

  const assertion = (await navigator.credentials.get({
    publicKey: requestOptions,
  })) as PublicKeyCredential | null

  if (!assertion) throw new Error('Passkey authentication was cancelled')
  const assertionId = toBase64(new Uint8Array(assertion.rawId))
  if (assertionId !== wrap.credentialId) {
    throw new Error('Unexpected passkey used')
  }

  const extResults = assertion.getClientExtensionResults() as PrfExtensionResults
  const prfOutput = extResults.prf?.results?.first
  if (!prfOutput || prfOutput.byteLength !== 32) {
    throw new Error('This browser did not return PRF key material; use your Master Password')
  }

  const prfKey = await derivePrfKey(
    new Uint8Array(prfOutput),
    prfSalt,
    `myeyes:v${VAULT_VERSION}:passkey:${wrap.credentialId}`,
  )
  const rawVdk = await openBytes(
    wrap.wrappedVdk,
    prfKey,
    AAD.passkey(VAULT_VERSION, wrap.credentialId),
  )
  return sessionFromRawVdk(rawVdk)
}

export async function disablePasskey(): Promise<void> {
  await removePasskeyWrap()
}
