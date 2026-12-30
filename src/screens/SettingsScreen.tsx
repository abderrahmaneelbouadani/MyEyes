import { useCallback, useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react'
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
import {
  DatabaseIcon,
  DownloadIcon,
  FaceIdIcon,
  InfoIcon,
  KeyIcon,
  LockIcon,
  LogoutIcon,
  MoonIcon,
  RefreshIcon,
  ShieldIcon,
  SunIcon,
  TrashIcon,
  UploadIcon,
  WarningIcon,
} from '../components/Icons'

const APP_VERSION = '1.0.1'
const BUILD_TAG = '2026-12-30b'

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

  const [cap, setCap] = useState<CapabilityReport | null>(null)
  const [storage, setStorage] = useState<StorageInfo | null>(null)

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

  return (
    <div className="screen">
      <Header title="Settings" subtitle="Privacy, security & appearance" />

      <section className="settings-section">
        <h2 className="settings-heading">Appearance</h2>
        <div className="settings-card">
          <div className="settings-row">
            <div className="settings-row-info">
              <span className="settings-row-icon">
                {theme === 'dark' ? <MoonIcon size={19} /> : <SunIcon size={19} />}
              </span>
              <div>
                <strong>Theme</strong>
                <small>{theme === 'dark' ? 'Dark appearance' : 'Light appearance'}</small>
              </div>
            </div>
            <label className="switch switch--theme">
              <input
                type="checkbox"
                checked={theme === 'light'}
                onChange={(e) => setTheme(e.target.checked ? 'light' : 'dark')}
                aria-label="Light theme"
              />
              <span className="switch-track">
                <SunIcon size={13} className="switch-icon switch-icon--sun" />
                <MoonIcon size={12} className="switch-icon switch-icon--moon" />
              </span>
            </label>
          </div>
        </div>
      </section>

      <section className="settings-section">
        <h2 className="settings-heading">Security</h2>
        <div className="settings-card">
          <button className="settings-row settings-row--button" type="button" onClick={() => setChangeOpen(true)}>
            <div className="settings-row-info">
              <span className="settings-row-icon"><KeyIcon size={19} /></span>
              <div>
                <strong>Master Password</strong>
                <small>Change the password that protects your vault key</small>
              </div>
            </div>
            <span className="settings-chevron">Change</span>
          </button>

          <div className="settings-row">
            <div className="settings-row-info">
              <span className="settings-row-icon"><FaceIdIcon size={19} /></span>
              <div>
                <strong>Passkey / Face ID</strong>
                <small>
                  {passkeyEnabled
                    ? 'Enabled via WebAuthn PRF key wrapping'
                    : passkeySupported
                      ? 'Available on this device'
                      : 'Not supported on this device/browser'}
                </small>
              </div>
            </div>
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

          <div className="settings-row settings-row--stack">
            <div className="settings-row-info">
              <span className="settings-row-icon"><LockIcon size={19} /></span>
              <div>
                <strong>Automatic lock</strong>
                <small>Lock after inactivity (0 = never)</small>
              </div>
            </div>
            <select
              className="input select select--inline"
              value={autoLockMinutes}
              onChange={(e) => setAutoLockMinutes(Number(e.target.value) as AutoLockMinutes)}
              aria-label="Automatic lock duration"
            >
              {AUTO_LOCK_OPTIONS.map((m) => (
                <option key={m} value={m}>
                  {m === 0 ? 'Never' : `${m} min`}
                </option>
              ))}
            </select>
          </div>

          <div className="settings-row">
            <div className="settings-row-info">
              <span className="settings-row-icon"><ShieldIcon size={19} /></span>
              <div>
                <strong>Clear clipboard automatically</strong>
                <small>20 seconds after copying a secret</small>
              </div>
            </div>
            <label className="switch">
              <input
                type="checkbox"
                checked={clipboardAutoClear}
                onChange={(e) => setClipboardAutoClear(e.target.checked)}
                aria-label="Clear clipboard automatically"
              />
              <span className="switch-track" />
            </label>
          </div>

          <button className="settings-row settings-row--button" type="button" onClick={lock}>
            <div className="settings-row-info">
              <span className="settings-row-icon"><LogoutIcon size={19} /></span>
              <div>
                <strong>Lock now</strong>
                <small>Clear decrypted data from memory</small>
              </div>
            </div>
            <span className="settings-chevron">Lock</span>
          </button>
        </div>
        <p className="settings-note">
          <WarningIcon size={14} /> On iOS Safari, automatic clipboard clearing cannot be guaranteed —
          the browser may require a new user gesture or permission before overwriting the clipboard.
          Face ID / Passkey unlock only activates if your authenticator supports the WebAuthn PRF
          extension; otherwise your Master Password remains required.
        </p>
      </section>

      <section className="settings-section">
        <h2 className="settings-heading">Encrypted backup</h2>
        <div className="settings-card">
          <button className="settings-row settings-row--button" type="button" onClick={() => setExportOpen(true)}>
            <div className="settings-row-info">
              <span className="settings-row-icon"><DownloadIcon size={19} /></span>
              <div>
                <strong>Export encrypted backup</strong>
                <small>AES-256-GCM file with integrity checksum</small>
              </div>
            </div>
            <span className="settings-chevron">Export</span>
          </button>
          <button className="settings-row settings-row--button" type="button" onClick={() => setImportOpen(true)}>
            <div className="settings-row-info">
              <span className="settings-row-icon"><UploadIcon size={19} /></span>
              <div>
                <strong>Import encrypted backup</strong>
                <small>Verify integrity before restoring records</small>
              </div>
            </div>
            <span className="settings-chevron">Import</span>
          </button>
        </div>
      </section>

      <section className="settings-section">
        <h2 className="settings-heading">Storage & privacy</h2>
        <div className="settings-card">
          <div className="settings-row settings-row--stack">
            <div className="settings-row-info">
              <span className="settings-row-icon"><DatabaseIcon size={19} /></span>
              <div>
                <strong>Local storage usage</strong>
                <small>
                  {storage
                    ? `${storage.recordCount} encrypted records · ${formatBytes(storage.encryptedBytes)} ciphertext`
                    : 'Loading…'}
                </small>
              </div>
            </div>
            {storage?.quota != null && (
              <span className="settings-pill">
                {formatBytes(storage.usage ?? 0)} / {formatBytes(storage.quota)}
              </span>
            )}
          </div>

          <div className="privacy-list">
            <div className="privacy-item"><InfoIcon size={15} /> All records are encrypted before IndexedDB storage.</div>
            <div className="privacy-item"><InfoIcon size={15} /> No servers, accounts, analytics, or tracking.</div>
            <div className="privacy-item"><InfoIcon size={15} /> Works offline after the first load.</div>
            <div className="privacy-item"><InfoIcon size={15} /> Key derivation: PBKDF2-SHA256 · {KDF_ITERATIONS.toLocaleString()} iterations.</div>
          </div>

          <button
            className="settings-row settings-row--button settings-row--danger"
            type="button"
            onClick={() => setClearDataConfirm(true)}
          >
            <div className="settings-row-info">
              <span className="settings-row-icon settings-row-icon--danger"><TrashIcon size={19} /></span>
              <div>
                <strong>Delete all local data</strong>
                <small>Erase vault, keys, records, and passkey</small>
              </div>
            </div>
            <span className="settings-chevron">Delete</span>
          </button>
        </div>
      </section>

      <section className="settings-section">
        <h2 className="settings-heading">About</h2>
        <div className="settings-card about-card">
          <div className="about-logo"><ShieldIcon size={22} /></div>
          <div className="about-card-text">
            <strong>MyEyes</strong>
            <small>Version {APP_VERSION} · build {BUILD_TAG}</small>
          </div>
          <button
            className="btn btn--secondary btn--sm"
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
            <RefreshIcon size={15} /> Refresh
          </button>
        </div>
      </section>

      {/* Change Master Password */}
      <Sheet
        open={changeOpen}
        onClose={() => setChangeOpen(false)}
        title="Change Master Password"
        subtitle="Your existing records are re-protected without re-encrypting each item"
        action={
          <button className="btn btn--primary btn--sm" type="submit" form="change-pwd-form" disabled={changeBusy}>
            {changeBusy ? 'Saving…' : 'Save'}
          </button>
        }
        footer={
          <div className="button-row">
            <button className="btn btn--secondary" type="button" onClick={() => setChangeOpen(false)}>Cancel</button>
            <button className="btn btn--primary" type="submit" form="change-pwd-form" disabled={changeBusy}>
              {changeBusy ? 'Updating…' : 'Change password'}
            </button>
          </div>
        }
      >
        <form id="change-pwd-form" className="form" onSubmit={(e) => void handleChangePassword(e)}>
          <div className="field">
            <label className="field-label" htmlFor="cur-pwd">Current Master Password</label>
            <input id="cur-pwd" className="input" type="password" value={currentPwd}
              onChange={(e) => setCurrentPwd(e.target.value)} autoComplete="current-password" required />
          </div>
          <div className="field">
            <label className="field-label" htmlFor="new-pwd">New Master Password</label>
            <input id="new-pwd" className="input" type="password" value={nextPwd}
              onChange={(e) => setNextPwd(e.target.value)} autoComplete="new-password" minLength={8} required />
          </div>
          <div className="field">
            <label className="field-label" htmlFor="conf-pwd">Confirm new password</label>
            <input id="conf-pwd" className="input" type="password" value={confirmPwd}
              onChange={(e) => setConfirmPwd(e.target.value)} autoComplete="new-password" minLength={8} required />
          </div>
          {changeError && <p className="form-error" role="alert">{changeError}</p>}
        </form>
      </Sheet>

      {/* Passkey setup */}
      <Sheet
        open={passkeyOpen}
        onClose={() => setPasskeyOpen(false)}
        title="Set up Passkey / Face ID"
        subtitle="Uses your device authenticator's WebAuthn PRF extension"
        action={
          <button className="btn btn--primary btn--sm" type="submit" form="passkey-form" disabled={passkeyBusy}>
            {passkeyBusy ? 'Setting up…' : 'Register'}
          </button>
        }
        footer={
          <div className="button-row">
            <button className="btn btn--secondary" type="button" onClick={() => setPasskeyOpen(false)}>Cancel</button>
            <button className="btn btn--primary" type="submit" form="passkey-form" disabled={passkeyBusy}>
              {passkeyBusy ? 'Setting up…' : 'Register passkey'}
            </button>
          </div>
        }
      >
        <div className="callout callout--info">
          <InfoIcon size={18} />
          <div>
            <strong>How this protects your vault</strong>
            <p>
              A passkey alone does not unlock encryption. With PRF support, your device
              generates secret key bytes used to encrypt the Vault Data Key. If PRF is
              unavailable, setup is refused and your Master Password remains required.
            </p>
          </div>
        </div>
        <form id="passkey-form" className="form" onSubmit={(e) => void handleEnablePasskey(e)}>
          <div className="field">
            <label className="field-label" htmlFor="passkey-master">Confirm Master Password</label>
            <input id="passkey-master" className="input" type="password" value={passkeyPwd}
              onChange={(e) => setPasskeyPwd(e.target.value)} autoComplete="current-password" required />
          </div>
          {cap && (
            <div className="capability-list">
              <div><span>Secure context (HTTPS)</span><strong>{cap.secureContext ? 'Yes' : 'No'}</strong></div>
              <div><span>Platform authenticator</span><strong>{cap.platformAuthenticator === true ? 'Yes' : 'Not detected'}</strong></div>
              <div><span>Valid RP ID</span><strong>{cap.validRpId ? cap.rpId : 'No'}</strong></div>
              <div><span>PRF capability hint</span><strong>{cap.prfApiDetected ? 'Yes' : 'Not reported'}</strong></div>
            </div>
          )}
          {passkeyError && <p className="form-error" role="alert">{passkeyError}</p>}
        </form>
      </Sheet>

      {/* Export backup */}
      <Sheet
        open={exportOpen}
        onClose={() => setExportOpen(false)}
        title="Export encrypted backup"
        subtitle="Your backup is encrypted with a passphrase you choose"
        action={
          <button className="btn btn--primary btn--sm" type="submit" form="export-form" disabled={exportBusy}>
            {exportBusy ? 'Encrypting…' : 'Export'}
          </button>
        }
        footer={
          <div className="button-row">
            <button className="btn btn--secondary" type="button" onClick={() => setExportOpen(false)}>Cancel</button>
            <button className="btn btn--primary" type="submit" form="export-form" disabled={exportBusy}>
              {exportBusy ? 'Encrypting…' : 'Download backup'}
            </button>
          </div>
        }
      >
        <form id="export-form" className="form" onSubmit={(e) => void handleExport(e)}>
          <div className="field">
            <label className="field-label" htmlFor="export-master">Current Master Password *</label>
            <input id="export-master" className="input" type="password" value={exportMaster}
              onChange={(e) => setExportMaster(e.target.value)} autoComplete="current-password" required />
          </div>
          <div className="field">
            <label className="field-label" htmlFor="export-pass">Backup passphrase</label>
            <input id="export-pass" className="input" type="password" value={exportPass}
              onChange={(e) => setExportPass(e.target.value)} autoComplete="new-password"
              placeholder="Leave blank to reuse your Master Password" />
          </div>
          <div className="field">
            <label className="field-label" htmlFor="export-confirm">Confirm backup passphrase</label>
            <input id="export-confirm" className="input" type="password" value={exportConfirm}
              onChange={(e) => setExportConfirm(e.target.value)} autoComplete="new-password"
              placeholder="Repeat backup passphrase" />
          </div>
          <div className="callout callout--info">
            <ShieldIcon size={18} />
            <div>
              <strong>Encrypted end-to-end</strong>
              <p>
                Passwords, notes, and tasks are never exported in plain text. Store the backup
                file and its passphrase in separate safe places.
              </p>
            </div>
          </div>
          {exportError && <p className="form-error" role="alert">{exportError}</p>}
        </form>
      </Sheet>

      {/* Import backup */}
      <Sheet
        open={importOpen}
        onClose={() => setImportOpen(false)}
        title="Import encrypted backup"
        subtitle="Integrity and passphrase are verified before replacing data"
        action={
          <button
            className="btn btn--primary btn--sm"
            type="button"
            disabled={!importReady || importBusy}
            onClick={() => setImportConfirm(true)}
          >
            Restore
          </button>
        }
        footer={
          <div className="button-row">
            <button className="btn btn--secondary" type="button" onClick={() => setImportOpen(false)}>Cancel</button>
            <button
              className="btn btn--primary"
              type="button"
              disabled={!importReady || importBusy}
              onClick={() => setImportConfirm(true)}
            >
              Restore records
            </button>
          </div>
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
            <label className="field-label" htmlFor="import-pass">Backup passphrase</label>
            <input id="import-pass" className="input" type="password" value={importPass}
              onChange={(e) => {
                setImportPass(e.target.value)
                setImportReady(false)
              }}
              autoComplete="off" required />
          </div>
          <button
            className="btn btn--secondary btn--full"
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
          {importError && <p className="form-error" role="alert">{importError}</p>}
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
        title="Delete all local data?"
        message="This permanently erases your encrypted vault, all passwords, notes, checklists, tasks, and passkey from this device. Export an encrypted backup first if you may need it later."
        confirmLabel="Delete everything"
        danger
        requireText="DELETE"
        onConfirm={handleClearData}
        onCancel={() => setClearDataConfirm(false)}
      />
    </div>
  )
}
