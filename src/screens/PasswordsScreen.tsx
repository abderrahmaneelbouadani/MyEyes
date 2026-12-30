import { useEffect, useMemo, useState, type FormEvent, type ReactNode } from 'react'
import { useVault } from '../context/VaultContext'
import { useToast } from '../context/ToastContext'
import { copyToClipboard } from '../lib/clipboard'
import {
  createId,
  displayUrl,
  formatDateTime,
  formatShortDate,
  safeExternalUrl,
} from '../lib/format'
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
import { SOCIAL_SERVICES } from '../lib/social'
import {
  Button,
  CategoryChips,
  SearchBar,
  SectionHeading,
} from '../components/ui'
import {
  ArrowLeftIcon,
  ChevronRightIcon,
  CopyIcon,
  EditIcon,
  ExternalLinkIcon,
  EyeIcon,
  EyeOffIcon,
  PlusIcon,
  ShieldIcon,
  SparkleIcon,
  TrashIcon,
} from '../components/Icons'

interface PasswordsScreenProps {
  createRequest: number
  focusRecord: VaultRecord | null
  onConsumeFocus: () => void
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

const CATEGORY_FILTERS = ['All', ...PASSWORD_CATEGORIES] as const

const CATEGORY_ICONS = Object.fromEntries(
  CATEGORY_FILTERS.map((c) => [c, <CategoryIcon key={c} category={c} size={19} />]),
) as Partial<Record<'All' | PasswordCategory, ReactNode>>

export function PasswordsScreen({
  createRequest,
  focusRecord,
  onConsumeFocus,
}: PasswordsScreenProps) {
  const { records, saveRecord, deleteVaultRecord, clipboardAutoClear } = useVault()
  const { notify } = useToast()
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState<'All' | PasswordCategory>('All')
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [revealed, setRevealed] = useState<Set<string>>(() => new Set())
  const [editing, setEditing] = useState<PasswordEntry | null>(null)
  const [editorOpen, setEditorOpen] = useState(false)
  const [form, setForm] = useState<FormState>(EMPTY_FORM)
  const [formError, setFormError] = useState('')
  const [saving, setSaving] = useState(false)
  const [showGenerator, setShowGenerator] = useState(false)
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
            category: category === 'All' ? 'Other' : category,
            ...prefill,
          },
    )
    setFormError('')
    setShowGenerator(false)
  }

  useEffect(() => {
    if (createRequest > 0) {
      setSelectedId(null)
      openEditor(null)
    }
  }, [createRequest])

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

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return entries.filter((entry) => {
      if (category !== 'All' && entry.category !== category) return false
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
      category: 'Social Media',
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

  const editorSheet = (
    <Sheet
      open={editorOpen}
      onClose={() => setEditorOpen(false)}
      title={editing ? 'Edit account' : 'Add password'}
      subtitle="Encrypted with AES-256-GCM before saving"
      action={
        <button
          className="btn btn--primary btn--sm"
          type="submit"
          form="password-form"
          disabled={saving}
        >
          {saving ? 'Saving…' : 'Save'}
        </button>
      }
      size="large"
      footer={
        <div className="button-row">
          {editing && (
            <button
              className="icon-btn icon-btn--danger"
              type="button"
              onClick={() => setDeleteTarget(editing)}
              aria-label="Delete account"
            >
              <TrashIcon size={18} />
            </button>
          )}
          <Button variant="secondary" onClick={() => setEditorOpen(false)}>Cancel</Button>
          <Button type="submit" form="password-form" disabled={saving}>
            {saving ? 'Saving…' : editing ? 'Save changes' : 'Save account'}
          </Button>
        </div>
      }
    >
      <form id="password-form" className="form" onSubmit={(e) => void submit(e)}>
        <div className="field">
          <label className="field-label" htmlFor="pwd-name">Website / App name *</label>
          <input
            id="pwd-name"
            className="input"
            value={form.name}
            onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
            placeholder="e.g. GitHub, Bank of America"
            required
            autoComplete="off"
          />
        </div>

        <div className="field">
          <label className="field-label" htmlFor="pwd-url">Website URL</label>
          <input
            id="pwd-url"
            className="input"
            type="url"
            value={form.url}
            onChange={(e) => setForm((p) => ({ ...p, url: e.target.value }))}
            placeholder="https://example.com"
            autoComplete="off"
            inputMode="url"
          />
        </div>

        <div className="field-row">
          <div className="field">
            <label className="field-label" htmlFor="pwd-username">Username</label>
            <input
              id="pwd-username"
              className="input"
              value={form.username}
              onChange={(e) => setForm((p) => ({ ...p, username: e.target.value }))}
              placeholder="username"
              autoComplete="off"
            />
          </div>
          <div className="field">
            <label className="field-label" htmlFor="pwd-email">Email</label>
            <input
              id="pwd-email"
              className="input"
              type="email"
              value={form.email}
              onChange={(e) => setForm((p) => ({ ...p, email: e.target.value }))}
              placeholder="you@example.com"
              autoComplete="off"
              inputMode="email"
            />
          </div>
        </div>

        <div className="field">
          <div className="field-label-row">
            <label className="field-label" htmlFor="pwd-password">Password *</label>
            <button
              className="link-btn"
              type="button"
              onClick={() => setShowGenerator((v) => !v)}
            >
              <SparkleIcon size={14} /> {showGenerator ? 'Hide generator' : 'Generate'}
            </button>
          </div>
          <div className="input-wrap">
            <input
              id="pwd-password"
              className="input input--with-action input--mono"
              type={showGenerator ? 'text' : 'password'}
              value={form.password}
              onChange={(e) => setForm((p) => ({ ...p, password: e.target.value }))}
              placeholder="Enter or generate a strong password"
              required
              autoComplete="new-password"
            />
            <button
              className="input-action"
              type="button"
              onClick={() => void copyValue(form.password, 'Password')}
              aria-label="Copy password"
              disabled={!form.password}
            >
              <CopyIcon size={17} />
            </button>
          </div>
        </div>

        {showGenerator && (
          <div className="generator-box">
            <PasswordGenerator onUse={(pwd) => setForm((p) => ({ ...p, password: pwd }))} />
          </div>
        )}

        <div className="field">
          <label className="field-label" htmlFor="pwd-category">Category</label>
          <select
            id="pwd-category"
            className="input select"
            value={form.category}
            onChange={(e) =>
              setForm((p) => ({ ...p, category: e.target.value as PasswordCategory }))
            }
          >
            {PASSWORD_CATEGORIES.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
        </div>

        <div className="field">
          <label className="field-label" htmlFor="pwd-notes">Notes (optional)</label>
          <textarea
            id="pwd-notes"
            className="input textarea"
            rows={3}
            value={form.notes}
            onChange={(e) => setForm((p) => ({ ...p, notes: e.target.value }))}
            placeholder="Recovery codes, security questions, hints…"
          />
        </div>

        {editing && (
          <p className="meta-dates">
            Created {formatDateTime(editing.createdAt)} · Modified {formatDateTime(editing.updatedAt)}
          </p>
        )}
        {formError && <p className="form-error" role="alert">{formError}</p>}
      </form>
    </Sheet>
  )

  const deleteDialog = (
    <ConfirmDialog
      open={deleteTarget !== null}
      title="Delete account?"
      message={
        deleteTarget
          ? `“${deleteTarget.name}” will be permanently removed from your local vault. This cannot be undone.`
          : ''
      }
      confirmLabel="Delete"
      danger
      onConfirm={confirmDelete}
      onCancel={() => setDeleteTarget(null)}
    />
  )

  /* Credential details view */
  if (selected) {
    const isOpen = revealed.has(selected.id)
    const href = safeExternalUrl(selected.url)
    return (
      <div className="screen detail-view">
        <button
          className="detail-back"
          type="button"
          onClick={() => setSelectedId(null)}
        >
          <ArrowLeftIcon size={17} /> Passwords
        </button>

        <div className="detail-hero">
          <ServiceIcon name={selected.name} hint={selected.url} size={56} />
          <div>
            <h2>{selected.name}</h2>
            <p>{selected.category}</p>
          </div>
        </div>

        <div className="detail-group">
          {selected.url && (
            <div className="detail-field">
              <div className="detail-field-main">
                <span className="detail-field-label">Website</span>
                <span className="detail-field-value">{displayUrl(selected.url)}</span>
              </div>
              <div className="detail-field-actions">
                {href && (
                  <a
                    className="icon-btn"
                    href={href}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={`Open ${selected.name} website`}
                  >
                    <ExternalLinkIcon size={17} />
                  </a>
                )}
                <button
                  className="icon-btn"
                  type="button"
                  onClick={() => void copyValue(selected.url, 'Website')}
                  aria-label="Copy website"
                >
                  <CopyIcon size={17} />
                </button>
              </div>
            </div>
          )}

          {selected.username && (
            <div className="detail-field">
              <div className="detail-field-main">
                <span className="detail-field-label">Username</span>
                <span className="detail-field-value">{selected.username}</span>
              </div>
              <button
                className="icon-btn"
                type="button"
                onClick={() => void copyValue(selected.username, 'Username')}
                aria-label="Copy username"
              >
                <CopyIcon size={17} />
              </button>
            </div>
          )}

          {selected.email && (
            <div className="detail-field">
              <div className="detail-field-main">
                <span className="detail-field-label">Email</span>
                <span className="detail-field-value">{selected.email}</span>
              </div>
              <button
                className="icon-btn"
                type="button"
                onClick={() => void copyValue(selected.email, 'Email')}
                aria-label="Copy email"
              >
                <CopyIcon size={17} />
              </button>
            </div>
          )}

          <div className="detail-field">
            <div className="detail-field-main">
              <span className="detail-field-label">Password</span>
              <span className="detail-field-value detail-field-value--mono">
                {isOpen ? selected.password : '••••••••••••••••'}
              </span>
            </div>
            <div className="detail-field-actions">
              <button
                className="icon-btn"
                type="button"
                onClick={() => toggleReveal(selected.id)}
                aria-label={isOpen ? 'Hide password' : 'Reveal password'}
              >
                {isOpen ? <EyeOffIcon size={17} /> : <EyeIcon size={17} />}
              </button>
              <button
                className="icon-btn icon-btn--accent"
                type="button"
                onClick={() => void copyValue(selected.password, 'Password')}
                aria-label="Copy password"
              >
                <CopyIcon size={17} />
              </button>
            </div>
          </div>
        </div>

        {selected.notes && (
          <div className="detail-group">
            <div className="detail-notes">{selected.notes}</div>
          </div>
        )}

        <p className="meta-dates">
          Created {formatShortDate(selected.createdAt)} · Updated {formatShortDate(selected.updatedAt)}
        </p>

        <div className="detail-actions">
          <Button variant="secondary" onClick={() => openEditor(selected)}>
            <EditIcon size={17} /> Edit
          </Button>
          <Button variant="danger" onClick={() => setDeleteTarget(selected)}>
            <TrashIcon size={17} /> Delete
          </Button>
        </div>

        {editorSheet}
        {deleteDialog}
      </div>
    )
  }

  return (
    <div className="screen">
      <Header
        title="Passwords"
        action={
          <div className="header-actions">
            <button
              className="icon-btn icon-btn--tinted"
              type="button"
              onClick={() => setGeneratorSheet(true)}
              aria-label="Password generator"
              title="Password generator"
            >
              <SparkleIcon size={19} />
            </button>
            <button
              className="icon-btn icon-btn--primary"
              type="button"
              onClick={() => openEditor(null)}
              aria-label="Add password"
            >
              <PlusIcon size={21} />
            </button>
          </div>
        }
      />

      <SearchBar
        value={query}
        onChange={setQuery}
        placeholder="Search accounts, usernames…"
        ariaLabel="Search passwords"
      />

      <CategoryChips
        items={CATEGORY_FILTERS}
        value={category}
        onChange={setCategory}
        icons={CATEGORY_ICONS}
        ariaLabel="Filter by category"
      />

      {!query && category === 'All' && (
        <section className="social-division">
          <SectionHeading
            title={
              <>
                <CategoryIcon category="Social Media" size={22} /> Social Media
              </>
            }
            action={
              <button className="link-btn" type="button" onClick={() => setCategory('Social Media')}>
                See all
              </button>
            }
          />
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

      {filtered.length === 0 ? (
        <EmptyState
          icon={<ShieldIcon size={30} />}
          title={entries.length === 0 ? 'Your vault is empty' : 'No matching accounts'}
          description={
            entries.length === 0
              ? 'Save your first website or app credentials. Everything is encrypted on this device.'
              : 'Try another search term or category.'
          }
          action={
            entries.length === 0 ? (
              <Button onClick={() => openEditor(null)}>
                <PlusIcon size={17} /> Add account
              </Button>
            ) : undefined
          }
        />
      ) : (
        <div className="card-list">
          {filtered.map((entry) => (
            <button
              key={entry.id}
              type="button"
              className="list-row account-row"
              onClick={() => {
                setSelectedId(entry.id)
                setRevealed((prev) => {
                  const next = new Set(prev)
                  next.delete(entry.id)
                  return next
                })
              }}
            >
              <ServiceIcon name={entry.name} hint={entry.url} />
              <span className="list-row-main">
                <span className="account-name">{entry.name}</span>
                <span className="account-username">
                  {entry.username || entry.email || entry.category}
                </span>
              </span>
              <span className="chip chip--subtle">{entry.category}</span>
              <ChevronRightIcon size={16} className="chevron" />
            </button>
          ))}
        </div>
      )}

      <div className="security-note">
        <ShieldIcon size={19} />
        <div>
          <strong>Encrypted on this device</strong>
          <p>AES-256-GCM · Your credentials never leave your vault or touch a server.</p>
        </div>
      </div>

      {editorSheet}
      {deleteDialog}

      <Sheet
        open={generatorSheet}
        onClose={() => setGeneratorSheet(false)}
        title="Password generator"
        subtitle="Cryptographically secure · generated on your device"
      >
        <PasswordGenerator />
      </Sheet>
    </div>
  )
}
