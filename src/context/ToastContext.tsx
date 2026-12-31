import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import { CircleAlertIcon, CircleCheckIcon } from '../components/Icons'

export type ToastTone = 'success' | 'error' | 'info' | 'warning'

interface Toast {
  id: number
  message: string
  tone: ToastTone
  phase: 'enter' | 'out'
}

interface ToastContextValue {
  notify: (message: string, tone?: ToastTone) => void
}

const ToastContext = createContext<ToastContextValue | null>(null)

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([])
  const nextId = useRef(1)
  const timers = useRef(new Map<number, number[]>())

  useEffect(
    () => () => {
      timers.current.forEach((ids) => ids.forEach((id) => window.clearTimeout(id)))
      timers.current.clear()
    },
    [],
  )

  const notify = useCallback((message: string, tone: ToastTone = 'info') => {
    const id = nextId.current++
    setToasts((prev) => [...prev.slice(-2), { id, message, tone, phase: 'enter' }])
    const outTimer = window.setTimeout(() => {
      setToasts((prev) => prev.map((t) => (t.id === id ? { ...t, phase: 'out' } : t)))
    }, 3400)
    const removeTimer = window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id))
      timers.current.delete(id)
    }, 3400 + 340)
    timers.current.set(id, [outTimer, removeTimer])
  }, [])

  return (
    <ToastContext.Provider value={{ notify }}>
      {children}
      <div className="toast-host" aria-live="polite" aria-atomic="false">
        {toasts.map((t) => (
          <div
            key={t.id}
            className={`toast ${t.phase === 'out' ? 'out' : 'enter'} ${t.tone === 'success' ? 'ok' : t.tone === 'error' || t.tone === 'warning' ? 'bad' : ''}`.trim()}
            role="status"
          >
            {t.tone === 'success' ? <CircleCheckIcon size={20} /> : <CircleAlertIcon size={20} />}
            <span>{t.message}</span>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  )
}

export function useToast(): ToastContextValue {
  const ctx = useContext(ToastContext)
  if (!ctx) throw new Error('useToast must be used inside ToastProvider')
  return ctx
}
