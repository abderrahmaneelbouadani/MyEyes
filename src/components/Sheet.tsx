import { useEffect, useRef, type ReactNode } from 'react'
import { CloseIcon } from './Icons'

interface SheetProps {
  open: boolean
  onClose: () => void
  title: string
  subtitle?: string
  /** Primary action pinned in the sticky header so it stays above the iOS keyboard. */
  action?: ReactNode
  children: ReactNode
  footer?: ReactNode
  size?: 'normal' | 'large'
}

export function Sheet({
  open,
  onClose,
  title,
  subtitle,
  action,
  children,
  footer,
  size = 'normal',
}: SheetProps) {
  const panelRef = useRef<HTMLDivElement>(null)
  const onCloseRef = useRef(onClose)

  useEffect(() => {
    onCloseRef.current = onClose
  })

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCloseRef.current()
    }
    document.addEventListener('keydown', onKey)

    // Never lock body scrolling on iOS: it can freeze touch scrolling inside the sheet.
    // Do not auto-focus text inputs either: that pops the keyboard before the user is
    // ready and used to cover the Save button. Focus the dialog once for keyboard a11y.
    const focusTimer = setTimeout(() => {
      if (!panelRef.current?.contains(document.activeElement)) {
        panelRef.current?.focus({ preventScroll: true })
      }
    }, 80)
    return () => {
      document.removeEventListener('keydown', onKey)
      clearTimeout(focusTimer)
    }
  }, [open])

  if (!open) return null

  return (
    <div
      className="sheet-backdrop"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div
        ref={panelRef}
        tabIndex={-1}
        className={`sheet sheet--${size}`}
        role="dialog"
        aria-modal="true"
        aria-label={title}
      >
        <div className="sheet-head">
          <div className="sheet-grabber" aria-hidden="true" />
          <div className="sheet-head-row">
            <div className="sheet-head-text">
              <h2 className="sheet-title">{title}</h2>
              {subtitle && <p className="sheet-subtitle">{subtitle}</p>}
            </div>
            <div className="sheet-head-actions">
              {action}
              <button className="icon-btn" type="button" onClick={onClose} aria-label="Close">
                <CloseIcon size={19} />
              </button>
            </div>
          </div>
        </div>
        <div className="sheet-body">{children}</div>
        {footer && <div className="sheet-footer">{footer}</div>}
      </div>
    </div>
  )
}
