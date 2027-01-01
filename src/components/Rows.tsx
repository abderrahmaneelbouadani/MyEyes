import { useEffect, useRef, useState, type ReactNode } from 'react'
import { estimatePasswordStrength } from '../lib/generator'
import { dueDateLabel, formatNoteListDate } from '../lib/format'
import { notePreviewText } from '../lib/noteRichText'
import { SOCIAL_SERVICES } from '../lib/social'
import type { Note, PasswordEntry, Task } from '../types'
import {
  CalendarIcon,
  CheckIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  CopyIcon,
  FlagIcon,
  PinIcon,
  WarningIcon,
} from './Icons'
import { prefersReducedMotion, useCopyFeedback } from './motion'

/** Prototype tint palette keyed by the first letter of the account name. */
const TINT: Record<string, string> = {
  A: '#6B45D1',
  B: '#1F6F8B',
  C: '#2E7D5B',
  L: '#A0522D',
  M: '#3D5AA9',
  O: '#8E3B76',
  P: '#A8384E',
  S: '#4B5563',
}

const SOCIAL = new Set<string>(SOCIAL_SERVICES.map((s) => s.name))

export function AccountTile({
  name,
  category,
  big = false,
}: {
  name: string
  category: string
  big?: boolean
}) {
  const isSocial = SOCIAL.has(name) || category === 'Social Media'
  const label = isSocial ? name.slice(0, 2) : name[0] || '?'
  return (
    <span
      className={`mono-tile${big ? ' big' : ''}`}
      style={{ background: TINT[name[0]?.toUpperCase()] || '#6B45D1' }}
      aria-hidden="true"
    >
      {label}
    </span>
  )
}

export function StrengthMeter({ password }: { password: string }) {
  const { score } = estimatePasswordStrength(password)
  const n = Math.max(1, score)
  const cls = ['', 'bad-c', 'warn', 'acc', 'ok'][n]
  const label = ['', 'Weak', 'Fair', 'Good', 'Strong'][n]
  return (
    <div id="meter" className={cls}>
      <div className="meter" aria-hidden="true">
        {[1, 2, 3, 4].map((i) => (
          <i key={i} className={i <= n ? 'on' : ''} />
        ))}
      </div>
      <div className={`cap ${cls}`}>
        Strength: <strong>{label}</strong>
      </div>
    </div>
  )
}

export function CopyButton({
  onCopy,
  label,
  disabled = false,
}: {
  onCopy: () => void
  label: string
  disabled?: boolean
}) {
  const { copied, pop, trigger } = useCopyFeedback()
  return (
    <button
      className="ibtn"
      type="button"
      onClick={() => {
        trigger()
        onCopy()
      }}
      aria-label={copied ? `${label} — copied` : label}
      disabled={disabled}
    >
      {copied ? (
        <CheckIcon key="check" size={20} className={pop ? 'pop-in' : undefined} />
      ) : (
        <CopyIcon key="copy" size={20} className={pop ? 'pop-in' : undefined} />
      )}
    </button>
  )
}

export function AccountRow({
  entry,
  onOpen,
  onCopy,
}: {
  entry: PasswordEntry
  onOpen: () => void
  onCopy: () => void
}) {
  const weak = estimatePasswordStrength(entry.password).score < 3
  return (
    <div className="li">
      <button className="row grow" type="button" onClick={onOpen}>
        <AccountTile name={entry.name} category={entry.category} />
        <span className="grow">
          <span className="trunc">{entry.name}</span>
          <span className="trunc cap">{entry.username || entry.email || entry.category}</span>
        </span>
      </button>
      {weak && (
        <span className="badge warn">
          <WarningIcon size={12} />
          Weak
        </span>
      )}
      <CopyButton onCopy={onCopy} label={`Copy password for ${entry.name}`} />
    </div>
  )
}

export function NoteCard({
  note,
  onOpen,
  showPreview = true,
}: {
  note: Note
  onOpen: () => void
  showPreview?: boolean
}) {
  return (
    <button className="note" type="button" onClick={onOpen}>
      <span className="row" style={{ justifyContent: 'space-between', gap: 8 }}>
        <span className="t trunc">{note.title || 'Untitled note'}</span>
        {note.pinned && (
          <span className="acc" aria-label="Pinned">
            <PinIcon size={16} />
          </span>
        )}
      </span>
      <span className="p">{showPreview ? notePreviewText(note) : 'Preview hidden'}</span>
      <span className="cap">
        {note.category} · {formatNoteListDate(note.updatedAt)}
      </span>
    </button>
  )
}

/** Tasks that just moved get a brief highlight when their new row mounts. */
const arrivingTasks = new Map<string, number>()

export function TaskRow({
  task,
  onToggle,
  onOpen,
  listLabel,
  inDetail = false,
}: {
  task: Task
  onToggle: () => void | Promise<void>
  onOpen: () => void
  listLabel?: string
  inDetail?: boolean
}) {
  const [visualDone, setVisualDone] = useState(task.completed)
  const [pending, setPending] = useState(false)
  const [pop, setPop] = useState(false)
  const [arrive, setArrive] = useState(false)
  const rowRef = useRef<HTMLDivElement>(null)
  const animationRef = useRef<Animation | null>(null)
  const timersRef = useRef<number[]>([])
  const pendingRef = useRef(false)
  const committedRef = useRef(false)
  const mountedRef = useRef(true)
  const arrivalRef = useRef(false)
  const liveRef = useRef({ task, onToggle })
  liveRef.current = { task, onToggle }

  useEffect(() => {
    mountedRef.current = true
    return () => {
      mountedRef.current = false
      timersRef.current.forEach((id) => window.clearTimeout(id))
      timersRef.current = []
      // If the user navigated away mid-animation, still persist the tap.
      if (pendingRef.current && !committedRef.current) {
        committedRef.current = true
        void Promise.resolve(liveRef.current.onToggle()).catch(() => {})
      }
    }
  }, [])

  // Keep the local visual state in sync once the vault finishes saving.
  useEffect(() => {
    if (!pendingRef.current) {
      setVisualDone(task.completed)
    } else if (task.completed === visualDone) {
      pendingRef.current = false
      setPending(false)
    }
  }, [task.completed, visualDone])

  // Highlight the row after it lands in its new section.
  useEffect(() => {
    let schedule = false
    if (!arrivalRef.current) {
      const stamp = arrivingTasks.get(task.id)
      if (stamp && performance.now() - stamp < 2000 && !prefersReducedMotion()) {
        arrivalRef.current = true
        arrivingTasks.delete(task.id)
        setArrive(true)
        schedule = true
      }
    } else {
      schedule = true
    }
    if (!schedule) return
    const timer = window.setTimeout(() => {
      setArrive(false)
      arrivalRef.current = false
    }, 1300)
    return () => window.clearTimeout(timer)
  }, [task.id])

  const clearRow = () => {
    const row = rowRef.current
    if (!row) return
    animationRef.current?.cancel()
    animationRef.current = null
    row.style.overflow = ''
    row.style.height = ''
    row.style.opacity = ''
    row.style.transform = ''
  }

  const commit = (next: boolean) => {
    if (committedRef.current) return
    committedRef.current = true
    if (!inDetail) arrivingTasks.set(task.id, performance.now())
    void (async () => {
      try {
        await liveRef.current.onToggle()
      } catch {
        // handled below
      }
      if (!mountedRef.current) return
      const settle = window.setTimeout(() => {
        if (!mountedRef.current) return
        if (liveRef.current.task.completed === next) {
          pendingRef.current = false
          setPending(false)
          setPop(false)
          clearRow()
        } else {
          // Save failed: restore the row so the user can try again.
          arrivingTasks.delete(task.id)
          pendingRef.current = false
          committedRef.current = false
          setPending(false)
          setPop(false)
          setVisualDone(liveRef.current.task.completed)
          clearRow()
        }
      }, 80)
      timersRef.current.push(settle)
    })()
  }

  const handleToggle = () => {
    if (pendingRef.current) return
    const next = !visualDone
    if (prefersReducedMotion()) {
      setVisualDone(next)
      void Promise.resolve(onToggle()).catch(() => {
        if (mountedRef.current) setVisualDone(liveRef.current.task.completed)
      })
      return
    }
    pendingRef.current = true
    committedRef.current = false
    arrivalRef.current = false
    setPending(true)
    setVisualDone(next)
    setPop(true)
    const popTimer = window.setTimeout(() => setPop(false), 680)
    timersRef.current.push(popTimer)
    navigator.vibrate?.(12)
    const collapseTimer = window.setTimeout(() => {
      if (inDetail) {
        commit(next)
        return
      }
      const row = rowRef.current
      if (!row) {
        commit(next)
        return
      }
      row.style.overflow = 'hidden'
      const animation = row.animate(
        [
          { height: `${row.offsetHeight}px`, opacity: 1, transform: 'none' },
          { height: '0px', opacity: 0, transform: 'translateX(32px)' },
        ],
        { duration: 420, easing: 'ease-in', fill: 'forwards' },
      )
      animationRef.current = animation
      animation.onfinish = () => commit(next)
    }, inDetail ? 600 : 700)
    timersRef.current.push(collapseTimer)
  }

  const due = dueDateLabel(task.dueDate)
  const priority = task.priority.charAt(0).toUpperCase() + task.priority.slice(1)
  const priorityCls =
    priority === 'High' ? 'bad-c' : priority === 'Medium' ? 'warn' : 'muted'
  return (
    <div
      ref={rowRef}
      className={`task${visualDone ? ' done' : ''}${arrive ? ' arrive' : ''}`}
    >
      <button
        className={`check${pop ? ' pop' : ''}`}
        type="button"
        role="checkbox"
        aria-checked={visualDone}
        aria-busy={pending || undefined}
        aria-label={`${visualDone ? 'Mark pending' : 'Complete'} ${task.title}`}
        onClick={handleToggle}
      >
        <i>{visualDone && <CheckIcon size={15} strokeWidth={3} />}</i>
      </button>
      <button className="body" type="button" onClick={onOpen}>
        <div className="name">{task.title}</div>
        <div className="meta">
          <span>{listLabel || 'My List'}</span>
          {due.label && (
            <span className={!visualDone && due.overdue ? 'bad-c' : ''}>
              <CalendarIcon size={13} />
              {due.label}
            </span>
          )}
          {priority !== 'None' && (
            <span className={priorityCls}>
              <FlagIcon size={13} />
              {priority}
            </span>
          )}
        </div>
      </button>
    </div>
  )
}

function useAnimatedWidth(percent: number) {
  const [width, setWidth] = useState(() => (prefersReducedMotion() ? percent : 0))
  useEffect(() => {
    if (prefersReducedMotion()) {
      setWidth(percent)
      return
    }
    const id = requestAnimationFrame(() => setWidth(percent))
    return () => cancelAnimationFrame(id)
  }, [percent])
  return width
}

export function ProgressBar({
  percent,
  label,
  display = 'block',
}: {
  percent: number
  label?: string
  display?: string
}) {
  const value = Math.max(0, Math.min(100, Math.round(percent)))
  const width = useAnimatedWidth(value)
  return (
    <span
      className="bar"
      style={{ display }}
      role="progressbar"
      aria-valuenow={value}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-label={label}
    >
      <i style={{ width: `${width}%` }} />
    </span>
  )
}

export function ProgressCard({
  done,
  total,
  label,
  onClick,
}: {
  done: number
  total: number
  label: string
  onClick?: () => void
}) {
  const p = total ? Math.round((done / total) * 100) : 0
  const body = (
    <>
      <span className="row" style={{ justifyContent: 'space-between' }}>
        <span style={{ fontWeight: 600 }}>{label}</span>
        <span className="cap">{done} of {total} done</span>
      </span>
      <ProgressBar percent={p} label={label} />
    </>
  )
  if (onClick) {
    return (
      <button className="group progress-card" type="button" style={{ display: 'block', width: '100%' }} onClick={onClick}>
        {body}
      </button>
    )
  }
  return <div className="group progress-card">{body}</div>
}

export function NavBack({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button className="tbtn" type="button" onClick={onClick}>
      <ChevronLeftIcon size={24} />
      {label}
    </button>
  )
}

export function SwitchButton({
  checked,
  onChange,
  label,
}: {
  checked: boolean
  onChange: () => void
  label: string
}) {
  return (
    <button
      className="switch"
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={onChange}
    >
      <i />
    </button>
  )
}

export function SettingsRowLink({
  icon,
  title,
  value,
  danger = false,
  onClick,
}: {
  icon: ReactNode
  title: string
  value?: string
  danger?: boolean
  onClick: () => void
}) {
  return (
    <button className={`li${danger ? ' danger' : ''}`} type="button" onClick={onClick}>
      <span className="glyph" style={danger ? { background: 'none', color: 'inherit' } : undefined}>
        {icon}
      </span>
      <span className="grow">{title}</span>
      {value && <span className="val">{value}</span>}
      <ChevronRightIcon size={18} className="chev" />
    </button>
  )
}
