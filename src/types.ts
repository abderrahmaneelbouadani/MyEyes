export type Theme = 'dark' | 'light'

export type PasswordCategory =
  | 'Social Media'
  | 'Banking'
  | 'Work'
  | 'Education'
  | 'Shopping'
  | 'Entertainment'
  | 'Other'

export type NoteCategory =
  | 'Personal'
  | 'Work'
  | 'Education'
  | 'Ideas'
  | 'Important'
  | 'Other'

export type Priority = 'low' | 'medium' | 'high'

export interface BaseRecord {
  id: string
  createdAt: number
  updatedAt: number
}

export interface PasswordEntry extends BaseRecord {
  kind: 'password'
  name: string
  url: string
  username: string
  email: string
  password: string
  category: PasswordCategory
  notes: string
}

export interface Note extends BaseRecord {
  kind: 'note'
  title: string
  content: string
  category: NoteCategory
  pinned: boolean
}

export interface Checklist extends BaseRecord {
  kind: 'checklist'
  name: string
}

export interface Task extends BaseRecord {
  kind: 'task'
  title: string
  checklistId: string
  dueDate: string // YYYY-MM-DD or ''
  priority: Priority
  completed: boolean
  completedAt: number | null
}

export type VaultRecord = PasswordEntry | Note | Checklist | Task
export type RecordKind = VaultRecord['kind']

export const PASSWORD_CATEGORIES: readonly PasswordCategory[] = [
  'Social Media',
  'Banking',
  'Work',
  'Education',
  'Shopping',
  'Entertainment',
  'Other',
] as const

export const NOTE_CATEGORIES: readonly NoteCategory[] = [
  'Personal',
  'Work',
  'Education',
  'Ideas',
  'Important',
  'Other',
] as const

export const PRIORITIES: readonly Priority[] = ['low', 'medium', 'high'] as const

export type TabId = 'home' | 'passwords' | 'notes' | 'tasks' | 'settings'
