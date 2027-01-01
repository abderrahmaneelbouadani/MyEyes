import { useCallback, useEffect, useRef, useState } from 'react'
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

type SplashPhase = 'showing' | 'exiting' | 'done'

/** Brand splash whose eye glides into the Welcome back logo before the overlay clears. */
function SplashOverlay({
  exiting,
  targetSelector,
  onDone,
}: {
  exiting: boolean
  targetSelector: string | null
  onDone: () => void
}) {
  const logoRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!exiting) return
    const reduced = prefersReducedMotion()
    const logo = logoRef.current
    const target = targetSelector
      ? document.querySelector<HTMLElement>(targetSelector)
      : null

    if (!reduced && logo && target) {
      const from = logo.getBoundingClientRect()
      const to = target.getBoundingClientRect()
      if (from.width > 0 && to.width > 0) {
        const rootScale = from.width / (logo.offsetWidth || from.width)
        const dx = (to.left + to.width / 2 - (from.left + from.width / 2)) / rootScale
        const dy = (to.top + to.height / 2 - (from.top + from.height / 2)) / rootScale
        const scale = to.width / from.width
        logo.animate(
          [
            { transform: 'translate(0, 0) scale(1)' },
            { transform: `translate(${dx}px, ${dy}px) scale(${scale})` },
          ],
          {
            duration: 720,
            easing: 'cubic-bezier(0.22, 0.9, 0.24, 1)',
            fill: 'forwards',
          },
        )
      }
    }

    const timer = window.setTimeout(onDone, reduced ? 0 : 760)
    return () => window.clearTimeout(timer)
  }, [exiting, targetSelector, onDone])

  return (
    <div
      className={`auth splash splash-overlay${exiting ? ' is-exiting' : ''}`}
      aria-hidden={exiting || undefined}
    >
      <div className="splash-logo" ref={logoRef}>
        <BrandEyeIcon size={120} className="mark" />
      </div>
      <h1 className="lt splash-title" style={{ marginTop: 20 }}>MyEyes</h1>
      <p className="sub splash-sub">Your private space</p>
    </div>
  )
}

function VaultApp() {
  const { status } = useVault()
  const [activeTab, setActiveTab] = useState<TabId>('home')
  const [focusRecord, setFocusRecord] = useState<VaultRecord | null>(null)
  const [createSignals, setCreateSignals] = useState({
    passwords: 0,
    notes: 0,
    tasks: 0,
  })
  const [minElapsed, setMinElapsed] = useState(() => prefersReducedMotion())
  const [splashPhase, setSplashPhase] = useState<SplashPhase>(() =>
    prefersReducedMotion() ? 'done' : 'showing',
  )
  const finishSplash = useCallback(() => setSplashPhase('done'), [])

  // Let the full splash logo animation play before revealing the vault.
  useEffect(() => {
    if (minElapsed) return
    const timer = window.setTimeout(() => setMinElapsed(true), 1400)
    return () => window.clearTimeout(timer)
  }, [minElapsed])

  // Once the vault state is ready, glide the splash eye into its destination.
  useEffect(() => {
    if (splashPhase !== 'showing' || !minElapsed || status === 'loading') return
    const timer = window.setTimeout(() => setSplashPhase('exiting'), 0)
    return () => window.clearTimeout(timer)
  }, [minElapsed, splashPhase, status])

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

  const exiting = splashPhase === 'exiting'
  const showSplash = splashPhase !== 'done'

  if (status === 'loading') {
    return <SplashOverlay exiting={false} targetSelector={null} onDone={finishSplash} />
  }

  if (status === 'setup' || status === 'locked') {
    return (
      <>
        <LockScreen isSetup={status === 'setup'} hideWelcomeMark={exiting} />
        {showSplash && (
          <SplashOverlay
            exiting={exiting}
            targetSelector=".lock-eye-mark"
            onDone={finishSplash}
          />
        )}
      </>
    )
  }

  return (
    <>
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
      {showSplash && (
        <SplashOverlay exiting={exiting} targetSelector={null} onDone={finishSplash} />
      )}
    </>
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
