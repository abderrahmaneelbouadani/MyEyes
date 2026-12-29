import { useMemo } from 'react'
import { useVault } from '../context/VaultContext'
import { formatFullDate, greeting, dueDateLabel } from '../lib/format'
import type { Note, PasswordEntry, TabId, Task, VaultRecord } from '../types'
import {
  BrandEyeIcon,
  CheckIcon,
  ChevronRightIcon,
  NoteIcon,
  PlusIcon,
  SettingsIcon,
  ShieldIcon,
  TasksIcon,
} from '../components/Icons'
import { SectionHeading } from '../components/ui'
import { ServiceIcon } from '../components/ServiceIcon'
import { HomeBackdrop } from '../components/HomeBackdrop'

interface HomeScreenProps {
  onNavigate: (tab: TabId) => void
  onOpenRecord: (record: VaultRecord) => void
  onAddPassword: () => void
  onAddNote: () => void
  onAddTask: () => void
}

interface ActivityItem {
  record: VaultRecord
  timestamp: number
  title: string
  subtitle: string
  kindLabel: string
}

export function HomeScreen({
  onNavigate,
  onOpenRecord,
  onAddPassword,
  onAddNote,
  onAddTask,
}: HomeScreenProps) {
  const { records } = useVault()

  const { passwords, notes, tasks, activity } = useMemo(() => {
    const passwords = records.filter((r): r is PasswordEntry => r.kind === 'password')
    const notes = records.filter((r): r is Note => r.kind === 'note')
    const tasks = records.filter((r): r is Task => r.kind === 'task')

    const items: ActivityItem[] = [
      ...passwords.map((entry) => ({
        record: entry,
        timestamp: entry.updatedAt,
        title: entry.name,
        subtitle: entry.username || entry.email || entry.category,
        kindLabel: 'Password',
      })),
      ...notes.map((note) => ({
        record: note,
        timestamp: note.updatedAt,
        title: note.title || 'Untitled note',
        subtitle: note.content.replace(/\s+/g, ' ').slice(0, 70) || note.category,
        kindLabel: 'Note',
      })),
      ...tasks.map((task) => ({
        record: task,
        timestamp: task.updatedAt,
        title: task.title,
        subtitle: dueDateLabel(task.dueDate).label || (task.completed ? 'Completed' : 'Task'),
        kindLabel: 'Task',
      })),
    ].sort((a, b) => b.timestamp - a.timestamp)

    return {
      passwords,
      notes,
      tasks,
      activity: items.slice(0, 5),
    }
  }, [records])

  return (
    <div className="screen screen--home">
      <HomeBackdrop />
      <header className="home-hero">
        <div className="home-topbar">
          <div className="home-logo">
            <span className="home-logo-mark" aria-hidden="true">
              <BrandEyeIcon size={20} strokeWidth={2} />
            </span>
            <span className="home-logo-text">MyEyes</span>
          </div>
          <button
            className="icon-btn icon-btn--tinted"
            type="button"
            onClick={() => onNavigate('settings')}
            aria-label="Settings"
          >
            <SettingsIcon size={19} />
          </button>
        </div>

        <p className="home-greeting">{greeting()} · {formatFullDate()}</p>
        <h1 className="home-heading">
          Your space,
          <br />
          in focus.
        </h1>

        <div className="stats-grid" role="group" aria-label="Vault summary">
          <button className="stat-card" type="button" onClick={() => onNavigate('passwords')}>
            <span className="stat-icon"><ShieldIcon size={17} /></span>
            <span className="stat-value">{passwords.length}</span>
            <span className="stat-label">Passwords</span>
          </button>
          <button className="stat-card" type="button" onClick={() => onNavigate('notes')}>
            <span className="stat-icon"><NoteIcon size={17} /></span>
            <span className="stat-value">{notes.length}</span>
            <span className="stat-label">Notes</span>
          </button>
          <button className="stat-card" type="button" onClick={() => onNavigate('tasks')}>
            <span className="stat-icon"><TasksIcon size={17} /></span>
            <span className="stat-value">{tasks.length}</span>
            <span className="stat-label">Tasks</span>
          </button>
        </div>
      </header>

      <section className="section">
        <SectionHeading title="Quick Access" />
        <div className="quick-actions">
          <button className="quick-action" type="button" onClick={onAddPassword}>
            <span className="quick-action-icon"><PlusIcon size={20} /></span>
            <span className="quick-action-meta">
              <span className="quick-action-title">Add Password</span>
              <span className="quick-action-sub">Save a new account</span>
            </span>
            <ChevronRightIcon size={17} className="chevron" />
          </button>
          <button className="quick-action" type="button" onClick={onAddNote}>
            <span className="quick-action-icon"><NoteIcon size={19} /></span>
            <span className="quick-action-meta">
              <span className="quick-action-title">New Note</span>
              <span className="quick-action-sub">Write something private</span>
            </span>
            <ChevronRightIcon size={17} className="chevron" />
          </button>
          <button className="quick-action" type="button" onClick={onAddTask}>
            <span className="quick-action-icon"><TasksIcon size={19} /></span>
            <span className="quick-action-meta">
              <span className="quick-action-title">Add Task</span>
              <span className="quick-action-sub">Plan what’s next</span>
            </span>
            <ChevronRightIcon size={17} className="chevron" />
          </button>
        </div>
      </section>

      <section className="section">
        <SectionHeading
          title="Recent Activity"
          action={
            activity.length > 0 ? (
              <button className="link-btn" type="button" onClick={() => onNavigate('passwords')}>
                View vault <ChevronRightIcon size={15} />
              </button>
            ) : undefined
          }
        />
        {activity.length === 0 ? (
          <div className="mini-empty">
            <ShieldIcon size={18} />
            <span>Your recent passwords, notes, and tasks will appear here.</span>
          </div>
        ) : (
          <div className="card-list">
            {activity.map((item) => {
              const { record } = item
              return (
                <button
                  key={record.id}
                  type="button"
                  className="list-row"
                  onClick={() => onOpenRecord(record)}
                >
                  {record.kind === 'password' ? (
                    <ServiceIcon name={record.name} hint={record.url} size={42} />
                  ) : (
                    <span className="activity-icon activity-icon--purple">
                      {record.kind === 'note' ? (
                        <NoteIcon size={18} />
                      ) : record.kind === 'task' && record.completed ? (
                        <CheckIcon size={18} />
                      ) : (
                        <TasksIcon size={18} />
                      )}
                    </span>
                  )}
                  <span className="list-row-main">
                    <span className="list-row-title">{item.title}</span>
                    <span className="list-row-sub">{item.subtitle}</span>
                  </span>
                  <span className="chip chip--subtle">{item.kindLabel}</span>
                  <ChevronRightIcon size={16} className="chevron" />
                </button>
              )
            })}
          </div>
        )}
      </section>
    </div>
  )
}
