import { useEffect, useState } from 'react'
import { CircleAlertIcon, TrashIcon, WarningIcon } from './Icons'
import { useOverlayTransition } from './useOverlayTransition'

interface ConfirmDialogProps {
  open: boolean
  title: string
  message: string
  confirmLabel?: string
  cancelLabel?: string
  danger?: boolean
  requireText?: string
  onConfirm: () => void | Promise<void>
  onCancel: () => void
}

export function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  danger = false,
  requireText,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  const [typed, setTyped] = useState('')
  const [busy, setBusy] = useState(false)
  const { rendered } = useOverlayTransition(open, 460)

  useEffect(() => {
    if (open) {
      setTyped('')
      setBusy(false)
    }
  }, [open])

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !busy) onCancel()
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [open, busy, onCancel])

  const allowed = !requireText || typed.trim() === requireText

  const handleConfirm = async () => {
    if (!allowed || busy) return
    setBusy(true)
    try {
      await onConfirm()
    } finally {
      setBusy(false)
    }
  }

  if (!open && !rendered) return null

  return (
    <div
      className={`scrim mid ${open ? 'enter' : 'closing'}`}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget && !busy) onCancel()
      }}
    >
      <div className="dialog" role="alertdialog" aria-modal="true" aria-label={title}>
        <div
          className={danger ? 'bad-c' : 'warn'}
          style={{ display: 'flex', justifyContent: 'center', marginBottom: 8 }}
        >
          {danger ? <TrashIcon size={24} /> : <WarningIcon size={24} />}
        </div>
        <h2>{title}</h2>
        <p className="sub">{message}</p>
        {requireText && (
          <div className="field">
            <div className="input">
              <input
                id="confirm-typed"
                value={typed}
                onChange={(e) => setTyped(e.target.value)}
                autoCapitalize="none"
                autoComplete="off"
                spellCheck={false}
                placeholder={requireText}
                aria-label={`Type ${requireText}`}
              />
            </div>
            {!allowed && (
              <div className="err" role="alert">
                <CircleAlertIcon size={16} />
                <span>Type <strong>{requireText}</strong> to confirm.</span>
              </div>
            )}
          </div>
        )}
        <div className="stack" style={{ marginTop: 16 }}>
          <button
            className={`btn ${danger ? 'btn--danger' : 'btn--primary'}`}
            type="button"
            onClick={() => void handleConfirm()}
            disabled={!allowed || busy}
          >
            {busy ? 'Working…' : confirmLabel}
          </button>
          <button
            className="btn btn--secondary"
            type="button"
            onClick={onCancel}
            disabled={busy}
          >
            {cancelLabel}
          </button>
        </div>
      </div>
    </div>
  )
}
