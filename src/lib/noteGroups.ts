import type { Note } from '../types'

export interface NoteDateGroup {
  key: string
  label: string
  notes: Note[]
}

function startOfDay(date: Date): number {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime()
}

function validDate(ts: number): Date {
  return Number.isFinite(ts) ? new Date(ts) : new Date(0)
}

function monthName(date: Date): string {
  return new Intl.DateTimeFormat(undefined, { month: 'long' }).format(date)
}

/**
 * Buckets a note's timestamp into the Apple Notes-like date sections used by
 * the Notes list: Today, Previous 7 Days, Previous 30 Days, then month names.
 */
export function noteDateGroup(ts: number, now: Date = new Date()): { key: string; label: string } {
  const date = validDate(ts)
  const dayDiff = Math.round((startOfDay(now) - startOfDay(date)) / 86_400_000)

  if (dayDiff <= 0) return { key: 'today', label: 'Today' }
  if (dayDiff <= 7) return { key: 'previous-7-days', label: 'Previous 7 Days' }
  if (dayDiff <= 30) return { key: 'previous-30-days', label: 'Previous 30 Days' }

  const year = date.getFullYear()
  const month = date.getMonth()
  const name = monthName(date)
  return {
    key: `month-${year}-${month}`,
    label: year === now.getFullYear() ? name : `${name} ${year}`,
  }
}

export function groupNotesByDate(notes: Note[], now: Date = new Date()): NoteDateGroup[] {
  const sorted = [...notes].sort((a, b) => b.updatedAt - a.updatedAt)
  const groups: NoteDateGroup[] = []
  const byKey = new Map<string, NoteDateGroup>()

  for (const note of sorted) {
    const { key, label } = noteDateGroup(note.updatedAt, now)
    let group = byKey.get(key)
    if (!group) {
      group = { key, label, notes: [] }
      byKey.set(key, group)
      groups.push(group)
    }
    group.notes.push(note)
  }

  return groups
}
