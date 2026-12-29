const UPPER = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'
const LOWER = 'abcdefghijklmnopqrstuvwxyz'
const NUMBERS = '0123456789'
const SYMBOLS = '!@#$%^&*()-_=+[]{};:,.?/'

export interface GeneratorOptions {
  length: number
  uppercase: boolean
  lowercase: boolean
  numbers: boolean
  symbols: boolean
}

export const DEFAULT_GENERATOR_OPTIONS: GeneratorOptions = {
  length: 20,
  uppercase: true,
  lowercase: true,
  numbers: true,
  symbols: true,
}

/** Rejection sampling over 32-bit CSRNG values — avoids modulo bias. */
function secureRandomInt(max: number): number {
  if (max <= 0 || max > 0x100000000) throw new Error('Invalid random range')
  const limit = Math.floor(0x100000000 / max) * max
  const buf = new Uint32Array(1)
  let value: number
  do {
    crypto.getRandomValues(buf)
    value = buf[0]
  } while (value >= limit)
  return value % max
}

export function generatePassword(options: GeneratorOptions): string {
  const sets: string[] = []
  if (options.uppercase) sets.push(UPPER)
  if (options.lowercase) sets.push(LOWER)
  if (options.numbers) sets.push(NUMBERS)
  if (options.symbols) sets.push(SYMBOLS)
  if (sets.length === 0) throw new Error('Select at least one character type')

  const length = Math.min(128, Math.max(4, Math.round(options.length)))
  const all = sets.join('')
  const chars: string[] = []

  // Guarantee at least one character from every selected set.
  for (const set of sets) chars.push(set[secureRandomInt(set.length)])
  for (let i = chars.length; i < length; i++) {
    chars.push(all[secureRandomInt(all.length)])
  }

  // Cryptographically secure Fisher-Yates shuffle.
  for (let i = chars.length - 1; i > 0; i--) {
    const j = secureRandomInt(i + 1)
    const tmp = chars[i]
    chars[i] = chars[j]
    chars[j] = tmp
  }
  return chars.join('')
}

export interface PasswordStrength {
  score: 0 | 1 | 2 | 3 | 4
  label: 'Very weak' | 'Weak' | 'Fair' | 'Strong' | 'Excellent'
  entropyBits: number
}

export function estimatePasswordStrength(password: string): PasswordStrength {
  if (!password) {
    return { score: 0, label: 'Very weak', entropyBits: 0 }
  }
  let pool = 0
  if (/[a-z]/.test(password)) pool += 26
  if (/[A-Z]/.test(password)) pool += 26
  if (/[0-9]/.test(password)) pool += 10
  if (/[^a-zA-Z0-9]/.test(password)) pool += 32
  // Penalize common low-entropy patterns slightly
  const unique = new Set(password).size
  const entropyBits = Math.round(
    password.length * Math.log2(Math.max(pool, 2)) * Math.min(1, unique / Math.max(6, password.length * 0.5)),
  )
  let score: PasswordStrength['score'] = 0
  if (entropyBits >= 100) score = 4
  else if (entropyBits >= 72) score = 3
  else if (entropyBits >= 50) score = 2
  else if (entropyBits >= 28) score = 1
  const labels: PasswordStrength['label'][] = [
    'Very weak',
    'Weak',
    'Fair',
    'Strong',
    'Excellent',
  ]
  return { score, label: labels[score], entropyBits }
}
