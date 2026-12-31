import { useCallback, useEffect, useRef, useState, type ChangeEvent, type FormEvent, type ReactNode } from 'react'
import { useVault } from '../context/VaultContext'
import { useTheme } from '../context/ThemeContext'
import { useToast } from '../context/ToastContext'
import { openBackup, parseBackup, verifyBackupIntegrity } from '../lib/backup'
import { formatBytes, todayISO } from '../lib/format'
import { getCapabilityReport, type CapabilityReport } from '../lib/passkey'
import { AUTO_LOCK_OPTIONS, type AutoLockMinutes } from '../lib/settings'
import { KDF_ITERATIONS } from '../lib/crypto'
import type { StorageInfo } from '../lib/db'
import { Header } from '../components/Header'
import { Sheet } from '../components/Sheet'
import { ConfirmDialog } from '../components/ConfirmDialog'
import { NavBack, ProgressBar, SettingsRowLink, SwitchButton } from '../components/Rows'
import { TrustFooter } from '../components/TrustFooter'
import { useScreenMotion } from '../components/motion'
import {
  BrandEyeIcon,
  CheckIcon,
  ChevronRightIcon,
  CircleAlertIcon,
  CircleCheckIcon,
  DownloadIcon,
  FaceIdIcon,
  HandIcon,
  HardDriveIcon,
  InfoIcon,
  KeyIcon,
  LogoutIcon,
  MoonIcon,
  RefreshIcon,
  ShieldIcon,
  SunIcon,
  TimerIcon,
  TrashIcon,
  UploadIcon,
  WarningIcon,
} from '../components/Icons'

const APP_VERSION = '1.0.1'
const BUILD_TAG = '2026-12-30b'

type SubPage = 'appearance' | 'privacy' | 'backup' | 'storage' | 'about'

const AUTO_LOCK_LABEL: Record<AutoLockMinutes, string> = {
  0: 'Never',
  1: '1 min',
  2: '2 min',
  5: '5 min',
  10: '10 min',
  15: '15 min',
  30: '30 min',
}

function SettingsIconRow({
  icon,
  title,
  value,
  danger = false,
  onClick,
  action,
}: {
  icon: ReactNode
  title: string
  value?: string
  danger?: boolean
  onClick?: () => void
  action?: ReactNode
}) {
  const inner = (
    <>
      <span className="glyph" style={danger ? { background: 'none', color: 'inherit' } : undefined}>
        {icon}
      </span>
      <span className="grow">{title}</span>
      {value && <span className="val">{value}</span>}
      {action}
      <ChevronRightIcon size={18} className="chev" />
    </>
  )
  return onClick ? (
    <button className={`li${danger ? ' danger' : ''}`} type="button" onClick={onClick}>
      {inner}
    </button>
  ) : (
    <div className={`li${danger ? ' danger' : ''}`}>{inner}</div>
  )
}

export function SettingsScreen() {
  const {
    lock,
    passkeyEnabled,
    enablePasskey,
    disablePasskey,
    changeMasterPassword,
    autoLockMinutes,
    setAutoLockMinutes,
    clipboardAutoClear,
    setClipboardAutoClear,
    exportBackup,
    importBackup,
    clearAllLocalData,
    getStorageInfo,
  } = useVault()
  const { theme, setTheme } = useTheme()
  const { notify } = useToast()

  const [subPage, setSubPage] = useState<SubPage | null>(null)
  const screenRef = useScreenMotion({
    route: subPage ? `settings:${subPage}` : 'settings:root',
    depth: subPage ? 1 : 0,
  })
  const [cap, setCap] = useState<CapabilityReport | null>(null)
  const [storage, setStorage] = useState<StorageInfo | null>(null)
  const [lastBackup, setLastBackup] = useState<string | null>(null)
  const [backupError, setBackupError] = useState('')

  // Master password change
  const [changeOpen, setChangeOpen] = useState(false)
  const [currentPwd, setCurrentPwd] = useState('')
  const [nextPwd, setNextPwd] = useState('')
  const [confirmPwd, setConfirmPwd] = useState('')
  const [changeError, setChangeError] = useState('')
  const [changeBusy, setChangeBusy] = useState(false)

  // Passkey setup
  const [passkeyOpen, setPasskeyOpen] = useState(false)
  const [passkeyPwd, setPasskeyPwd] = useState('')
  const [passkeyError, setPasskeyError] = useState('')
  const [passkeyBusy, setPasskeyBusy] = useState(false)
  const [disablePasskeyConfirm, setDisablePasskeyConfirm] = useState(false)

  // Auto lock sheet
  const [autoLockOpen, setAutoLockOpen] = useState(false)

  // Export backup
  const [exportOpen, setExportOpen] = useState(false)
  const [exportMaster, setExportMaster] = useState('')
  const [exportPass, setExportPass] = useState('')
  const [exportConfirm, setExportConfirm] = useState('')
  const [exportError, setExportError] = useState('')
  const [exportBusy, setExportBusy] = useState(false)

  // Import backup
  const [importOpen, setImportOpen] = useState(false)
  const [importText, setImportText] = useState('')
  const [importName, setImportName] = useState('')
  const [importPass, setImportPass] = useState('')
  const [importError, setImportError] = useState('')
  const [importReady, setImportReady] = useState(false)
  const [importConfirm, setImportConfirm] = useState(false)
  const [importBusy, setImportBusy] = useState(false)
  const importFileRef = useRef<HTMLInputElement>(null)

  const [clearDataConfirm, setClearDataConfirm] = useState(false)

  const refresh = useCallback(async () => {
    try {
      setStorage(await getStorageInfo())
    } catch {
      setStorage(null)
    }
    setCap(await getCapabilityReport())
  }, [getStorageInfo])

  useEffect(() => {
    void refresh()
  }, [refresh])

  const handleChangePassword = async (e: FormEvent) => {
    e.preventDefault()
    setChangeError('')
    if (nextPwd.length < 8) {
      setChangeError('New Master Password must be at least 8 characters')
      return
    }
    if (nextPwd !== confirmPwd) {
      setChangeError('New passwords do not match')
      return
    }
    setChangeBusy(true)
    try {
      await changeMasterPassword(currentPwd, nextPwd)
      setChangeOpen(false)
      setCurrentPwd('')
      setNextPwd('')
      setConfirmPwd('')
      notify('Master Password changed · passkey remains valid', 'success')
    } catch (err) {
      setChangeError(err instanceof Error ? err.message : 'Could not change Master Password')
    } finally {
      setChangeBusy(false)
    }
  }

  const handleEnablePasskey = async (e: FormEvent) => {
    e.preventDefault()
    setPasskeyError('')
    setPasskeyBusy(true)
    try {
      await enablePasskey(passkeyPwd)
      setPasskeyOpen(false)
      setPasskeyPwd('')
      await refresh()
      notify('Passkey registered for this device', 'success')
    } catch (err) {
      setPasskeyError(err instanceof Error ? err.message : 'Passkey setup failed')
    } finally {
      setPasskeyBusy(false)
    }
  }

  const handleDisablePasskey = async () => {
    try {
      await disablePasskey()
      setDisablePasskeyConfirm(false)
      await refresh()
      notify('Passkey removed', 'success')
    } catch {
      notify('Could not remove passkey', 'error')
    }
  }

  const handleExport = async (e: FormEvent) => {
    e.preventDefault()
    setExportError('')
    setBackupError('')
    const passphrase = exportPass || exportMaster
    if (exportPass !== exportConfirm) {
      setExportError('Backup passphrase confirmation does not match')
      return
    }
    if (passphrase.length < 8) {
      setExportError('Backup passphrase must be at least 8 characters')
      return
    }
    setExportBusy(true)
    try {
      const json = await exportBackup(exportMaster, passphrase)
      const blob = new Blob([json], { type: 'application/json' })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `myeyes-backup-${todayISO()}.myeyes-backup.json`
      document.body.appendChild(a)
      a.click()
      document.body.removeChild(a)
      setTimeout(() => URL.revokeObjectURL(url), 10_000)
      setExportOpen(false)
      setExportMaster('')
      setExportPass('')
      setExportConfirm('')
      setLastBackup('Today')
      notify('Encrypted backup downloaded', 'success')
    } catch (err) {
      setExportError(err instanceof Error ? err.message : 'Could not create backup')
    } finally {
      setExportBusy(false)
    }
  }

  const handleImportFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    setImportError('')
    setImportReady(false)
    setImportName(file.name)
    setImportText(await file.text())
  }

  const verifyImport = async () => {
    setImportError('')
    setBackupError('')
    if (!importText) {
      setImportError('Choose a backup file first')
      return
    }
    if (!importPass) {
      setImportError('Enter the backup passphrase')
      return
    }
    setImportBusy(true)
    try {
      const parsed = parseBackup(importText)
      await verifyBackupIntegrity(parsed)
      // Full passphrase + decryption verification before asking to replace data.
      const { rawVdk, records } = await openBackup(parsed, importPass)
      rawVdk.fill(0)
      setImportReady(true)
      notify(`Integrity verified · ${records.length} records ready to import`, 'success')
    } catch (err) {
      setImportError(err instanceof Error ? err.message : 'Backup verification failed')
      setBackupError('That file could not be read. It may be damaged or not a MyEyes backup. Your current data was not changed.')
      setImportReady(false)
    } finally {
      setImportBusy(false)
    }
  }

  const handleImport = async () => {
    setImportBusy(true)
    try {
      const count = await importBackup(importText, importPass)
      setImportConfirm(false)
      setImportOpen(false)
      setImportText('')
      setImportName('')
      setImportPass('')
      setImportReady(false)
      await refresh()
      notify(`Restored ${count} encrypted records`, 'success')
    } catch (err) {
      setImportError(err instanceof Error ? err.message : 'Import failed')
    } finally {
      setImportBusy(false)
    }
  }

  const handleClearData = async () => {
    await clearAllLocalData()
    setClearDataConfirm(false)
    notify('All local data removed', 'success')
  }

  const passkeySupported = cap?.secureContext && cap.webAuthn && cap.platformAuthenticator === true && cap.validRpId

  const pageTitle: Record<SubPage, string> = {
    appearance: 'Appearance',
    privacy: 'Privacy',
    backup: 'Backup',
    storage: 'Storage',
    about: 'About',
  }

  return (
    <div className="screen" ref={screenRef}>
      {subPage ? (
        <Header left={<NavBack label="Settings" onClick={() => setSubPage(null)} />} />
      ) : null}
      <main className="scroll">
        {!subPage ? (
          <>
            <h1 className="lt" style={{ paddingTop: 12 }}>Settings</h1>

            <div className="label">Appearance</div>
            <div className="group icons">
              <SettingsIconRow
                icon={theme === 'dark' ? <MoonIcon size={17} /> : <SunIcon size={17} />}
                title="Appearance"
                value={theme === 'dark' ? 'Dark' : 'Light'}
                onClick={() => setSubPage('appearance')}
              />
            </div>

            <div className="label">Security</div>
            <div className="group icons">
              <SettingsIconRow
                icon={<KeyIcon size={17} />}
                title="Master Password"
                value="Change"
                onClick={() => setChangeOpen(true)}
              />
              <div className="li">
                <span className="glyph"><FaceIdIcon size={17} /></span>
                <span className="grow">Face ID / Passkey</span>
                {passkeyEnabled ? (
                  <SwitchButton
                    checked
                    label="Disable passkey"
                    onChange={() => setDisablePasskeyConfirm(true)}
                  />
                ) : (
                  <button
                    className={`tbtn strong`}
                    type="button"
                    onClick={() => setPasskeyOpen(true)}
                  >
                    {passkeySupported ? 'Set up' : 'Unavailable'}
                  </button>
                )}
              </div>
              <SettingsIconRow
                icon={<TimerIcon size={17} />}
                title="Automatic lock"
                value={AUTO_LOCK_LABEL[autoLockMinutes] || `${autoLockMinutes} min`}
                onClick={() => setAutoLockOpen(true)}
              />
              <SettingsIconRow
                icon={<HandIcon size={17} />}
                title="Privacy"
                onClick={() => setSubPage('privacy')}
              />
              <SettingsIconRow
                icon={<LogoutIcon size={17} />}
                title="Lock now"
                value="Lock"
                onClick={lock}
              />
            </div>

            <div className="label">Data</div>
            <div className="group icons">
              <SettingsIconRow
                icon={<DownloadIcon size={17} />}
                title="Backup and restore"
                onClick={() => setSubPage('backup')}
              />
              <SettingsIconRow
                icon={<HardDriveIcon size={17} />}
                title="Storage"
                value="On this device"
                onClick={() => setSubPage('storage')}
              />
            </div>

            <div className="label">About</div>
            <div className="group icons">
              <SettingsIconRow
                icon={<InfoIcon size={17} />}
                title="About MyEyes"
                value={APP_VERSION}
                onClick={() => setSubPage('about')}
              />
            </div>

            <div className="group icons" style={{ marginTop: 24 }}>
              <SettingsRowLink
                icon={<TrashIcon size={17} />}
                title="Clear application data"
                danger
                onClick={() => setClearDataConfirm(true)}
              />
            </div>

            <div className="banner ok" style={{ marginTop: 24 }}>
              <ShieldIcon size={20} />
              <span>
                <strong>Encrypted on this device</strong> · AES-256-GCM. Your credentials never
                leave your vault or touch a server.
              </span>
            </div>
            <TrustFooter />
          </>
        ) : (
          <>
            <h1 className="lt" style={{ marginBottom: 8 }}>{pageTitle[subPage]}</h1>

            {subPage === 'appearance' && (
              <>
                <div className="group icons">
                  {([
                    ['dark', <MoonIcon size={17} />, 'Dark mode'],
                    ['light', <SunIcon size={17} />, 'Light mode'],
                  ] as const).map(([k, icon, label]) => (
                    <button
                      key={k}
                      className="li"
                      type="button"
                      role="radio"
                      aria-checked={theme === k}
                      onClick={() => setTheme(k)}
                    >
                      <span className="glyph">{icon}</span>
                      <span className="grow">{label}</span>
                      <span className="acc" style={{ width: 20 }}>
                        {theme === k && <CheckIcon size={20} />}
                      </span>
                    </button>
                  ))}
                </div>
                <p className="cap" style={{ margin: '8px 16px' }}>
                  The change applies immediately to every screen.
                </p>
              </>
            )}

            {subPage === 'privacy' && (
              <>
                <div className="group plain">
                  <div className="li">
                    <span className="grow">
                      <span style={{ display: 'block' }}>Clear clipboard automatically</span>
                      <span className="cap">20 seconds after copying a secret</span>
                    </span>
                    <SwitchButton
                      checked={clipboardAutoClear}
                      label="Clear clipboard automatically"
                      onChange={() => setClipboardAutoClear(!clipboardAutoClear)}
                    />
                  </div>
                  <div className="li">
                    <span className="grow">
                      <span style={{ display: 'block' }}>Passkey / Face ID</span>
                      <span className="cap">
                        {passkeyEnabled
                          ? 'Enabled via WebAuthn PRF key wrapping'
                          : passkeySupported
                            ? 'Available on this device'
                            : 'Not supported on this device/browser'}
                      </span>
                    </span>
                    {passkeyEnabled ? (
                      <button
                        className="btn btn--secondary btn--sm"
                        type="button"
                        onClick={() => setDisablePasskeyConfirm(true)}
                      >
                        Disable
                      </button>
                    ) : (
                      <button
                        className={`btn btn--sm ${passkeySupported ? 'btn--primary' : 'btn--secondary'}`}
                        type="button"
                        onClick={() => setPasskeyOpen(true)}
                      >
                        Set up
                      </button>
                    )}
                  </div>
                </div>
                <div className="banner warn">
                  <WarningIcon size={20} />
                  <span>
                    On iOS Safari, automatic clipboard clearing cannot be guaranteed — the browser
                    may require a new user gesture or permission before overwriting the clipboard.
                    Face ID / Passkey unlock only activates if your authenticator supports the
                    WebAuthn PRF extension; otherwise your Master Password remains required.
                  </span>
                </div>
              </>
            )}

            {subPage === 'backup' && (
              <>
                <p className="sub">An encrypted backup is one file protected by a password you choose.</p>
                <div className="group plain" style={{ marginTop: 16 }}>
                  <div className="li">
                    <span className="grow">Last backup</span>
                    <span className="val">{lastBackup ?? 'Never'}</span>
                  </div>
                </div>
                {lastBackup && (
                  <div className="banner ok">
                    <CircleCheckIcon size={20} />
                    <span>Backup created. Keep the file somewhere safe, away from this phone.</span>
                  </div>
                )}
                {backupError && (
                  <div className="banner bad-c" role="alert">
                    <CircleAlertIcon size={20} />
                    <span>{backupError}</span>
                  </div>
                )}
                <div className="stack" style={{ marginTop: 16 }}>
                  <button className="btn btn--primary" type="button" onClick={() => setExportOpen(true)}>
                    <DownloadIcon size={20} /> Create encrypted backup
                  </button>
                  <button className="btn btn--secondary" type="button" onClick={() => setImportOpen(true)}>
                    <UploadIcon size={20} /> Restore backup
                  </button>
                </div>
              </>
            )}

            {subPage === 'storage' && (
              <>
                <div className="group progress-card">
                  <div className="row">
                    <span style={{ fontWeight: 600 }}>On this device</span>
                    <span className="cap">
                      {storage ? formatBytes(storage.encryptedBytes) : 'Loading…'}
                    </span>
                  </div>
                  <ProgressBar
                    percent={
                      storage?.quota
                        ? Math.min(100, Math.round(((storage.usage ?? 0) / storage.quota) * 100))
                        : 12
                    }
                  />
                </div>
                <div className="group plain" style={{ marginTop: 16 }}>
                  <div className="li">
                    <span className="grow">Encrypted records</span>
                    <span className="val">{storage ? `${storage.recordCount} items` : '—'}</span>
                  </div>
                  <div className="li">
                    <span className="grow">Browser storage used</span>
                    <span className="val">
                      {storage?.quota != null
                        ? `${formatBytes(storage.usage ?? 0)} / ${formatBytes(storage.quota)}`
                        : '—'}
                    </span>
                  </div>
                  <div className="li">
                    <span className="grow">Key derivation</span>
                    <span className="val">PBKDF2-SHA256 · {KDF_ITERATIONS.toLocaleString()}</span>
                  </div>
                </div>
                <p className="cap" style={{ margin: '8px 16px' }}>
                  Data stays in this browser on this device. Keep a backup.
                </p>
              </>
            )}

            {subPage === 'about' && (
              <>
                <div className="center" style={{ padding: 24 }}>
                  <span className="mark" style={{ width: 88, height: 88 }}>
                    <BrandEyeIcon size={88} />
                  </span>
                  <h2 className="t2" style={{ marginTop: 12 }}>MyEyes</h2>
                  <p className="sub">Version {APP_VERSION} · build {BUILD_TAG}</p>
                </div>
                <div className="group plain">
                  <div className="li"><span className="grow">Encryption</span><span className="val">AES-256-GCM</span></div>
                  <div className="li"><span className="grow">Made for</span><span className="val">iPhone</span></div>
                  <div className="li"><span className="grow">Offline</span><span className="val">Works locally</span></div>
                </div>
                <button
                  className="btn btn--secondary"
                  style={{ marginTop: 24 }}
                  type="button"
                  onClick={() => {
                    if (!navigator.onLine) {
                      notify('You are offline — connect to check for updates', 'warning')
                      return
                    }
                    navigator.serviceWorker?.getRegistration().then((reg) => reg?.update()).catch(() => {})
                    notify('Checking for updates…')
                    setTimeout(() => window.location.reload(), 600)
                  }}
                >
                  <RefreshIcon size={20} /> Check for updates
                </button>
              </>
            )}
          </>
        )}
      </main>

      {/* Sticky-header sheets keep Save / Export / Restore above the iOS keyboard. */}
      <Sheet
        open={changeOpen}
        onClose={() => setChangeOpen(false)}
        title="Change password"
        action={
          <button
            className="tbtn strong"
            type="submit"
            form="change-pwd-form"
            disabled={changeBusy}
          >
            {changeBusy ? 'Saving…' : 'Save'}
          </button>
        }
      >
        <form id="change-pwd-form" className="form" onSubmit={(e) => void handleChangePassword(e)}>
          <div className="field">
            <label htmlFor="cur-pwd">Current Master Password</label>
            <div className="input">
              <input id="cur-pwd" type="password" value={currentPwd}
                onChange={(e) => setCurrentPwd(e.target.value)} autoComplete="current-password" required />
            </div>
          </div>
          <div className="field">
            <label htmlFor="new-pwd">New Master Password</label>
            <div className="input">
              <input id="new-pwd" type="password" value={nextPwd}
                onChange={(e) => setNextPwd(e.target.value)} autoComplete="new-password" minLength={8} required />
            </div>
          </div>
          <div className="field">
            <label htmlFor="conf-pwd">Confirm new password</label>
            <div className="input">
              <input id="conf-pwd" type="password" value={confirmPwd}
                onChange={(e) => setConfirmPwd(e.target.value)} autoComplete="new-password" minLength={8} required />
            </div>
          </div>
          {changeError && (
            <div className="err" role="alert">
              <CircleAlertIcon size={16} />
              <span>{changeError}</span>
            </div>
          )}
          <button className="btn btn--primary" style={{ marginTop: 24 }} type="submit" disabled={changeBusy}>
            {changeBusy ? 'Updating…' : 'Change password'}
          </button>
        </form>
      </Sheet>

      <Sheet
        open={passkeyOpen}
        onClose={() => setPasskeyOpen(false)}
        title="Set up Passkey / Face ID"
        action={
          <button
            className="tbtn strong"
            type="submit"
            form="passkey-form"
            disabled={passkeyBusy}
          >
            {passkeyBusy ? '…' : 'Register'}
          </button>
        }
      >
        <div className="banner ok">
          <ShieldIcon size={20} />
          <span>
            <strong>How this protects your vault</strong> A passkey alone does not unlock encryption.
            With PRF support, your device generates secret key bytes used to encrypt the Vault Data
            Key. If PRF is unavailable, setup is refused and your Master Password remains required.
          </span>
        </div>
        <form id="passkey-form" className="form" onSubmit={(e) => void handleEnablePasskey(e)}>
          <div className="field">
            <label htmlFor="passkey-master">Confirm Master Password</label>
            <div className="input">
              <input id="passkey-master" type="password" value={passkeyPwd}
                onChange={(e) => setPasskeyPwd(e.target.value)} autoComplete="current-password" required />
            </div>
          </div>
          {cap && (
            <div className="capability-list">
              <div><span>Secure context (HTTPS)</span><strong>{cap.secureContext ? 'Yes' : 'No'}</strong></div>
              <div><span>Platform authenticator</span><strong>{cap.platformAuthenticator === true ? 'Yes' : 'Not detected'}</strong></div>
              <div><span>Valid RP ID</span><strong>{cap.validRpId ? cap.rpId : 'No'}</strong></div>
              <div><span>PRF capability hint</span><strong>{cap.prfApiDetected ? 'Yes' : 'Not reported'}</strong></div>
            </div>
          )}
          {passkeyError && (
            <div className="err" role="alert">
              <CircleAlertIcon size={16} />
              <span>{passkeyError}</span>
            </div>
          )}
          <button className="btn btn--primary" style={{ marginTop: 20 }} type="submit" disabled={passkeyBusy}>
            {passkeyBusy ? 'Setting up…' : 'Register passkey'}
          </button>
        </form>
      </Sheet>

      <Sheet
        open={autoLockOpen}
        onClose={() => setAutoLockOpen(false)}
        title="Automatic lock"
      >
        <div className="group plain">
          {AUTO_LOCK_OPTIONS.map((m) => (
            <button
              className="li"
              key={m}
              type="button"
              role="radio"
              aria-checked={autoLockMinutes === m}
              onClick={() => {
                setAutoLockMinutes(m)
                setAutoLockOpen(false)
              }}
            >
              <span className="grow">{m === 0 ? 'Never' : `After ${m} minute${m === 1 ? '' : 's'}`}</span>
              <span className="acc" style={{ width: 20 }}>
                {autoLockMinutes === m && <CheckIcon size={20} />}
              </span>
            </button>
          ))}
        </div>
      </Sheet>

      <Sheet
        open={exportOpen}
        onClose={() => setExportOpen(false)}
        title="Export encrypted backup"
        action={
          <button
            className="tbtn strong"
            type="submit"
            form="export-form"
            disabled={exportBusy}
          >
            {exportBusy ? '…' : 'Export'}
          </button>
        }
      >
        <form id="export-form" className="form" onSubmit={(e) => void handleExport(e)}>
          <div className="field">
            <label htmlFor="export-master">Current Master Password *</label>
            <div className="input">
              <input id="export-master" type="password" value={exportMaster}
                onChange={(e) => setExportMaster(e.target.value)} autoComplete="current-password" required />
            </div>
          </div>
          <div className="field">
            <label htmlFor="export-pass">Backup passphrase</label>
            <div className="input">
              <input id="export-pass" type="password" value={exportPass}
                onChange={(e) => setExportPass(e.target.value)} autoComplete="new-password"
                placeholder="Leave blank to reuse your Master Password" />
            </div>
          </div>
          <div className="field">
            <label htmlFor="export-confirm">Confirm backup passphrase</label>
            <div className="input">
              <input id="export-confirm" type="password" value={exportConfirm}
                onChange={(e) => setExportConfirm(e.target.value)} autoComplete="new-password"
                placeholder="Repeat backup passphrase" />
            </div>
          </div>
          <div className="banner ok">
            <ShieldIcon size={20} />
            <span>
              <strong>Encrypted end-to-end</strong> Passwords, notes, and tasks are never exported in
              plain text. Store the backup file and its passphrase in separate safe places.
            </span>
          </div>
          {exportError && (
            <div className="err" role="alert">
              <CircleAlertIcon size={16} />
              <span>{exportError}</span>
            </div>
          )}
          <button className="btn btn--primary" style={{ marginTop: 20 }} type="submit" disabled={exportBusy}>
            {exportBusy ? 'Encrypting…' : 'Download backup'}
          </button>
        </form>
      </Sheet>

      <Sheet
        open={importOpen}
        onClose={() => setImportOpen(false)}
        title="Restore backup"
        action={
          <button
            className="tbtn strong"
            type="button"
            disabled={!importReady || importBusy}
            onClick={() => setImportConfirm(true)}
          >
            Restore
          </button>
        }
      >
        <div className="form">
          <button type="button" className="file-picker" onClick={() => importFileRef.current?.click()}>
            <UploadIcon size={20} />
            <span>{importName || 'Choose .myeyes-backup.json file'}</span>
          </button>
          <input
            ref={importFileRef}
            type="file"
            accept=".json,.myeyes-backup.json,application/json"
            className="sr-only"
            onChange={(e) => void handleImportFile(e)}
            aria-label="Encrypted backup file"
          />
          <div className="field">
            <label htmlFor="import-pass">Backup passphrase</label>
            <div className="input">
              <input id="import-pass" type="password" value={importPass}
                onChange={(e) => {
                  setImportPass(e.target.value)
                  setImportReady(false)
                }}
                autoComplete="off" required />
            </div>
          </div>
          <button
            className="btn btn--secondary"
            type="button"
            onClick={() => void verifyImport()}
            disabled={importBusy || !importText || !importPass}
          >
            {importBusy ? 'Verifying…' : 'Verify integrity & passphrase'}
          </button>
          {importReady && (
            <p className="form-success" role="status">
              Backup verified — ready to restore.
            </p>
          )}
          {importError && (
            <div className="err" role="alert">
              <CircleAlertIcon size={16} />
              <span>{importError}</span>
            </div>
          )}
        </div>
      </Sheet>

      <ConfirmDialog
        open={importConfirm}
        title="Replace current vault data?"
        message="All existing passwords, notes, checklists, and tasks on this device will be replaced by the backup contents. Your current Master Password and passkey will remain active."
        confirmLabel="Replace & restore"
        danger
        onConfirm={handleImport}
        onCancel={() => setImportConfirm(false)}
      />

      <ConfirmDialog
        open={disablePasskeyConfirm}
        title="Disable passkey unlock?"
        message="The device passkey binding will be removed. You will unlock with your Master Password until you register a passkey again."
        confirmLabel="Disable passkey"
        danger
        onConfirm={handleDisablePasskey}
        onCancel={() => setDisablePasskeyConfirm(false)}
      />

      <ConfirmDialog
        open={clearDataConfirm}
        title="Clear all data?"
        message="This erases every password, note, task and the passkey on this device. Type DELETE to confirm."
        confirmLabel="Erase everything"
        danger
        requireText="DELETE"
        onConfirm={handleClearData}
        onCancel={() => setClearDataConfirm(false)}
      />
    </div>
  )
}
