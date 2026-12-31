import { useEffect, useRef, type ReactNode } from 'react'
import { useOverlayTransition } from './useOverlayTransition'

interface SheetProps {
  open: boolean
  onClose: () => void
  title: string
  /** Primary action pinned in the sticky header so it stays above the iOS keyboard. */
  action?: ReactNode
  children: ReactNode
}

export function Sheet({ open, onClose, title, action, children }: SheetProps) {
  const panelRef = useRef<HTMLDivElement>(null)
  const onCloseRef = useRef(onClose)
  const { rendered } = useOverlayTransition(open)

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

  if (!open && !rendered) return null

  return (
    <div
      className={`scrim ${open ? 'enter' : 'closing'}`}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div
        ref={panelRef}
        tabIndex={-1}
        className="sheet"
        role="dialog"
        aria-modal="true"
        aria-label={title}
      >
        <div className="sheet-head">
          <button className="tbtn" type="button" onClick={onClose}>
            Cancel
          </button>
          <b className="sheet-title">{title}</b>
          <div className="sheet-head-actions">{action}</div>
        </div>
        <div className="sheet-body">{children}</div>
      </div>
    </div>
  )
}
