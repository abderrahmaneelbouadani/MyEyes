import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import type { Theme } from '../types'
import { getStoredTheme, saveTheme } from '../lib/settings'

interface ThemeContextValue {
  theme: Theme
  setTheme: (theme: Theme) => void
  toggleTheme: () => void
}

const ThemeContext = createContext<ThemeContextValue | null>(null)

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setThemeState] = useState<Theme>(() => {
    const initial = getStoredTheme()
    document.documentElement.dataset.theme = initial
    return initial
  })

  const setTheme = (next: Theme) => {
    setThemeState(next)
    document.documentElement.dataset.theme = next
    saveTheme(next)
  }

  useEffect(() => {
    const mq = window.matchMedia('(prefers-color-scheme: dark)')
    const onChange = () => {
      // Follow system theme only if user has not explicitly chosen one.
      try {
        if (localStorage.getItem('myeyes:theme')) return
      } catch {
        return
      }
      const next: Theme = mq.matches ? 'dark' : 'light'
      setThemeState(next)
      document.documentElement.dataset.theme = next
    }
    mq.addEventListener?.('change', onChange)
    return () => mq.removeEventListener?.('change', onChange)
  }, [])

  return (
    <ThemeContext.Provider
      value={{ theme, setTheme, toggleTheme: () => setTheme(theme === 'dark' ? 'light' : 'dark') }}
    >
      {children}
    </ThemeContext.Provider>
  )
}

export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext)
  if (!ctx) throw new Error('useTheme must be used inside ThemeProvider')
  return ctx
}
