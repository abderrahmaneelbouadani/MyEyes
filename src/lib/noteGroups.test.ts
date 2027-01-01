import { describe, expect, it } from 'vitest'
import { groupNotesByDate, noteDateGroup } from './noteGroups'
import type { Note } from '../types'

function note(id: string, updatedAt: number, title = id): Note {
  return {
    id,
    kind: 'note',
    title,
    content: '',
    category: 'Personal',
    pinned: false,
    createdAt: updatedAt,
    updatedAt,
  }
}

describe('note date grouping', () => {
  const now = new Date(2027, 0, 15, 12, 0, 0)

  it('buckets timestamps into Today, Previous 7 Days, Previous 30 Days, and months', () => {
    expect(noteDateGroup(new Date(2027, 0, 15, 8, 30).getTime(), now)).toEqual({
      key: 'today',
      label: 'Today',
    })
    expect(noteDateGroup(new Date(2027, 0, 14, 23, 59).getTime(), now).label).toBe(
      'Previous 7 Days',
    )
    expect(noteDateGroup(new Date(2027, 0, 8, 0, 0).getTime(), now).label).toBe(
      'Previous 7 Days',
    )
    expect(noteDateGroup(new Date(2027, 0, 7, 23, 59).getTime(), now).label).toBe(
      'Previous 30 Days',
    )
    expect(noteDateGroup(new Date(2026, 11, 16, 0, 0).getTime(), now).label).toBe(
      'Previous 30 Days',
    )
    expect(noteDateGroup(new Date(2026, 11, 15, 23, 59).getTime(), now).label).toBe(
      'December 2026',
    )
    expect(noteDateGroup(new Date(2026, 10, 20, 12, 0).getTime(), now).key).toBe(
      'month-2026-10',
    )
  })

  it('sorts notes newest-first and keeps groups in chronological order', () => {
    const groups = groupNotesByDate(
      [
        note('older', new Date(2026, 10, 2, 12).getTime()),
        note('today-early', new Date(2027, 0, 15, 8).getTime()),
        note('week', new Date(2027, 0, 12, 9).getTime()),
        note('today-late', new Date(2027, 0, 15, 11).getTime()),
        note('recent', new Date(2026, 11, 20, 9).getTime()),
        note('dec', new Date(2026, 11, 10, 9).getTime()),
        note('nov-late', new Date(2026, 10, 20, 9).getTime()),
        note('nov-early', new Date(2026, 10, 1, 9).getTime()),
      ],
      now,
    )

    expect(groups.map((group) => group.label)).toEqual([
      'Today',
      'Previous 7 Days',
      'Previous 30 Days',
      'December 2026',
      'November 2026',
    ])
    expect(groups[0].notes.map((n) => n.id)).toEqual(['today-late', 'today-early'])
    expect(groups[2].notes.map((n) => n.id)).toEqual(['recent'])
    expect(groups[3].notes.map((n) => n.id)).toEqual(['dec'])
    expect(groups[4].notes.map((n) => n.id)).toEqual(['nov-late', 'older', 'nov-early'])
  })

  it('handles empty lists and invalid timestamps without throwing', () => {
    expect(groupNotesByDate([], now)).toEqual([])
    expect(noteDateGroup(Number.NaN, now).key).toMatch(/^month-/)
  })
})
