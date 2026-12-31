import { useEffect, useState } from 'react'
import { ThemeProvider } from './context/ThemeContext'
import { ToastProvider } from './context/ToastContext'
import { VaultProvider, useVault } from './context/VaultContext'
import { BottomNav } from './components/BottomNav'
import { LockScreen } from './components/LockScreen'
import { BrandEyeIcon } from './components/Icons'
import { prefersReducedMotion } from './components/motion'
import { HomeScreen } from './screens/HomeScreen'
import { PasswordsScreen } from './screens/PasswordsScreen'
import { NotesScreen } from './screens/NotesScreen'
import { TasksScreen } from './screens/TasksScreen'
import { SettingsScreen } from './screens/SettingsScreen'
import type { TabId, VaultRecord } from './types'

function VaultApp() {
  const { status } = useVault()
  const [activeTab, setActiveTab] = useState<TabId>('home')
  const [focusRecord, setFocusRecord] = useState<VaultRecord | null>(null)
  const [createSignals, setCreateSignals] = useState({
    passwords: 0,
    notes: 0,
    tasks: 0,
  })
  const [splashDone, setSplashDone] = useState(false)

  // Let the full splash logo animation play before revealing the vault.
  useEffect(() => {
    if (prefersReducedMotion()) {
      setSplashDone(true)
      return
    }
    const timer = window.setTimeout(() => setSplashDone(true), 1400)
    return () => window.clearTimeout(timer)
  }, [])

  const consumeFocus = () => setFocusRecord(null)

  const openRecord = (record: VaultRecord) => {
    const tab: TabId =
      record.kind === 'password'
        ? 'passwords'
        : record.kind === 'note'
          ? 'notes'
          : 'tasks'
    setActiveTab(tab)
    setFocusRecord(record)
  }

  const addPassword = () => {
    setActiveTab('passwords')
    setCreateSignals((s) => ({ ...s, passwords: s.passwords + 1 }))
  }
  const addNote = () => {
    setActiveTab('notes')
    setCreateSignals((s) => ({ ...s, notes: s.notes + 1 }))
  }
  const addTask = () => {
    setActiveTab('tasks')
    setCreateSignals((s) => ({ ...s, tasks: s.tasks + 1 }))
  }
  const consumeCreate = (kind: 'passwords' | 'notes' | 'tasks') => {
    setCreateSignals((s) => (s[kind] ? { ...s, [kind]: 0 } : s))
  }

  if (status === 'loading' || !splashDone) {
    return (
      <div className="auth splash">
        <BrandEyeIcon size={120} className="mark" />
        <h1 className="lt" style={{ marginTop: 20 }}>MyEyes</h1>
        <p className="sub">Your private space</p>
      </div>
    )
  }

  if (status === 'setup' || status === 'locked') {
    return <LockScreen isSetup={status === 'setup'} />
  }

  return (
    <div className="app-shell">
      <main className="app-main" id="main-content">
        {activeTab === 'home' && (
          <HomeScreen
            onNavigate={setActiveTab}
            onOpenRecord={openRecord}
            onAddPassword={addPassword}
            onAddNote={addNote}
            onAddTask={addTask}
          />
        )}
        {activeTab === 'passwords' && (
          <PasswordsScreen
            createRequest={createSignals.passwords}
            focusRecord={focusRecord}
            onConsumeFocus={consumeFocus}
            onConsumeCreate={() => consumeCreate('passwords')}
          />
        )}
        {activeTab === 'notes' && (
          <NotesScreen
            createRequest={createSignals.notes}
            focusRecord={focusRecord}
            onConsumeFocus={consumeFocus}
            onConsumeCreate={() => consumeCreate('notes')}
          />
        )}
        {activeTab === 'tasks' && (
          <TasksScreen
            createRequest={createSignals.tasks}
            focusRecord={focusRecord}
            onConsumeFocus={consumeFocus}
            onConsumeCreate={() => consumeCreate('tasks')}
          />
        )}
        {activeTab === 'settings' && <SettingsScreen />}
      </main>
      <BottomNav active={activeTab} onSelect={setActiveTab} />
    </div>
  )
}

export default function App() {
  return (
    <ThemeProvider>
      <ToastProvider>
        <VaultProvider>
          <VaultApp />
        </VaultProvider>
      </ToastProvider>
    </ThemeProvider>
  )
}
