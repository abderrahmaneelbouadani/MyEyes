import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import type { VaultRecord } from '../types'
import { clearClipboardNow } from '../lib/clipboard'
import { clearAllData as clearDb, getStorageInfo, type StorageInfo } from '../lib/db'
import { disablePasskey, registerPasskey, unlockWithPasskey } from '../lib/passkey'
import {
  AUTO_LOCK_OPTIONS,
  getAutoLockMinutes,
  getClipboardAutoClear,
  saveAutoLockMinutes,
  saveClipboardAutoClear,
  type AutoLockMinutes,
} from '../lib/settings'
import {
  changeMasterPassword,
  getPasskeyWrap,
  listRecords,
  putVaultRecord,
  removeVaultRecord,
  setupVault,
  unlockWithPassword,
  vaultStatus,
  type VaultSession,
} from '../lib/vault'
import {
  createBackup,
  importBackupIntoCurrentVault,
  restoreVaultFromBackup,
} from '../lib/backup'

export type VaultStatus = 'loading' | 'setup' | 'locked' | 'unlocked'

interface VaultContextValue {
  status: VaultStatus
  records: VaultRecord[]
  passkeyEnabled: boolean
  autoLockMinutes: AutoLockMinutes
  clipboardAutoClear: boolean
  setup: (masterPassword: string) => Promise<void>
  unlockPassword: (masterPassword: string) => Promise<void>
  unlockPasskey: () => Promise<void>
  lock: () => void
  changeMasterPassword: (current: string, next: string) => Promise<void>
  enablePasskey: (masterPassword: string) => Promise<void>
  disablePasskey: () => Promise<void>
  saveRecord: (record: VaultRecord) => Promise<void>
  deleteVaultRecord: (id: string) => Promise<void>
  exportBackup: (masterPassword: string, backupPassphrase: string) => Promise<string>
  importBackup: (text: string, passphrase: string) => Promise<number>
  restoreBackup: (text: string, passphrase: string, newMasterPassword: string) => Promise<void>
  clearAllLocalData: () => Promise<void>
  setAutoLockMinutes: (minutes: AutoLockMinutes) => void
  setClipboardAutoClear: (enabled: boolean) => void
  getStorageInfo: () => Promise<StorageInfo>
  noteActivity: () => void
}

const VaultContext = createContext<VaultContextValue | null>(null)

export function VaultProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<VaultStatus>('loading')
  const [records, setRecords] = useState<VaultRecord[]>([])
  const [passkeyEnabled, setPasskeyEnabled] = useState(false)
  const [autoLockMinutes, setAutoLockState] = useState<AutoLockMinutes>(() =>
    getAutoLockMinutes(),
  )
  const [clipboardAutoClear, setClipboardState] = useState(() => getClipboardAutoClear())

  const sessionRef = useRef<VaultSession | null>(null)
  const idleTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const lastActivityRef = useRef(0)
  const autoLockRef = useRef(autoLockMinutes)
  const statusRef = useRef(status)

  useEffect(() => {
    statusRef.current = status
  }, [status])

  useEffect(() => {
    autoLockRef.current = autoLockMinutes
  }, [autoLockMinutes])

  const clearIdleTimer = useCallback(() => {
    if (idleTimerRef.current !== null) {
      clearTimeout(idleTimerRef.current)
      idleTimerRef.current = null
    }
  }, [])

  const lock = useCallback(() => {
    clearIdleTimer()
    sessionRef.current = null
    // Dropping state releases all decrypted plaintext from application memory.
    setRecords([])
    clearClipboardNow()
    statusRef.current = 'locked'
    setStatus('locked')
  }, [clearIdleTimer])

  /**
   * Schedule auto-lock based on wall-clock time since the last interaction.
   * Timers are suspended while an iOS app is in the background, so computing
   * the remaining time on resume ensures the configured duration is respected
   * (rather than locking instantly on app switch or resetting the timer).
   */
  const scheduleAutoLock = useCallback(() => {
    clearIdleTimer()
    const minutes = autoLockRef.current
    if (statusRef.current !== 'unlocked' || minutes <= 0 || !AUTO_LOCK_OPTIONS.includes(minutes)) {
      return
    }
    const remaining = minutes * 60_000 - (Date.now() - lastActivityRef.current)
    if (remaining <= 0) {
      lock()
      return
    }
    idleTimerRef.current = setTimeout(lock, remaining)
  }, [clearIdleTimer, lock])

  const noteActivity = useCallback(() => {
    if (statusRef.current !== 'unlocked') return
    const now = Date.now()
    if (now - lastActivityRef.current < 750) return
    lastActivityRef.current = now
    scheduleAutoLock()
  }, [scheduleAutoLock])

  const activate = useCallback(
    async (session: VaultSession) => {
      sessionRef.current = session
      const loaded = await listRecords(session)
      setRecords(loaded)
      lastActivityRef.current = Date.now()
      statusRef.current = 'unlocked'
      setStatus('unlocked')
      scheduleAutoLock()
    },
    [scheduleAutoLock],
  )

  useEffect(() => {
    let active = true
    void (async () => {
      try {
        const initial = await vaultStatus()
        const passkey = initial === 'locked' ? await getPasskeyWrap() : undefined
        if (active) {
          setPasskeyEnabled(Boolean(passkey))
          setStatus(initial)
        }
      } catch {
        if (active) setStatus('setup')
      }
    })()
    return () => {
      active = false
      clearIdleTimer()
    }
  }, [clearIdleTimer])

  useEffect(() => {
    if (status !== 'unlocked') return
    const onActivity = () => noteActivity()
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') {
        // Leave the vault, passkey prompt, and Face ID flow intact. Clear the
        // frozen timer; elapsed time is measured from lastActivityRef on resume.
        clearIdleTimer()
      } else {
        noteActivity()
        scheduleAutoLock()
      }
    }

    window.addEventListener('pointerdown', onActivity, { passive: true })
    window.addEventListener('keydown', onActivity)
    window.addEventListener('touchstart', onActivity, { passive: true })
    window.addEventListener('scroll', onActivity, { passive: true })
    document.addEventListener('visibilitychange', onVisibility)

    return () => {
      window.removeEventListener('pointerdown', onActivity)
      window.removeEventListener('keydown', onActivity)
      window.removeEventListener('touchstart', onActivity)
      window.removeEventListener('scroll', onActivity)
      document.removeEventListener('visibilitychange', onVisibility)
    }
  }, [status, clearIdleTimer, noteActivity, scheduleAutoLock])

  const requireSession = useCallback((): VaultSession => {
    if (!sessionRef.current) throw new Error('Vault is locked')
    return sessionRef.current
  }, [])

  const setup = useCallback(
    async (password: string) => {
      const session = await setupVault(password)
      await activate(session)
    },
    [activate],
  )

  const unlockPassword = useCallback(
    async (password: string) => {
      const session = await unlockWithPassword(password)
      await activate(session)
    },
    [activate],
  )

  const unlockPasskey = useCallback(async () => {
    const session = await unlockWithPasskey()
    await activate(session)
  }, [activate])

  const changeMaster = useCallback(async (current: string, next: string) => {
    await changeMasterPassword(current, next)
  }, [])

  const enablePasskey = useCallback(async (password: string) => {
    await registerPasskey(password)
    setPasskeyEnabled(true)
  }, [])

  const removePasskey = useCallback(async () => {
    await disablePasskey()
    setPasskeyEnabled(false)
  }, [])

  const saveRecord = useCallback(
    async (record: VaultRecord) => {
      const session = requireSession()
      await putVaultRecord(record, session)
      setRecords((prev) => {
        const idx = prev.findIndex((r) => r.id === record.id)
        if (idx === -1) return [record, ...prev]
        const next = prev.slice()
        next[idx] = record
        return next
      })
    },
    [requireSession],
  )

  const deleteVaultRecord = useCallback(async (id: string) => {
    requireSession()
    await removeVaultRecord(id)
    setRecords((prev) => prev.filter((r) => r.id !== id))
  }, [requireSession])

  const exportBackup = useCallback(
    async (masterPassword: string, backupPassphrase: string) => {
      return createBackup({
        masterPassword,
        backupPassphrase,
        session: requireSession(),
      })
    },
    [requireSession],
  )

  const importBackup = useCallback(
    async (text: string, passphrase: string) => {
      const session = requireSession()
      const count = await importBackupIntoCurrentVault(text, passphrase, session)
      const loaded = await listRecords(session)
      setRecords(loaded)
      return count
    },
    [requireSession],
  )

  const restoreBackup = useCallback(
    async (text: string, passphrase: string, newMasterPassword: string) => {
      const session = await restoreVaultFromBackup(text, passphrase, newMasterPassword)
      await activate(session)
    },
    [activate],
  )

  const clearAllLocalData = useCallback(async () => {
    lock()
    await clearDb()
    sessionRef.current = null
    setRecords([])
    setPasskeyEnabled(false)
    setStatus('setup')
  }, [lock])

  const setAutoLockMinutes = useCallback(
    (minutes: AutoLockMinutes) => {
      setAutoLockState(minutes)
      saveAutoLockMinutes(minutes)
      autoLockRef.current = minutes
      lastActivityRef.current = Date.now()
      scheduleAutoLock()
    },
    [scheduleAutoLock],
  )

  const setClipboardAutoClear = useCallback((enabled: boolean) => {
    setClipboardState(enabled)
    saveClipboardAutoClear(enabled)
  }, [])

  return (
    <VaultContext.Provider
      value={{
        status,
        records,
        passkeyEnabled,
        autoLockMinutes,
        clipboardAutoClear,
        setup,
        unlockPassword,
        unlockPasskey,
        lock,
        changeMasterPassword: changeMaster,
        enablePasskey,
        disablePasskey: removePasskey,
        saveRecord,
        deleteVaultRecord,
        exportBackup,
        importBackup,
        restoreBackup,
        clearAllLocalData,
        setAutoLockMinutes,
        setClipboardAutoClear,
        getStorageInfo,
        noteActivity,
      }}
    >
      {children}
    </VaultContext.Provider>
  )
}

export function useVault(): VaultContextValue {
  const ctx = useContext(VaultContext)
  if (!ctx) throw new Error('useVault must be used inside VaultProvider')
  return ctx
}
