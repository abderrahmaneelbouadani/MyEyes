import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it } from 'vitest'
import {
  AAD,
  KDF_ITERATIONS,
  deriveKek,
  openBytes,
  openText,
  randomBytes,
  sealBytes,
  sealText,
  toBase64,
} from './crypto'
import {
  clearAllData,
  getAllMeta,
  getAllRecords,
  getStorageInfo,
  resetDbConnection,
} from './db'
import {
  changeMasterPassword,
  getVaultMeta,
  isVaultRecord,
  listRecords,
  putVaultRecord,
  removeVaultRecord,
  setupVault,
  unlockWithPassword,
  unwrapVdkWithPassword,
  wrapVdk,
  type VaultSession,
} from './vault'
import {
  createBackup,
  importBackupIntoCurrentVault,
  openBackup,
  parseBackup,
  restoreVaultFromBackup,
  verifyBackupIntegrity,
} from './backup'
import { generatePassword } from './generator'
import type { Checklist, Note, PasswordEntry, Task } from '../types'

const MASTER = 'Correct Horse Battery Staple 42!'

function sampleRecords(): Array<PasswordEntry | Note | Checklist | Task> {
  const now = Date.now()
  return [
    {
      id: 'pw-1',
      kind: 'password',
      name: 'Example Bank',
      url: 'https://bank.example.com',
      username: 'alice',
      email: 'alice@example.com',
      password: 'SuperSecret!123',
      category: 'Banking',
      notes: 'Recovery phrase: blue whale',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'note-1',
      kind: 'note',
      title: 'Passport number',
      content: 'X1234567 — keep private',
      category: 'Important',
      pinned: true,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'list-1',
      kind: 'checklist',
      name: 'Daily',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'task-1',
      kind: 'task',
      title: 'Renew passport',
      checklistId: 'list-1',
      dueDate: '2026-12-31',
      priority: 'high',
      completed: false,
      completedAt: null,
      createdAt: now,
      updatedAt: now,
    },
  ]
}

beforeEach(async () => {
  await resetDbConnection()
  await clearAllData()
})

describe('crypto primitives', () => {
  it('seals with fresh IVs and binds AAD', async () => {
    const key = await deriveKek('passphrase', toBase64(randomBytes(16)), 2000)
    const a = await sealText('hello', key, 'ctx-a')
    const b = await sealText('hello', key, 'ctx-a')
    expect(a.iv).not.toBe(b.iv)
    expect(a.ciphertext).not.toBe(b.ciphertext)
    expect(await openText(a, key, 'ctx-a')).toBe('hello')
    await expect(openText(a, key, 'ctx-b')).rejects.toThrow()
  })
})

describe('vault setup and authentication', () => {
  it('never stores the master password and requires the correct one to unlock', async () => {
    const session = await setupVault(MASTER)
    expect(session.key.extractable).toBe(false)

    const meta = await getVaultMeta()
    expect(meta).toBeDefined()
    expect(meta!.kdf.iterations).toBe(KDF_ITERATIONS)
    expect(meta!.kdf.salt).toBeTruthy()

    const rawDb = JSON.stringify(await getAllMeta())
    expect(rawDb).not.toContain(MASTER)
    expect(rawDb).not.toContain('SuperSecret')

    await expect(unlockWithPassword('wrong password')).rejects.toThrow('Incorrect master password')
    const reopened = await unlockWithPassword(MASTER)
    expect(reopened.key.extractable).toBe(false)
  })

  it('uses a unique salt for each vault setup', async () => {
    const first = await getVaultMeta().catch(() => undefined)
    expect(first).toBeUndefined()
    await setupVault(MASTER)
    const salt1 = (await getVaultMeta())!.kdf.salt
    await clearAllData()
    await setupVault('Another Master Password 99')
    const salt2 = (await getVaultMeta())!.kdf.salt
    expect(salt1).not.toBe(salt2)
  })
})

describe('encrypted CRUD', () => {
  it('persists all record kinds encrypted and decrypts them intact', async () => {
    const session = await setupVault(MASTER)
    for (const r of sampleRecords()) {
      await putVaultRecord(r, session)
    }
    const decrypted = await listRecords(session)
    expect(decrypted).toHaveLength(4)
    expect(decrypted.find((r) => r.id === 'pw-1')).toMatchObject({ password: 'SuperSecret!123' })
    expect(decrypted.find((r) => r.id === 'note-1')).toMatchObject({ pinned: true })

    // Raw IndexedDB must not leak plaintext or record type metadata.
    const raw = JSON.stringify(await getAllRecords())
    expect(raw).not.toContain('SuperSecret!123')
    expect(raw).not.toContain('Passport number')
    expect(raw).not.toContain('Example Bank')
    expect(raw).not.toContain('"kind":"password"')

    const info = await getStorageInfo()
    expect(info.recordCount).toBe(4)
    expect(info.encryptedBytes).toBeGreaterThan(0)
  })

  it('updates and deletes records', async () => {
    const session = await setupVault(MASTER)
    const entry = sampleRecords()[0] as PasswordEntry
    await putVaultRecord(entry, session)
    await putVaultRecord({ ...entry, password: 'NewPassword!99' }, session)
    expect((await listRecords(session))[0]).toMatchObject({ password: 'NewPassword!99' })
    await removeVaultRecord(entry.id)
    expect(await listRecords(session)).toHaveLength(0)
  })

  it('preserves records and passkey key wrapping when changing master password', async () => {
    const session: VaultSession = await setupVault(MASTER)
    await putVaultRecord(sampleRecords()[0], session)

    // Simulate a passkey-wrapped VDK that must remain valid after a master password change.
    const { rawVdk } = await unwrapVdkWithPassword(MASTER)
    const prfKey = await deriveKek('simulated-prf-material', toBase64(randomBytes(16)), 2000)
    const wrapped = await wrapVdk(prfKey, rawVdk)
    rawVdk.fill(0)

    await changeMasterPassword(MASTER, 'A Brand New Master Password 7')

    await expect(unlockWithPassword(MASTER)).rejects.toThrow()
    const newSession = await unlockWithPassword('A Brand New Master Password 7')
    expect(await listRecords(newSession)).toHaveLength(1)

    const recoveredRaw = await openBytes(wrapped, prfKey, AAD.wrappedVdk(1))
    expect(recoveredRaw).toHaveLength(32)
    recoveredRaw.fill(0)
  })
})

describe('note record validation', () => {
  const baseNote: Note = {
    id: 'note-rich',
    kind: 'note',
    title: 'Trip plan',
    content: 'Day 1',
    category: 'Personal',
    pinned: false,
    createdAt: 1,
    updatedAt: 2,
  }

  it('accepts legacy notes with only plain text', () => {
    expect(isVaultRecord(baseNote)).toBe(true)
  })

  it('accepts sanitized rich text and embedded image data URLs', () => {
    expect(
      isVaultRecord({
        ...baseNote,
        richContent: '<h2>Day 1</h2><div><u>Pack light</u></div>',
        images: [
          {
            id: 'img-1',
            dataUrl: 'data:image/webp;base64,UklGRh4AAABXRUJQ',
            width: 640,
            height: 420,
            createdAt: 3,
          },
        ],
      }),
    ).toBe(true)
  })

  it('rejects malformed rich content, external image URLs, and missing images', () => {
    expect(isVaultRecord({ ...baseNote, richContent: 42 })).toBe(false)
    expect(isVaultRecord({ ...baseNote, images: 'not-an-array' })).toBe(false)
    expect(
      isVaultRecord({
        ...baseNote,
        images: [
          {
            id: 'img-remote',
            dataUrl: 'https://example.com/tracker.jpg',
            width: 10,
            height: 10,
            createdAt: 3,
          },
        ],
      }),
    ).toBe(false)
    expect(
      isVaultRecord({
        ...baseNote,
        images: [
          {
            id: '',
            dataUrl: 'data:image/png;base64,AAAA',
            width: 10,
            height: 10,
            createdAt: 3,
          },
        ],
      }),
    ).toBe(false)
    expect(
      isVaultRecord({
        ...baseNote,
        images: [
          {
            dataUrl: 'data:image/png;base64,AAAA',
            width: 10,
            height: 10,
            createdAt: 3,
          },
        ],
      }),
    ).toBe(false)
  })
})

describe('encrypted backup and recovery', () => {
  it('round-trips rich notes with encrypted photos and keeps legacy notes compatible', async () => {
    const session = await setupVault(MASTER)
    const now = Date.now()
    const richNote: Note = {
      id: 'note-rich',
      kind: 'note',
      title: 'Trip plan',
      content: 'Day 1 · Pack light',
      richContent: '<h2>Day 1</h2><div><strong>Pack</strong> <u>light</u></div>',
      images: [
        {
          id: 'img-1',
          dataUrl: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAAB',
          width: 1,
          height: 1,
          createdAt: now,
        },
      ],
      category: 'Personal',
      pinned: true,
      createdAt: now,
      updatedAt: now,
    }
    const legacyNote: Note = {
      id: 'note-legacy',
      kind: 'note',
      title: 'Legacy note',
      content: 'Plain text from an older version',
      category: 'Work',
      pinned: false,
      createdAt: now - 1000,
      updatedAt: now - 1000,
    }
    await putVaultRecord(richNote, session)
    await putVaultRecord(legacyNote, session)

    const backupText = await createBackup({
      masterPassword: MASTER,
      backupPassphrase: 'Backup Passphrase 2026!',
      session,
    })
    expect(backupText).not.toContain('Trip plan')
    expect(backupText).not.toContain('data:image/png')

    await clearAllData()
    const restored = await restoreVaultFromBackup(
      backupText,
      'Backup Passphrase 2026!',
      'Fresh Device Master Password',
    )
    const restoredNotes = await listRecords(restored)
    expect(restoredNotes).toHaveLength(2)
    expect(restoredNotes.find((r) => r.id === 'note-rich')).toEqual(richNote)
    expect(restoredNotes.find((r) => r.id === 'note-legacy')).toEqual(legacyNote)
  })


  it('exports, verifies, imports, and restores from backup with integrity checks', async () => {
    const session = await setupVault(MASTER)
    for (const r of sampleRecords()) await putVaultRecord(r, session)

    const backupText = await createBackup({
      masterPassword: MASTER,
      backupPassphrase: 'Backup Passphrase 2026!',
      session,
    })
    expect(backupText).not.toContain('SuperSecret!123')
    expect(backupText).not.toContain('Passport number')

    const backup = parseBackup(backupText)
    await expect(verifyBackupIntegrity(backup)).resolves.toBeUndefined()
    await expect(openBackup(backup, 'wrong passphrase')).rejects.toThrow()

    // Tamper detection
    const tampered = parseBackup(
      JSON.stringify({
        ...backup,
        payload: {
          ...backup.payload,
          ciphertext: backup.payload.ciphertext.slice(0, -4) + 'AAAA',
        },
      }),
    )
    await expect(verifyBackupIntegrity(tampered)).rejects.toThrow('integrity')

    // Import into current vault
    await clearAllData()
    const restoredSession = await setupVault('Different Local Master')
    const count = await importBackupIntoCurrentVault(
      backupText,
      'Backup Passphrase 2026!',
      restoredSession,
    )
    expect(count).toBe(4)
    expect(await listRecords(restoredSession)).toHaveLength(4)

    // Full disaster recovery on a fresh device with a brand new master password
    await clearAllData()
    const recovered = await restoreVaultFromBackup(
      backupText,
      'Backup Passphrase 2026!',
      'Fresh Device Master Password',
    )
    expect(await listRecords(recovered)).toHaveLength(4)
    const unlocked = await unlockWithPassword('Fresh Device Master Password')
    expect(await listRecords(unlocked)).toHaveLength(4)
    expect((await listRecords(unlocked)).find((r) => r.id === 'pw-1')).toMatchObject({
      password: 'SuperSecret!123',
    })
  })
})

describe('password generator', () => {
  it('honors length and character sets with CSPRNG', () => {
    const opts = {
      length: 24,
      uppercase: true,
      lowercase: true,
      numbers: true,
      symbols: true,
    }
    const a = generatePassword(opts)
    const b = generatePassword(opts)
    expect(a).toHaveLength(24)
    expect(a).not.toBe(b)
    expect(a).toMatch(/[A-Z]/)
    expect(a).toMatch(/[a-z]/)
    expect(a).toMatch(/[0-9]/)
    expect(a).toMatch(/[^A-Za-z0-9]/)

    const digitsOnly = generatePassword({
      length: 12,
      uppercase: false,
      lowercase: false,
      numbers: true,
      symbols: false,
    })
    expect(digitsOnly).toMatch(/^\d{12}$/)
    expect(() =>
      generatePassword({ length: 12, uppercase: false, lowercase: false, numbers: false, symbols: false }),
    ).toThrow()
  })
})

describe('sealBytes helper', () => {
  it('round-trips binary data', async () => {
    const key = await deriveKek('k', toBase64(randomBytes(16)), 2000)
    const data = randomBytes(64)
    const sealed = await sealBytes(data, key)
    const opened = await openBytes(sealed, key)
    expect(opened).toEqual(data)
  })
})
