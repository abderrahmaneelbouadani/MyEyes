import { useEffect, useRef, useState } from 'react'
import {
  HomeIcon,
  NoteIcon,
  SettingsIcon,
  TasksIcon,
  VaultIcon,
} from './Icons'
import { prefersReducedMotion } from './motion'
import type { TabId } from '../types'

const TABS: Array<{ id: TabId; label: string; Icon: typeof HomeIcon }> = [
  { id: 'home', label: 'Home', Icon: HomeIcon },
  { id: 'passwords', label: 'Vault', Icon: VaultIcon },
  { id: 'notes', label: 'Notes', Icon: NoteIcon },
  { id: 'tasks', label: 'Tasks', Icon: TasksIcon },
  { id: 'settings', label: 'Settings', Icon: SettingsIcon },
]

interface BottomNavProps {
  active: TabId
  onSelect: (tab: TabId) => void
}

export function BottomNav({ active, onSelect }: BottomNavProps) {
  const [bounce, setBounce] = useState<TabId | null>(null)
  const previous = useRef(active)

  useEffect(() => {
    if (previous.current === active) return
    previous.current = active
    if (prefersReducedMotion()) return
    setBounce(active)
    const timer = window.setTimeout(() => setBounce(null), 420)
    return () => window.clearTimeout(timer)
  }, [active])

  return (
    <nav className="tabbar" aria-label="Main">
      {TABS.map(({ id, label, Icon }) => {
        const isActive = active === id
        return (
          <button
            key={id}
            type="button"
            className={bounce === id ? 'bounce' : undefined}
            onClick={() => onSelect(id)}
            aria-current={isActive ? 'page' : undefined}
          >
            <Icon size={24} />
            <span>{label}</span>
          </button>
        )
      })}
    </nav>
  )
}
