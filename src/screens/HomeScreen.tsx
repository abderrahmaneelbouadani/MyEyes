import { useMemo, useState } from 'react'
import { useVault } from '../context/VaultContext'
import { useToast } from '../context/ToastContext'
import { copyToClipboard } from '../lib/clipboard'
import { greeting } from '../lib/format'
import { estimatePasswordStrength } from '../lib/generator'
import type { Note, PasswordEntry, TabId, Task, VaultRecord } from '../types'
import { Sheet } from '../components/Sheet'
import { PasswordGenerator } from '../components/PasswordGenerator'
import { EmptyState } from '../components/EmptyState'
import {
  BrandEyeIcon,
  ChevronRightIcon,
  ListPlusIcon,
  PlusIcon,
  SettingsIcon,
  ShieldAlertIcon,
  ShieldCheckIcon,
  SparkleIcon,
  SquarePenIcon,
  VaultIcon,
  WandSparklesIcon,
} from '../components/Icons'
import { AccountRow, NoteCard, TaskRow } from '../components/Rows'
import { useCountUp, useScreenMotion } from '../components/motion'

interface HomeScreenProps {
  onNavigate: (tab: TabId) => void
  onOpenRecord: (record: VaultRecord) => void
  onAddPassword: () => void
  onAddNote: () => void
  onAddTask: () => void
}

const DATE_LABEL = new Intl.DateTimeFormat('en-GB', {
  weekday: 'long',
  month: 'long',
  day: 'numeric',
})
  .format(new Date())
  .replace(' ', ', ')

export function HomeScreen({
  onNavigate,
  onOpenRecord,
  onAddPassword,
  onAddNote,
  onAddTask,
}: HomeScreenProps) {
  const { records, saveRecord, clipboardAutoClear } = useVault()
  const { notify } = useToast()
  const [generatorOpen, setGeneratorOpen] = useState(false)
  const screenRef = useScreenMotion({ route: 'home', depth: 0 })

  const { passwords, notes, tasks, pending, upcoming, pinned, recent } = useMemo(() => {
    const passwords = records.filter((r): r is PasswordEntry => r.kind === 'password')
    const notes = records.filter((r): r is Note => r.kind === 'note')
    const tasks = records.filter((r): r is Task => r.kind === 'task')
    const pending = tasks.filter((t) => !t.completed)
    const upcoming = [...pending]
      .sort((a, b) => (a.dueDate || '9999').localeCompare(b.dueDate || '9999'))
      .slice(0, 3)
    const pinned = notes.filter((n) => n.pinned).slice(0, 2)
    const recent = [...passwords].sort((a, b) => b.updatedAt - a.updatedAt).slice(0, 3)
    return { passwords, notes, tasks, pending, upcoming, pinned, recent }
  }, [records])

  const weak = passwords.filter((p) => estimatePasswordStrength(p.password).score < 3).length
  const blank = !passwords.length && !notes.length && !tasks.length
  const passwordCount = useCountUp(passwords.length)
  const noteCount = useCountUp(notes.length)
  const pendingCount = useCountUp(pending.length)

  const toggleTask = async (task: Task) => {
    await saveRecord({ ...task, completed: !task.completed, updatedAt: Date.now() })
  }

  const copyPassword = async (entry: PasswordEntry) => {
    const result = await copyToClipboard(entry.password, clipboardAutoClear)
    if (result.ok) {
      notify(
        result.clearScheduled
          ? 'Password copied · clipboard clears automatically in 20s (not guaranteed on iOS)'
          : 'Password copied to clipboard',
        'success',
      )
    } else {
      notify('Could not access clipboard', 'error')
    }
  }

  return (
    <div className="screen" ref={screenRef}>
      <main className="scroll">
        <div className="large-head" style={{ paddingBottom: 4 }}>
          <div className="brand">
            <BrandEyeIcon size={48} />
            MyEyes
          </div>
          <button
            className="ibtn filled"
            type="button"
            onClick={() => onNavigate('settings')}
            aria-label="Profile and settings"
          >
            <SettingsIcon size={20} />
          </button>
        </div>
        <p className="greet">
          {greeting()} <span aria-hidden="true">👋</span>
        </p>
        <h1 className="hero">
          Your space,
          <br />
          in focus.
        </h1>
        <p className="cap">{DATE_LABEL}</p>

        {blank ? (
          <EmptyState
            icon={<SparkleIcon size={32} />}
            title="Your space is ready"
            description="Add a password, note or task to begin."
            action={
              <button className="btn btn--primary" type="button" onClick={onAddPassword}>
                <PlusIcon size={20} />
                Add first password
              </button>
            }
          />
        ) : (
          <>
            <button className="status" type="button" onClick={() => onNavigate('passwords')}>
              <span className={weak ? 'warn' : 'ok'}>
                {weak ? <ShieldAlertIcon size={24} /> : <ShieldCheckIcon size={24} />}
              </span>
              <span className="grow" style={{ display: 'block' }}>
                <span style={{ display: 'block', fontWeight: 600 }}>
                  {weak
                    ? `${weak} weak password${weak > 1 ? 's' : ''}`
                    : 'No weak passwords'}
                </span>
                <span className="cap">
                  {weak ? 'Review and replace' : 'All saved passwords pass the check'}
                </span>
              </span>
              <ChevronRightIcon size={20} className="muted" />
            </button>

            <div className="group stats" role="group" aria-label="Vault summary">
              <button type="button" onClick={() => onNavigate('passwords')}>
                <b>{passwordCount}</b>
                <span className="cap">Passwords</span>
              </button>
              <button type="button" onClick={() => onNavigate('notes')}>
                <b>{noteCount}</b>
                <span className="cap">Notes</span>
              </button>
              <button type="button" onClick={() => onNavigate('tasks')}>
                <b>{pendingCount}</b>
                <span className="cap">Pending</span>
              </button>
            </div>

            <div className="quick">
              <button
                className="tile"
                type="button"
                onClick={onAddPassword}
                aria-label="New Password"
              >
                <VaultIcon size={24} />
                Password
              </button>
              <button className="tile" type="button" onClick={onAddNote} aria-label="New Note">
                <SquarePenIcon size={24} />
                Note
              </button>
              <button className="tile" type="button" onClick={onAddTask} aria-label="New Task">
                <ListPlusIcon size={24} />
                Task
              </button>
              <button
                className="tile"
                type="button"
                onClick={() => setGeneratorOpen(true)}
                aria-label="Generate password"
              >
                <WandSparklesIcon size={24} />
                Generate
              </button>
            </div>

            <h3 className="sec">
              Upcoming
              <button className="tbtn" type="button" onClick={() => onNavigate('tasks')}>
                See all
              </button>
            </h3>
            <div className="group">
              {upcoming.length ? (
                upcoming.map((task) => (
                  <TaskRow
                    key={task.id}
                    task={task}
                    onToggle={() => toggleTask(task)}
                    onOpen={() => onOpenRecord(task)}
                  />
                ))
              ) : (
                <div className="li sub">Nothing pending.</div>
              )}
            </div>

            {pinned.length > 0 && (
              <>
                <h3 className="sec">
                  Pinned notes
                  <button className="tbtn" type="button" onClick={() => onNavigate('notes')}>
                    See all
                  </button>
                </h3>
                <div className="cards2">
                  {pinned.map((note) => (
                    <NoteCard key={note.id} note={note} onOpen={() => onOpenRecord(note)} />
                  ))}
                </div>
              </>
            )}

            {recent.length > 0 && (
              <>
                <h3 className="sec">Recently opened</h3>
                <div className="group">
                  {recent.map((entry) => (
                    <AccountRow
                      key={entry.id}
                      entry={entry}
                      onOpen={() => onOpenRecord(entry)}
                      onCopy={() => void copyPassword(entry)}
                    />
                  ))}
                </div>
              </>
            )}
          </>
        )}
      </main>

      <Sheet open={generatorOpen} onClose={() => setGeneratorOpen(false)} title="Generator">
        <PasswordGenerator />
      </Sheet>
    </div>
  )
}
