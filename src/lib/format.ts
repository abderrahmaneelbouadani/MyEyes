export function todayISO(): string {
  const d = new Date()
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

export function formatFullDate(date: Date = new Date()): string {
  return new Intl.DateTimeFormat(undefined, {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  }).format(date)
}

export function formatShortDate(ts: number): string {
  return new Intl.DateTimeFormat(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(new Date(ts))
}

function sameLocalDay(a: Date, b: Date): boolean {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  )
}

/** Time of day used in the Notes list (for example "10:42 AM"). */
export function formatNoteTime(ts: number): string {
  return new Intl.DateTimeFormat(undefined, {
    hour: 'numeric',
    minute: '2-digit',
  }).format(new Date(ts))
}

/**
 * Date and time label shown on every note row, e.g. "Today, 10:42 AM",
 * "Yesterday, 4:15 PM" or "Dec 20, 4:15 PM".
 */
export function formatNoteListDate(ts: number, now: number = Date.now()): string {
  const date = new Date(ts)
  const current = new Date(now)
  const time = formatNoteTime(ts)
  if (sameLocalDay(date, current)) return `Today, ${time}`
  const yesterday = new Date(current.getFullYear(), current.getMonth(), current.getDate() - 1)
  if (sameLocalDay(date, yesterday)) return `Yesterday, ${time}`
  const sameYear = date.getFullYear() === current.getFullYear()
  const day = new Intl.DateTimeFormat(undefined, {
    month: 'short',
    day: 'numeric',
    ...(sameYear ? {} : { year: 'numeric' }),
  }).format(date)
  return `${day}, ${time}`
}

/** Full, unambiguous timestamp for note detail and editor metadata. */
export function formatFullDateTime(ts: number): string {
  return new Intl.DateTimeFormat(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(new Date(ts))
}

export function formatDateTime(ts: number): string {
  return new Intl.DateTimeFormat(undefined, {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(new Date(ts))
}

export function formatRelative(ts: number): string {
  const diff = Date.now() - ts
  if (diff < 60_000) return 'Just now'
  if (diff < 3_600_000) return `${Math.floor(diff / 60_000)}m ago`
  if (diff < 86_400_000) return `${Math.floor(diff / 3_600_000)}h ago`
  if (diff < 7 * 86_400_000) return `${Math.floor(diff / 86_400_000)}d ago`
  return formatShortDate(ts)
}

export function dueDateLabel(dateStr: string): { label: string; overdue: boolean; today: boolean } {
  if (!dateStr) return { label: '', overdue: false, today: false }
  const today = todayISO()
  if (dateStr === today) return { label: 'Today', overdue: false, today: true }
  const target = new Date(`${dateStr}T00:00:00`)
  const now = new Date(`${today}T00:00:00`)
  const days = Math.round((target.getTime() - now.getTime()) / 86_400_000)
  if (days < 0) {
    return { label: `${Math.abs(days)}d overdue`, overdue: true, today: false }
  }
  if (days === 1) return { label: 'Tomorrow', overdue: false, today: false }
  if (days < 7) return { label: `In ${days}d`, overdue: false, today: false }
  return {
    label: new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric' }).format(target),
    overdue: false,
    today: false,
  }
}

export function greeting(): string {
  const hour = new Date().getHours()
  if (hour < 5) return 'Good night'
  if (hour < 12) return 'Good morning'
  if (hour < 18) return 'Good afternoon'
  return 'Good evening'
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`
}

/** Safely normalizes a user-entered URL for linking (rejects javascript:, data:, etc.). */
export function safeExternalUrl(raw: string): string | null {
  const trimmed = raw.trim()
  if (!trimmed) return null
  try {
    const url = new URL(/^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`)
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return null
    return url.href
  } catch {
    return null
  }
}

export function displayUrl(raw: string): string {
  return raw.trim().replace(/^https?:\/\//i, '').replace(/\/+$/, '')
}

/** Deterministic muted tint index for monogram avatars (0–5). */
export function avatarTone(name: string): number {
  let hash = 0
  for (let i = 0; i < name.length; i++) {
    hash = (hash * 31 + name.charCodeAt(i)) | 0
  }
  return Math.abs(hash) % 6
}

export function createId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID()
  }
  const bytes = new Uint8Array(16)
  crypto.getRandomValues(bytes)
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('')
}
