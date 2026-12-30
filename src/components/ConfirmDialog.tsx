import { useEffect, useState } from 'react'
import { Sheet } from './Sheet'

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

  useEffect(() => {
    if (open) {
      setTyped('')
      setBusy(false)
    }
  }, [open])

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

  return (
    <Sheet
      open={open}
      onClose={busy ? () => {} : onCancel}
      title={title}
      action={
        <button
          className={`btn btn--sm ${danger ? 'btn--danger' : 'btn--primary'}`}
          type="button"
          onClick={() => void handleConfirm()}
          disabled={!allowed || busy}
        >
          {busy ? 'Working…' : confirmLabel}
        </button>
      }
      footer={
        <div className="button-row">
          <button className="btn btn--secondary" type="button" onClick={onCancel} disabled={busy}>
            {cancelLabel}
          </button>
          <button
            className={`btn ${danger ? 'btn--danger' : 'btn--primary'}`}
            type="button"
            onClick={() => void handleConfirm()}
            disabled={!allowed || busy}
          >
            {busy ? 'Working…' : confirmLabel}
          </button>
        </div>
      }
    >
      <p className="dialog-message">{message}</p>
      {requireText && (
        <div className="field">
          <label className="field-label" htmlFor="confirm-typed">
            Type <strong>{requireText}</strong> to confirm
          </label>
          <input
            id="confirm-typed"
            className="input"
            value={typed}
            onChange={(e) => setTyped(e.target.value)}
            autoCapitalize="none"
            autoComplete="off"
            spellCheck={false}
            placeholder={requireText}
          />
        </div>
      )}
    </Sheet>
  )
}
