import { useRef, useState, type ChangeEvent, type FormEvent, type ReactNode } from 'react'
import { useVault } from '../context/VaultContext'
import { armPasskeyUnlock } from '../lib/passkey'
import { ConfirmDialog } from './ConfirmDialog'
import { StrengthMeter } from './Rows'
import {
  BrandEyeIcon,
  ChevronLeftIcon,
  CircleAlertIcon,
  EyeIcon,
  EyeOffIcon,
  FaceIdIcon,
  KeyIcon,
  LoaderIcon,
  LockOpenIcon,
  UploadIcon,
  WarningIcon,
} from './Icons'

type SetupStep = 'welcome' | 'create' | 'confirm' | 'restore'

export function LockScreen({
  isSetup,
  hideWelcomeMark = false,
}: {
  isSetup: boolean
  hideWelcomeMark?: boolean
}) {
  const { setup, unlockPassword, unlockPasskey, restoreBackup, clearAllLocalData, passkeyEnabled } =
    useVault()
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [reveal, setReveal] = useState(false)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [showReset, setShowReset] = useState(false)
  const [step, setStep] = useState<SetupStep>('welcome')
  const [faceView, setFaceView] = useState(false)
  const [unlockActive, setUnlockActive] = useState(false)

  // Restore-from-backup state
  const fileRef = useRef<HTMLInputElement>(null)
  const [backupText, setBackupText] = useState('')
  const [backupName, setBackupName] = useState('')
  const [backupPassphrase, setBackupPassphrase] = useState('')
  const [restoreMaster, setRestoreMaster] = useState('')
  const [restoreConfirm, setRestoreConfirm] = useState('')
  const [restoreReveal, setRestoreReveal] = useState(false)

  const mark = (
    <span
      className={`mark lock-eye-mark${hideWelcomeMark ? ' splash-target-hidden' : ''}`}
      style={{ width: 88, height: 88, display: 'block', margin: '0 auto' }}
    >
      <BrandEyeIcon size={88} />
    </span>
  )

  // Keep the unlock field invisible to iOS Password AutoFill / passkey
  // heuristics: no password type, no secure-text CSS, neutral id, and a
  // custom visual mask rendered next to the real text input.
  const pwField = (
    label: string,
    id: string,
    placeholder: string,
    value: string,
    setValue: (v: string) => void,
    extra?: ReactNode,
    autoFocus = false,
  ) => (
    <div className={`field${error ? ' bad' : ''}`}>
      <label htmlFor={id}>{label}</label>
      <div className="input password-field">
        <input
          id={id}
          type="text"
          className={!reveal ? 'password-input-masked' : undefined}
          value={value}
          onChange={(e) => setValue(e.target.value)}
          placeholder={placeholder}
          autoComplete="off"
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          inputMode="text"
          autoFocus={autoFocus}
          data-form-type="other"
          data-lpignore="true"
          data-1p-ignore="true"
        />
        {!reveal && (
          <span className="password-mask" aria-hidden="true">
            <span className="password-mask-bullets">
              {'•'.repeat(Math.min(value.length, 32))}
            </span>
            {value ? <span className="password-caret" /> : null}
          </span>
        )}
        <button
          className="ibtn"
          type="button"
          onClick={() => setReveal((v) => !v)}
          aria-label={reveal ? 'Hide password' : 'Show password'}
        >
          {reveal ? <EyeOffIcon size={20} /> : <EyeIcon size={20} />}
        </button>
        {extra}
      </div>
      {error && (
        <div className="err" role="alert">
          <CircleAlertIcon size={16} />
          <span>{error}</span>
        </div>
      )}
    </div>
  )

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

  const handleFaceIdPress = () => {
    setError('')
    setFaceView(true)
    armPasskeyUnlock()
    void handlePasskey()
  }

  const handleCreate = (e: FormEvent) => {
    e.preventDefault()
    setError('')
    if (password.length < 8) {
      setError('Master Password must be at least 8 characters')
      return
    }
    setStep('confirm')
  }

  const handleSetup = async (e: FormEvent) => {
    e.preventDefault()
    setError('')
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

  if (!isSetup) {
    if (faceView) {
      return (
        <div className="auth center">
          <div className="spacer" />
          <h2 className="t2">Unlock with Face ID</h2>
          <p className="sub">Confirm it’s you with your passkey.</p>
          <div className="faceid">
            {error ? <CircleAlertIcon size={64} /> : <FaceIdIcon size={64} />}
          </div>
          {error && (
            <div style={{ display: 'flex', justifyContent: 'center' }}>
              <div className="err" role="alert">
                <CircleAlertIcon size={16} />
                <span>{error}</span>
              </div>
            </div>
          )}
          <div className="spacer" />
          <div className="stack">
            <button
              className="btn btn--primary"
              type="button"
              onClick={() => {
                armPasskeyUnlock()
                void handlePasskey()
              }}
              disabled={busy}
            >
              {busy ? (
                <><LoaderIcon size={20} className="spin" />Verifying…</>
              ) : error ? (
                'Try again'
              ) : (
                'Continue with Face ID'
              )}
            </button>
            <button
              className="btn btn--secondary"
              type="button"
              onClick={() => {
                setFaceView(false)
                setError('')
              }}
              disabled={busy}
            >
              <KeyIcon size={20} />Use Master Password
            </button>
          </div>
        </div>
      )
    }

    return (
      <div className="auth">
        <div className="spacer" />
        {mark}
        <h2 className="t2 center" style={{ marginTop: 16 }}>Welcome back</h2>
        <p className="sub center">Enter your Master Password to unlock.</p>
        <form className="lock-form" autoComplete="off" onSubmit={(e) => void handleUnlock(e)}>
          {unlockActive ? (
            pwField('Master Password', 'unlock-key', 'Enter your key', password, setPassword, undefined, true)
          ) : (
            <div className="field">
              <div className="field-label">Master Password</div>
              <button
                className="input password-trigger"
                type="button"
                onClick={() => setUnlockActive(true)}
              >
                <span className="password-trigger-placeholder">Enter your key</span>
                <span className="ibtn" aria-hidden="true">
                  <EyeIcon size={20} />
                </span>
              </button>
            </div>
          )}
          <div className="stack" style={{ marginTop: 16 }}>
            <button className="btn btn--primary" type="submit" disabled={!password || busy}>
              {busy ? <><LoaderIcon size={20} className="spin" />Unlocking…</> : <><LockOpenIcon size={20} />Unlock</>}
            </button>
            {passkeyEnabled && (
              <button
                className="btn btn--secondary"
                type="button"
                onClick={handleFaceIdPress}
                disabled={busy}
              >
                <FaceIdIcon size={20} />Use Face ID
              </button>
            )}
          </div>
          <div className="lock-reset-row">
            <button className="link-btn" type="button" onClick={() => setShowReset(true)} disabled={busy}>
              Forgot Master Password?
            </button>
          </div>
        </form>
        <div className="spacer" />

        <ConfirmDialog
          open={showReset}
          title="Clear all data?"
          message="Your Master Password cannot be recovered or changed without it — everything is encrypted on this device with no backdoor. Resetting permanently erases the local vault so you can create a new Master Password. If you have an encrypted backup, use Restore backup instead."
          confirmLabel="Erase everything"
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
      </div>
    )
  }

  if (step === 'welcome') {
    return (
      <div className="auth center">
        <div className="spacer" />
        {mark}
        <h1 className="lt" style={{ marginTop: 20 }}>MyEyes</h1>
        <p className="sub">
          Passwords, notes and tasks,
          <br />
          in one private place.
        </p>
        <div className="spacer" />
        <button
          className="btn btn--primary"
          type="button"
          onClick={() => {
            setError('')
            setStep('create')
          }}
        >
          Get started
        </button>
        <button
          className="btn btn--ghost"
          type="button"
          onClick={() => {
            setError('')
            setStep('restore')
          }}
        >
          I already have a vault
        </button>
      </div>
    )
  }

  if (step === 'restore') {
    return (
      <div className="auth">
        <button
          className="tbtn"
          type="button"
          style={{ alignSelf: 'flex-start', marginLeft: -12 }}
          onClick={() => {
            setStep('welcome')
            setError('')
          }}
        >
          <ChevronLeftIcon size={24} />Back
        </button>
        <div className="cap" style={{ marginTop: 8 }}>Restore backup</div>
        <h2 className="t2">Restore encrypted vault</h2>
        <p className="sub">Choose an encrypted MyEyes backup and set a new Master Password.</p>
        <form className="lock-form lock-form--grow" onSubmit={(e) => void handleRestore(e)}>
          <button type="button" className="file-picker" onClick={() => fileRef.current?.click()}>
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
          <div className={`field${error ? ' bad' : ''}`}>
            <label htmlFor="restore-passphrase">Backup passphrase</label>
            <div className="input">
              <input
                id="restore-passphrase"
                type="password"
                value={backupPassphrase}
                onChange={(e) => setBackupPassphrase(e.target.value)}
                autoComplete="off"
                placeholder="Passphrase used to encrypt the backup"
              />
            </div>
          </div>
          <div className={`field${error ? ' bad' : ''}`}>
            <label htmlFor="restore-master">New Master Password</label>
            <div className="input">
              <input
                id="restore-master"
                type={restoreReveal ? 'text' : 'password'}
                value={restoreMaster}
                onChange={(e) => setRestoreMaster(e.target.value)}
                autoComplete="new-password"
                placeholder="At least 8 characters"
              />
              <button
                className="ibtn"
                type="button"
                onClick={() => setRestoreReveal((v) => !v)}
                aria-label={restoreReveal ? 'Hide password' : 'Show password'}
              >
                {restoreReveal ? <EyeOffIcon size={20} /> : <EyeIcon size={20} />}
              </button>
            </div>
            {error && (
              <div className="err" role="alert">
                <CircleAlertIcon size={16} />
                <span>{error}</span>
              </div>
            )}
          </div>
          <div className="field">
            <label htmlFor="restore-confirm">Confirm new Master Password</label>
            <div className="input">
              <input
                id="restore-confirm"
                type={restoreReveal ? 'text' : 'password'}
                value={restoreConfirm}
                onChange={(e) => setRestoreConfirm(e.target.value)}
                autoComplete="new-password"
                placeholder="Repeat new Master Password"
              />
            </div>
          </div>
          <div className="spacer" />
          <button className="btn btn--primary" type="submit" disabled={busy}>
            {busy ? 'Verifying & restoring…' : 'Verify & restore vault'}
          </button>
        </form>
      </div>
    )
  }

  return (
    <div className="auth">
      <button
        className="tbtn"
        type="button"
        style={{ alignSelf: 'flex-start', marginLeft: -12 }}
        onClick={() => {
          setStep(step === 'confirm' ? 'create' : 'welcome')
          setError('')
        }}
      >
        <ChevronLeftIcon size={24} />Back
      </button>
      <div className="cap" style={{ marginTop: 8 }}>
        {step === 'confirm' ? 'Step 2 of 2' : 'Step 1 of 2'}
      </div>
      <h2 className="t2">
        {step === 'confirm' ? 'Confirm Master Password' : 'Create Master Password'}
      </h2>
      <p className="sub">
        {step === 'confirm'
          ? 'Enter the same password again.'
          : 'Use at least 8 characters. A few unrelated words work well.'}
      </p>
      {step === 'create' ? (
        <form className="lock-form lock-form--grow" onSubmit={handleCreate}>
          {pwField('New Master Password', 'setup-key', 'At least 8 characters', password, setPassword)}
          <StrengthMeter password={password} />
          <div className="banner warn">
            <WarningIcon size={20} />
            <span>
              If you forget this password, it cannot be recovered. Write it down and keep it
              somewhere safe.
            </span>
          </div>
          <div className="spacer" />
          <button className="btn btn--primary" type="submit" disabled={password.length < 8}>
            Continue
          </button>
        </form>
      ) : (
        <form className="lock-form lock-form--grow" onSubmit={(e) => void handleSetup(e)}>
          {pwField('Confirm password', 'setup-key-confirm', 'Repeat your key', confirm, setConfirm)}
          <div className="spacer" />
          <button className="btn btn--primary" type="submit" disabled={!confirm || busy}>
            {busy ? <><LoaderIcon size={20} className="spin" />Creating vault…</> : <><KeyIcon size={20} />Create vault</>}
          </button>
        </form>
      )}
    </div>
  )
}
