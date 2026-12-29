import type { Theme } from '../types'

const PREFIX = 'myeyes:'
export const THEME_KEY = `${PREFIX}theme`
export const AUTO_LOCK_KEY = `${PREFIX}autoLockMinutes`
export const CLIPBOARD_CLEAR_KEY = `${PREFIX}clipboardAutoClear`

export const AUTO_LOCK_OPTIONS = [1, 2, 5, 10, 15, 30, 0] as const
export type AutoLockMinutes = (typeof AUTO_LOCK_OPTIONS)[number]

function read(key: string): string | null {
  try {
    return localStorage.getItem(key)
  } catch {
    return null
  }
}

function write(key: string, value: string): void {
  try {
    localStorage.setItem(key, value)
  } catch {
    // Ignore storage restrictions (private mode, etc.)
  }
}

export function getStoredTheme(): Theme {
  const value = read(THEME_KEY)
  if (value === 'dark' || value === 'light') return value
  return typeof window !== 'undefined' &&
    window.matchMedia?.('(prefers-color-scheme: light)').matches
    ? 'light'
    : 'dark'
}

export function saveTheme(theme: Theme): void {
  write(THEME_KEY, theme)
  document.documentElement.dataset.theme = theme
  const meta = document.querySelector('meta[name="theme-color"]')
  if (meta) meta.setAttribute('content', theme === 'dark' ? '#0b0b10' : '#f5f5f9')
}

export function getAutoLockMinutes(): AutoLockMinutes {
  const raw = read(AUTO_LOCK_KEY)
  if (raw === null) return 5
  const value = Number(raw)
  return (AUTO_LOCK_OPTIONS as readonly number[]).includes(value)
    ? (value as AutoLockMinutes)
    : 5
}

export function saveAutoLockMinutes(minutes: AutoLockMinutes): void {
  write(AUTO_LOCK_KEY, String(minutes))
}

export function getClipboardAutoClear(): boolean {
  return read(CLIPBOARD_CLEAR_KEY) !== 'false'
}

export function saveClipboardAutoClear(enabled: boolean): void {
  write(CLIPBOARD_CLEAR_KEY, String(enabled))
}
