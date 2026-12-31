import { useEffect, useMemo, useState, type FormEvent, type ReactNode } from 'react'
import { useVault } from '../context/VaultContext'
import { useToast } from '../context/ToastContext'
import { copyToClipboard } from '../lib/clipboard'
import { createId, displayUrl, formatDateTime, formatShortDate, safeExternalUrl } from '../lib/format'
import { estimatePasswordStrength } from '../lib/generator'
import { SOCIAL_SERVICES } from '../lib/social'
import {
  PASSWORD_CATEGORIES,
  type PasswordCategory,
  type PasswordEntry,
  type VaultRecord,
} from '../types'
import { Header } from '../components/Header'
import { Sheet } from '../components/Sheet'
import { ConfirmDialog } from '../components/ConfirmDialog'
import { EmptyState } from '../components/EmptyState'
import { PasswordGenerator } from '../components/PasswordGenerator'
import { CategoryIcon } from '../components/CategoryIcon'
import { ServiceIcon } from '../components/ServiceIcon'
import {
  AccountRow,
  AccountTile,
  CopyButton,
  NavBack,
  StrengthMeter,
} from '../components/Rows'
import { useScreenMotion } from '../components/motion'
import {
  CircleAlertIcon,
  ExternalLinkIcon,
  EyeIcon,
  EyeOffIcon,
  LockIcon,
  PlusIcon,
  SearchIcon,
  SearchXIcon,
  ShieldIcon,
  TrashIcon,
  WandSparklesIcon,
  XIcon,
} from '../components/Icons'

interface PasswordsScreenProps {
  createRequest: number
  focusRecord: VaultRecord | null
  onConsumeFocus: () => void
  onConsumeCreate: () => void
}

interface FormState {
  name: string
  url: string
  username: string
  email: string
  password: string
  category: PasswordCategory
  notes: string
}

const EMPTY_FORM: FormState = {
  name: '',
  url: '',
  username: '',
  email: '',
  password: '',
  category: 'Other',
  notes: '',
}

const SOCIAL: PasswordCategory[] = ['Social Media']
const OTHER_CATEGORIES = PASSWORD_CATEGORIES.filter((c) => c !== 'Social Media')

export function PasswordsScreen({
  createRequest,
  focusRecord,
  onConsumeFocus,
  onConsumeCreate,
}: PasswordsScreenProps) {
  const { records, saveRecord, deleteVaultRecord, clipboardAutoClear, lock } = useVault()
  const { notify } = useToast()
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState<'All' | 'Weak' | PasswordCategory>('All')
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [revealed, setRevealed] = useState<Set<string>>(() => new Set())
  const [editing, setEditing] = useState<PasswordEntry | null>(null)
  const [editorOpen, setEditorOpen] = useState(false)
  const [form, setForm] = useState<FormState>(EMPTY_FORM)
  const [formError, setFormError] = useState('')
  const [saving, setSaving] = useState(false)
  const [showGenerator, setShowGenerator] = useState(false)
  const [formReveal, setFormReveal] = useState(false)
  const [generatorSheet, setGeneratorSheet] = useState(false)
  const [deleteTarget, setDeleteTarget] = useState<PasswordEntry | null>(null)

  const openEditor = (entry: PasswordEntry | null, prefill?: Partial<FormState>) => {
    setEditing(entry)
    setEditorOpen(true)
    setForm(
      entry
        ? {
            name: entry.name,
            url: entry.url,
            username: entry.username,
            email: entry.email,
            password: entry.password,
            category: entry.category,
            notes: entry.notes,
          }
        : {
            ...EMPTY_FORM,
            category: category === 'All' || category === 'Weak' ? 'Other' : category,
            ...prefill,
          },
    )
    setFormError('')
    setShowGenerator(false)
    setFormReveal(false)
  }

  useEffect(() => {
    if (createRequest > 0) {
      setSelectedId(null)
      openEditor(null)
      onConsumeCreate()
    }
  }, [createRequest, onConsumeCreate])

  useEffect(() => {
    if (focusRecord?.kind === 'password') {
      setSelectedId(focusRecord.id)
      setRevealed((prev) => {
        const next = new Set(prev)
        next.delete(focusRecord.id)
        return next
      })
      onConsumeFocus()
    }
  }, [focusRecord, onConsumeFocus])

  const entries = useMemo(
    () =>
      records
        .filter((r): r is PasswordEntry => r.kind === 'password')
        .sort((a, b) => b.updatedAt - a.updatedAt),
    [records],
  )

  const selected = useMemo(
    () => entries.find((e) => e.id === selectedId) ?? null,
    [entries, selectedId],
  )
  const screenRef = useScreenMotion({
    route: editorOpen
      ? 'vault:form'
      : selected
        ? `vault:account:${selected.id}`
        : 'vault:list',
    depth: editorOpen ? 2 : selected ? 1 : 0,
    filter: editorOpen || selected ? '' : category,
  })

  const availableCategories = useMemo(() => {
    const used = new Set(entries.map((e) => e.category))
    return ['All', ...PASSWORD_CATEGORIES.filter((c) => used.has(c)), 'Weak'] as Array<'All' | 'Weak' | PasswordCategory>
  }, [entries])

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return entries.filter((entry) => {
      if (category === 'Weak' && estimatePasswordStrength(entry.password).score >= 3) return false
      if (category !== 'All' && category !== 'Weak' && entry.category !== category) return false
      if (!q) return true
      return [entry.name, entry.url, entry.username, entry.email, entry.category, entry.notes]
        .join(' ')
        .toLowerCase()
        .includes(q)
    })
  }, [entries, query, category])

  const copyValue = async (value: string, label: string) => {
    if (!value) return
    const result = await copyToClipboard(value, clipboardAutoClear)
    if (result.ok) {
      notify(
        result.clearScheduled
          ? `${label} copied · clipboard auto-clears in 20s (not guaranteed on iOS)`
          : `${label} copied`,
        'success',
      )
    } else {
      notify('Clipboard access denied', 'error')
    }
  }

  const toggleReveal = (id: string) => {
    setRevealed((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  const openSocialService = (service: (typeof SOCIAL_SERVICES)[number]) => {
    const existing = entries.find(
      (entry) =>
        entry.name.toLowerCase() === service.name.toLowerCase() ||
        entry.url.toLowerCase().includes(new URL(service.url).hostname.replace('www.', '')),
    )
    if (existing) {
      setSelectedId(existing.id)
      setRevealed((prev) => {
        const next = new Set(prev)
        next.delete(existing.id)
        return next
      })
      return
    }
    setSelectedId(null)
    openEditor(null, {
      name: service.name,
      url: service.url,
      category: 'Social Media' as PasswordCategory,
    })
  }

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setFormError('')
    if (!form.name.trim()) {
      setFormError('Enter a website or app name')
      return
    }
    if (!form.password) {
      setFormError('Enter a password (or generate one)')
      return
    }
    if (form.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) {
      setFormError('Enter a valid email address')
      return
    }
    if (form.url && !safeExternalUrl(form.url)) {
      setFormError('Enter a valid website URL')
      return
    }
    setSaving(true)
    try {
      const now = Date.now()
      const entry: PasswordEntry = {
        id: editing?.id ?? createId(),
        kind: 'password',
        name: form.name.trim(),
        url: form.url.trim(),
        username: form.username.trim(),
        email: form.email.trim(),
        password: form.password,
        category: form.category,
        notes: form.notes,
        createdAt: editing?.createdAt ?? now,
        updatedAt: now,
      }
      await saveRecord(entry)
      setEditorOpen(false)
      setForm(EMPTY_FORM)
      notify(editing ? 'Account updated' : 'Account saved', 'success')
    } catch {
      setFormError('Could not save account')
    } finally {
      setSaving(false)
    }
  }

  const confirmDelete = async () => {
    if (!deleteTarget) return
    try {
      await deleteVaultRecord(deleteTarget.id)
      setDeleteTarget(null)
      setEditorOpen(false)
      if (selectedId === deleteTarget.id) setSelectedId(null)
      notify('Account deleted', 'success')
    } catch {
      notify('Could not delete account', 'error')
    }
  }

  const deleteDialog = (
    <ConfirmDialog
      open={deleteTarget !== null}
      title="Delete this account?"
      message="This cannot be undone."
      confirmLabel="Delete account"
      danger
      onConfirm={confirmDelete}
      onCancel={() => setDeleteTarget(null)}
    />
  )

  const editorSheet = editorOpen && (
    <div className="screen editor-screen" ref={screenRef}>
      <Header
        left={
          <button className="tbtn" type="button" onClick={() => setEditorOpen(false)}>
            Cancel
          </button>
        }
        title={editing ? 'Edit password' : 'New password'}
        right={
          <button
            className="tbtn strong"
            type="submit"
            form="password-form"
            disabled={saving}
          >
            {saving ? 'Saving…' : 'Save'}
          </button>
        }
      />
      <main className="scroll">
        {formError && (
          <div className="banner bad-c" role="alert">
            <CircleAlertIcon size={20} />
            <span>{formError}</span>
          </div>
        )}
        <form id="password-form" className="form" onSubmit={(e) => void submit(e)}>
          <div className="field">
            <label htmlFor="pwd-name">Website name</label>
            <div className="input">
              <input
                id="pwd-name"
                value={form.name}
                onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
                placeholder="e.g. Aurora Mail"
                required
                autoComplete="off"
              />
            </div>
          </div>

          <div className="field">
            <label htmlFor="pwd-url">Website URL</label>
            <div className="input">
              <input
                id="pwd-url"
                type="url"
                value={form.url}
                onChange={(e) => setForm((p) => ({ ...p, url: e.target.value }))}
                placeholder="example.com"
                autoComplete="off"
                inputMode="url"
              />
            </div>
          </div>

          <div className="field">
            <label htmlFor="pwd-username">Username</label>
            <div className="input">
              <input
                id="pwd-username"
                value={form.username}
                onChange={(e) => setForm((p) => ({ ...p, username: e.target.value }))}
                placeholder="Username"
                autoComplete="off"
              />
            </div>
          </div>

          <div className="field">
            <label htmlFor="pwd-email">Email</label>
            <div className="input">
              <input
                id="pwd-email"
                type="email"
                value={form.email}
                onChange={(e) => setForm((p) => ({ ...p, email: e.target.value }))}
                placeholder="name@example.com"
                autoComplete="off"
                inputMode="email"
              />
            </div>
          </div>

          <div className="field">
            <label htmlFor="pwd-password">Password</label>
            <div className="input">
              <input
                id="pwd-password"
                type={formReveal ? 'text' : 'password'}
                value={form.password}
                onChange={(e) => setForm((p) => ({ ...p, password: e.target.value }))}
                placeholder="Required"
                required
                autoComplete="new-password"
              />
              <button
                className="ibtn"
                type="button"
                onClick={() => setFormReveal((v) => !v)}
                aria-label={formReveal ? 'Hide password' : 'Show password'}
              >
                {formReveal ? <EyeOffIcon size={20} /> : <EyeIcon size={20} />}
              </button>
              <button
                className="ibtn"
                type="button"
                onClick={() => setShowGenerator((v) => !v)}
                aria-label={showGenerator ? 'Hide generator' : 'Generate password'}
              >
                <WandSparklesIcon size={20} />
              </button>
            </div>
          </div>

          <StrengthMeter password={form.password} />

          {showGenerator && (
            <div className="generator-box">
              <PasswordGenerator onUse={(pwd) => setForm((p) => ({ ...p, password: pwd }))} />
            </div>
          )}

          <div className="field">
            <label>Social media</label>
            <div className="chips wrap">
              {SOCIAL.map((c) => (
                <button
                  key={c}
                  className="chip"
                  type="button"
                  onClick={() => setForm((p) => ({ ...p, category: c as PasswordCategory }))}
                  aria-pressed={form.category === c}
                >
                  {c}
                </button>
              ))}
            </div>
          </div>

          <div className="field">
            <label>Other categories</label>
            <div className="chips wrap">
              {OTHER_CATEGORIES.map((c) => (
                <button
                  key={c}
                  className="chip"
                  type="button"
                  onClick={() => setForm((p) => ({ ...p, category: c }))}
                  aria-pressed={form.category === c}
                >
                  {c}
                </button>
              ))}
            </div>
          </div>

          <div className="field">
            <label htmlFor="pwd-notes">Notes</label>
            <div className="input">
              <textarea
                id="pwd-notes"
                value={form.notes}
                onChange={(e) => setForm((p) => ({ ...p, notes: e.target.value }))}
                placeholder="Optional"
              />
            </div>
          </div>

          {editing && (
            <p className="cap" style={{ marginTop: 16, marginLeft: 4 }}>
              Created {formatDateTime(editing.createdAt)} · Modified {formatDateTime(editing.updatedAt)}
            </p>
          )}
          <button className="btn btn--primary" style={{ marginTop: 24 }} type="submit" disabled={saving}>
            {saving ? 'Saving…' : 'Save password'}
          </button>
        </form>
      </main>
      {deleteDialog}
    </div>
  )

  /* Credential details view */
  if (editorOpen) {
    return editorSheet
  }

  if (selected) {
    const isOpen = revealed.has(selected.id)
    const href = safeExternalUrl(selected.url)
    const row = (k: string, v: ReactNode, btns?: ReactNode, cls = '') => (
      <div className="li">
        <div className="kv">
          <div className="k">{k}</div>
          <div className={`v ${cls}`.trim()}>{v}</div>
        </div>
        {btns}
      </div>
    )
    return (
      <div className="screen detail-view" ref={screenRef}>
        <Header
          left={<NavBack label="Vault" onClick={() => setSelectedId(null)} />}
          right={
            <button className="tbtn" type="button" onClick={() => openEditor(selected)}>
              Edit
            </button>
          }
        />
        <main className="scroll">
          <div className="center">
            <AccountTile name={selected.name} category={selected.category} big />
            <h2 className="t2">{selected.name}</h2>
            <p className="sub">{selected.category}</p>
          </div>
          <div className="group plain" style={{ marginTop: 20 }}>
            {row(
              'Username',
              selected.username || '—',
              <CopyButton
                onCopy={() => void copyValue(selected.username, 'Username')}
                label="Copy username"
                disabled={!selected.username}
              />,
            )}
            {row(
              'Email',
              selected.email || '—',
              <CopyButton
                onCopy={() => void copyValue(selected.email, 'Email')}
                label="Copy email"
                disabled={!selected.email}
              />,
            )}
            {row(
              'Password',
              isOpen ? selected.password : '••••••••••••',
              <>
                <button
                  className="ibtn"
                  type="button"
                  onClick={() => toggleReveal(selected.id)}
                  aria-label={isOpen ? 'Hide password' : 'Reveal password'}
                >
                  {isOpen ? <EyeOffIcon size={20} /> : <EyeIcon size={20} />}
                </button>
                <CopyButton
                  onCopy={() => void copyValue(selected.password, 'Password')}
                  label="Copy password"
                />
              </>,
              'secret',
            )}
            <div className="li" style={{ display: 'block', padding: '8px 16px 12px' }}>
              <StrengthMeter password={selected.password} />
            </div>
            {row(
              'Website',
              displayUrl(selected.url) || '—',
              href ? (
                <a
                  className="ibtn"
                  href={href}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="Open website"
                >
                  <ExternalLinkIcon size={20} />
                </a>
              ) : undefined,
            )}
          </div>
          {selected.notes && (
            <>
              <div className="label">Notes</div>
              <div className="group">
                <div className="li" style={{ whiteSpace: 'pre-wrap' }}>{selected.notes}</div>
              </div>
            </>
          )}
          <p className="cap" style={{ marginTop: 20, marginLeft: 4 }}>
            Created {formatShortDate(selected.createdAt)} · Edited {formatShortDate(selected.updatedAt)}
          </p>
          <div className="group" style={{ marginTop: 24 }}>
            <button className="li danger" type="button" onClick={() => setDeleteTarget(selected)}>
              <TrashIcon size={20} />
              <span className="grow">Delete account</span>
            </button>
          </div>
        </main>
        {deleteDialog}
      </div>
    )
  }

  return (
    <div className="screen" ref={screenRef}>
      <Header
        right={
          <>
            <button
              className="ibtn"
              type="button"
              onClick={() => setGeneratorSheet(true)}
              aria-label="Password generator"
            >
              <WandSparklesIcon size={20} />
            </button>
            <button className="ibtn" type="button" onClick={lock} aria-label="Lock now">
              <LockIcon size={20} />
            </button>
          </>
        }
      />
      <main className={`scroll${!entries.length ? '' : ' has-fab'}`}>
        <h1 className="lt" style={{ marginBottom: 12 }}>Vault</h1>
        <div className="search">
          <SearchIcon size={20} />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search accounts"
            aria-label="Search accounts"
          />
          {query && (
            <button
              className="ibtn"
              type="button"
              onClick={() => setQuery('')}
              aria-label="Clear search"
            >
              <XIcon size={20} />
            </button>
          )}
        </div>

        <div className="chips" role="group" aria-label="Filter by category">
          {availableCategories.map((c) => (
            <button
              key={c}
              className="chip"
              type="button"
              onClick={() => setCategory(c)}
              aria-pressed={category === c}
            >
              {c}
            </button>
          ))}
        </div>

        <div className="label">
          {filtered.length} {filtered.length === 1 ? 'account' : 'accounts'}
          {query ? ' found' : ''}
        </div>

        {entries.length === 0 ? (
          <EmptyState
            icon={<ShieldIcon size={32} />}
            title="No passwords yet"
            description="Save your first account to see it here."
            action={
              <button className="btn btn--primary" type="button" onClick={() => openEditor(null)}>
                <PlusIcon size={20} /> Add password
              </button>
            }
          />
        ) : filtered.length === 0 ? (
          <EmptyState
            icon={<SearchXIcon size={32} />}
            title="No results"
            description="Nothing matches your search or filter."
            action={
              <button
                className="btn btn--secondary"
                type="button"
                onClick={() => {
                  setQuery('')
                  setCategory('All')
                }}
              >
                Clear search and filter
              </button>
            }
          />
        ) : (
          <div className="group">
            {filtered.map((entry) => (
              <AccountRow
                key={entry.id}
                entry={entry}
                onOpen={() => {
                  setSelectedId(entry.id)
                  setRevealed((prev) => {
                    const next = new Set(prev)
                    next.delete(entry.id)
                    return next
                  })
                }}
                onCopy={() => void copyValue(entry.password, 'Password')}
              />
            ))}
          </div>
        )}

        {!query && category === 'All' && (
          <section className="social-division">
            <h3 className="sec">
              <span className="row">
                <CategoryIcon category="Social Media" size={20} /> Social Media
              </span>
              <button
                className="tbtn"
                type="button"
                onClick={() => setCategory('Social Media' as PasswordCategory)}
              >
                See all
              </button>
            </h3>
            <div className="social-scroll" role="group" aria-label="Social media accounts">
              {SOCIAL_SERVICES.map((service) => (
                <button
                  key={service.name}
                  className="social-tile"
                  type="button"
                  onClick={() => openSocialService(service)}
                  aria-label={`Open or add ${service.name}`}
                >
                  <ServiceIcon name={service.name} hint={service.url} size={40} flat />
                  <span>{service.name}</span>
                </button>
              ))}
            </div>
          </section>
        )}

      </main>

      <button className="fab" type="button" onClick={() => openEditor(null)} aria-label="Add password">
        <PlusIcon size={28} />
      </button>

      {deleteDialog}

      <Sheet open={generatorSheet} onClose={() => setGeneratorSheet(false)} title="Generator">
        <PasswordGenerator />
      </Sheet>
    </div>
  )
}
