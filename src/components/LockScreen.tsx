import { useRef, useState, type ChangeEvent, type FormEvent } from 'react'
import { useVault } from '../context/VaultContext'
import { estimatePasswordStrength } from '../lib/generator'
import { ConfirmDialog } from './ConfirmDialog'
import {
  BrandEyeIcon,
  EyeIcon,
  EyeOffIcon,
  FaceIdIcon,
  LockIcon,
  UploadIcon,
  WarningIcon,
} from './Icons'

export function LockScreen({ isSetup }: { isSetup: boolean }) {
  const { setup, unlockPassword, unlockPasskey, restoreBackup, clearAllLocalData, passkeyEnabled } =
    useVault()
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [reveal, setReveal] = useState(false)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [showReset, setShowReset] = useState(false)
  const [mode, setMode] = useState<'create' | 'restore'>('create')

  // Restore-from-backup state
  const fileRef = useRef<HTMLInputElement>(null)
  const [backupText, setBackupText] = useState('')
  const [backupName, setBackupName] = useState('')
  const [backupPassphrase, setBackupPassphrase] = useState('')
  const [restoreMaster, setRestoreMaster] = useState('')
  const [restoreConfirm, setRestoreConfirm] = useState('')

  const strength = estimatePasswordStrength(password)
  const restoreStrength = estimatePasswordStrength(restoreMaster)

  const handleUnlock = async (e: FormEvent) => {
    e.preventDefault()
    setError('')
    if (!password) {
      setError('Enter your Master Password')
      return
    }
    setBusy(true)
    try {
      await unlockPassword(password)
      setPassword('')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not unlock vault')
    } finally {
      setBusy(false)
    }
  }

  const handlePasskey = async () => {
    setError('')
    setBusy(true)
    try {
      await unlockPasskey()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Passkey unlock failed')
    } finally {
      setBusy(false)
    }
  }

  const handleSetup = async (e: FormEvent) => {
    e.preventDefault()
    setError('')
    if (password.length < 8) {
      setError('Master Password must be at least 8 characters')
      return
    }
    if (password !== confirm) {
      setError('Passwords do not match')
      return
    }
    setBusy(true)
    try {
      await setup(password)
      setPassword('')
      setConfirm('')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not create vault')
    } finally {
      setBusy(false)
    }
  }

  const handleFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    setError('')
    setBackupName(file.name)
    setBackupText(await file.text())
  }

  const handleRestore = async (e: FormEvent) => {
    e.preventDefault()
    setError('')
    if (!backupText) {
      setError('Choose an encrypted MyEyes backup file')
      return
    }
    if (!backupPassphrase) {
      setError('Enter the backup passphrase')
      return
    }
    if (restoreMaster.length < 8) {
      setError('New Master Password must be at least 8 characters')
      return
    }
    if (restoreMaster !== restoreConfirm) {
      setError('Master Passwords do not match')
      return
    }
    setBusy(true)
    try {
      await restoreBackup(backupText, backupPassphrase, restoreMaster)
      setBackupText('')
      setBackupPassphrase('')
      setRestoreMaster('')
      setRestoreConfirm('')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not restore backup')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="lock-screen">
      <div className="lock-inner">
        <div className="brand-mark" aria-hidden="true">
          <BrandEyeIcon size={34} />
        </div>
        <h1 className="brand-name">MyEyes</h1>
        <p className="brand-tagline">
          {isSetup
            ? 'One private place for your passwords, notes, and tasks.'
            : 'Your vault is locked. Everything stays on this device.'}
        </p>

        {isSetup ? (
          <>
            <div className="segmented segmented--setup" role="tablist" aria-label="Vault setup mode">
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'create'}
                className={`segmented-btn ${mode === 'create' ? 'segmented-btn--active' : ''}`}
                onClick={() => {
                  setMode('create')
                  setError('')
                }}
              >
                Create vault
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'restore'}
                className={`segmented-btn ${mode === 'restore' ? 'segmented-btn--active' : ''}`}
                onClick={() => {
                  setMode('restore')
                  setError('')
                }}
              >
                Restore backup
              </button>
            </div>

            {mode === 'create' ? (
              <form className="lock-form" onSubmit={(e) => void handleSetup(e)}>
                <div className="field">
                  <label className="field-label" htmlFor="setup-password">
                    Master Password
                  </label>
                  <div className="input-wrap">
                    <input
                      id="setup-password"
                      className="input input--with-action"
                      type={reveal ? 'text' : 'password'}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      autoComplete="new-password"
                      minLength={8}
                      required
                      placeholder="At least 8 characters"
                    />
                    <button
                      type="button"
                      className="input-action"
                      onClick={() => setReveal((v) => !v)}
                      aria-label={reveal ? 'Hide password' : 'Show password'}
                    >
                      {reveal ? <EyeOffIcon size={18} /> : <EyeIcon size={18} />}
                    </button>
                  </div>
                  {password && (
                    <div className="strength-line">
                      <div className="strength-bars" aria-hidden="true">
                        {[0, 1, 2, 3, 4].map((i) => (
                          <span
                            key={i}
                            className={`strength-bar ${i <= strength.score ? `strength-bar--s${strength.score}` : ''}`}
                          />
                        ))}
                      </div>
                      <span className={`strength-label strength-label--s${strength.score}`}>
                        {strength.label}
                      </span>
                    </div>
                  )}
                </div>

                <div className="field">
                  <label className="field-label" htmlFor="setup-confirm">
                    Confirm Master Password
                  </label>
                  <input
                    id="setup-confirm"
                    className="input"
                    type={reveal ? 'text' : 'password'}
                    value={confirm}
                    onChange={(e) => setConfirm(e.target.value)}
                    autoComplete="new-password"
                    minLength={8}
                    required
                    placeholder="Repeat your Master Password"
                  />
                </div>

                <div className="callout callout--warning">
                  <WarningIcon size={18} />
                  <div>
                    <strong>No recovery without a backup</strong>
                    <p>
                      Your Master Password is never stored or sent anywhere. If you lose it, your
                      encrypted vault cannot be unlocked unless you have an encrypted backup and
                      remember its passphrase.
                    </p>
                  </div>
                </div>

                {error && <p className="form-error" role="alert">{error}</p>}
                <button className="btn btn--primary btn--full btn--lg" type="submit" disabled={busy}>
                  {busy ? 'Creating vault…' : 'Create encrypted vault'}
                </button>
              </form>
            ) : (
              <form className="lock-form" onSubmit={(e) => void handleRestore(e)}>
                <button
                  type="button"
                  className="file-picker"
                  onClick={() => fileRef.current?.click()}
                >
                  <UploadIcon size={20} />
                  <span>{backupName || 'Choose .myeyes-backup.json file'}</span>
                </button>
                <input
                  ref={fileRef}
                  type="file"
                  accept=".json,.myeyes-backup.json,application/json"
                  className="sr-only"
                  onChange={(e) => void handleFile(e)}
                  aria-label="Encrypted backup file"
                />

                <div className="field">
                  <label className="field-label" htmlFor="restore-passphrase">
                    Backup passphrase
                  </label>
                  <input
                    id="restore-passphrase"
                    className="input"
                    type="password"
                    value={backupPassphrase}
                    onChange={(e) => setBackupPassphrase(e.target.value)}
                    autoComplete="off"
                    required
                    placeholder="Passphrase used to encrypt the backup"
                  />
                </div>

                <div className="field">
                  <label className="field-label" htmlFor="restore-master">
                    New Master Password
                  </label>
                  <input
                    id="restore-master"
                    className="input"
                    type="password"
                    value={restoreMaster}
                    onChange={(e) => setRestoreMaster(e.target.value)}
                    autoComplete="new-password"
                    minLength={8}
                    required
                    placeholder="At least 8 characters"
                  />
                  {restoreMaster && (
                    <div className="strength-line">
                      <div className="strength-bars" aria-hidden="true">
                        {[0, 1, 2, 3, 4].map((i) => (
                          <span
                            key={i}
                            className={`strength-bar ${i <= restoreStrength.score ? `strength-bar--s${restoreStrength.score}` : ''}`}
                          />
                        ))}
                      </div>
                      <span className={`strength-label strength-label--s${restoreStrength.score}`}>
                        {restoreStrength.label}
                      </span>
                    </div>
                  )}
                </div>

                <div className="field">
                  <label className="field-label" htmlFor="restore-confirm">
                    Confirm new Master Password
                  </label>
                  <input
                    id="restore-confirm"
                    className="input"
                    type="password"
                    value={restoreConfirm}
                    onChange={(e) => setRestoreConfirm(e.target.value)}
                    autoComplete="new-password"
                    minLength={8}
                    required
                    placeholder="Repeat new Master Password"
                  />
                </div>

                {error && <p className="form-error" role="alert">{error}</p>}
                <button className="btn btn--primary btn--full btn--lg" type="submit" disabled={busy}>
                  {busy ? 'Verifying & restoring…' : 'Verify & restore vault'}
                </button>
              </form>
            )}
          </>
        ) : (
          <form className="lock-form" onSubmit={(e) => void handleUnlock(e)}>
            <div className="field">
              <label className="field-label" htmlFor="unlock-password">
                Master Password
              </label>
              <div className="input-wrap">
                <input
                  id="unlock-password"
                  className="input input--with-action"
                  type={reveal ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  autoComplete="current-password"
                  required
                  placeholder="Enter your Master Password"
                  autoFocus
                />
                <button
                  type="button"
                  className="input-action"
                  onClick={() => setReveal((v) => !v)}
                  aria-label={reveal ? 'Hide password' : 'Show password'}
                >
                  {reveal ? <EyeOffIcon size={18} /> : <EyeIcon size={18} />}
                </button>
              </div>
            </div>

            {error && <p className="form-error" role="alert">{error}</p>}

            <button className="btn btn--primary btn--full btn--lg" type="submit" disabled={busy}>
              <LockIcon size={18} /> {busy ? 'Unlocking…' : 'Unlock vault'}
            </button>

            {passkeyEnabled && (
              <>
                <div className="divider"><span>or</span></div>
                <button
                  className="btn btn--secondary btn--full btn--lg"
                  type="button"
                  onClick={() => void handlePasskey()}
                  disabled={busy}
                >
                  <FaceIdIcon size={20} /> Unlock with Passkey / Face ID
                </button>
              </>
            )}

            <div className="lock-reset-row">
              <button
                className="link-btn"
                type="button"
                onClick={() => setShowReset(true)}
                disabled={busy}
              >
                Forgot Master Password?
              </button>
            </div>
          </form>
        )}

        <ConfirmDialog
          open={showReset}
          title="Erase this device's vault?"
          message="Your Master Password cannot be recovered or changed without it — everything is encrypted on this device with no backdoor. Resetting permanently erases the local vault so you can create a new Master Password. If you have an encrypted backup, use Restore backup instead."
          confirmLabel="Erase & start over"
          cancelLabel="Keep vault"
          danger
          requireText="RESET"
          onCancel={() => setShowReset(false)}
          onConfirm={async () => {
            await clearAllLocalData()
            setPassword('')
            setShowReset(false)
          }}
        />

        <p className="lock-footer">
          <LockIcon size={13} /> 100% local · AES-256-GCM · Works offline
        </p>
      </div>
    </div>
  )
}
