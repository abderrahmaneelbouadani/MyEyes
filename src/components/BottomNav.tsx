import {
  HomeIcon,
  NoteIcon,
  SettingsIcon,
  ShieldIcon,
  TasksIcon,
} from './Icons'
import type { TabId } from '../types'

const TABS: Array<{ id: TabId; label: string; Icon: typeof HomeIcon }> = [
  { id: 'home', label: 'Home', Icon: HomeIcon },
  { id: 'passwords', label: 'Vault', Icon: ShieldIcon },
  { id: 'notes', label: 'Notes', Icon: NoteIcon },
  { id: 'tasks', label: 'Tasks', Icon: TasksIcon },
  { id: 'settings', label: 'Settings', Icon: SettingsIcon },
]

interface BottomNavProps {
  active: TabId
  onSelect: (tab: TabId) => void
}

export function BottomNav({ active, onSelect }: BottomNavProps) {
  return (
    <nav className="bottom-nav" aria-label="Main navigation">
      <div className="bottom-nav-inner">
        {TABS.map(({ id, label, Icon }) => {
          const isActive = active === id
          return (
            <button
              key={id}
              type="button"
              className={`nav-item ${isActive ? 'nav-item--active' : ''}`}
              onClick={() => onSelect(id)}
              aria-current={isActive ? 'page' : undefined}
              aria-label={label}
            >
              <span className="nav-icon">
                <Icon size={22} />
                <span className="nav-indicator" aria-hidden="true" />
              </span>
              <span className="nav-label">{label}</span>
            </button>
          )
        })}
      </div>
    </nav>
  )
}
