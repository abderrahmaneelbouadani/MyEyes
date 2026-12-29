import { useEffect, useRef, type ReactNode } from 'react'
import { CloseIcon } from './Icons'

interface SheetProps {
  open: boolean
  onClose: () => void
  title: string
  subtitle?: string
  children: ReactNode
  footer?: ReactNode
  size?: 'normal' | 'large'
}

export function Sheet({
  open,
  onClose,
  title,
  subtitle,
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

    // Do NOT set body { overflow: hidden } here: on iOS Safari that can freeze
    // scrolling inside the sheet. touch-action on the backdrop prevents background
    // panning while .sheet-body remains freely scrollable.
    const focusTarget = panelRef.current?.querySelector<HTMLElement>(
      'input:not([type="hidden"]), textarea, select, button',
    )
    // Only focus once when the sheet opens. Re-focusing on re-render steals
    // focus from the field being typed in and dismisses the keyboard on iOS.
    const focusTimer = setTimeout(() => {
      if (!panelRef.current?.contains(document.activeElement)) {
        focusTarget?.focus({ preventScroll: true })
      }
    }, 120)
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
        className={`sheet sheet--${size}`}
        role="dialog"
        aria-modal="true"
        aria-label={title}
      >
        <div className="sheet-grabber" aria-hidden="true" />
        <div className="sheet-head">
          <div className="sheet-head-text">
            <h2 className="sheet-title">{title}</h2>
            {subtitle && <p className="sheet-subtitle">{subtitle}</p>}
          </div>
          <button className="icon-btn" type="button" onClick={onClose} aria-label="Close">
            <CloseIcon size={19} />
          </button>
        </div>
        <div className="sheet-body">{children}</div>
        {footer && <div className="sheet-footer">{footer}</div>}
      </div>
    </div>
  )
}
