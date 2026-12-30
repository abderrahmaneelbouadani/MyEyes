import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { useVault } from '../context/VaultContext'
import { useToast } from '../context/ToastContext'
import { createId, formatDateTime, formatShortDate } from '../lib/format'
import { NOTE_CATEGORIES, type Note, type NoteCategory, type VaultRecord } from '../types'
import { Header } from '../components/Header'
import { Sheet } from '../components/Sheet'
import { ConfirmDialog } from '../components/ConfirmDialog'
import { EmptyState } from '../components/EmptyState'
import {
  EditIcon,
  NoteIcon,
  PinFilledIcon,
  PinIcon,
  PlusIcon,
  SearchIcon,
  TrashIcon,
} from '../components/Icons'

interface NotesScreenProps {
  createRequest: number
  focusRecord: VaultRecord | null
  onConsumeFocus: () => void
}

interface NoteForm {
  title: string
  content: string
  category: NoteCategory
  pinned: boolean
}

const EMPTY_FORM: NoteForm = {
  title: '',
  content: '',
  category: 'Personal',
  pinned: false,
}

export function NotesScreen({
  createRequest,
  focusRecord,
  onConsumeFocus,
}: NotesScreenProps) {
  const { records, saveRecord, deleteVaultRecord } = useVault()
  const { notify } = useToast()
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState<'All' | NoteCategory>('All')
  const [editing, setEditing] = useState<Note | null>(null)
  const [editorOpen, setEditorOpen] = useState(false)
  const [form, setForm] = useState<NoteForm>(EMPTY_FORM)
  const [formError, setFormError] = useState('')
  const [saving, setSaving] = useState(false)
  const [deleteTarget, setDeleteTarget] = useState<Note | null>(null)

  const openEditor = (note: Note | null) => {
    setEditing(note)
    setEditorOpen(true)
    setForm(
      note
        ? { title: note.title, content: note.content, category: note.category, pinned: note.pinned }
        : { ...EMPTY_FORM, category: category === 'All' ? 'Personal' : category },
    )
    setFormError('')
  }

  useEffect(() => {
    if (createRequest > 0) openEditor(null)
  }, [createRequest])

  useEffect(() => {
    if (focusRecord?.kind === 'note') {
      openEditor(focusRecord)
      onConsumeFocus()
    }
  }, [focusRecord, onConsumeFocus])

  const notes = useMemo(
    () =>
      records
        .filter((r): r is Note => r.kind === 'note')
        .sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.updatedAt - a.updatedAt),
    [records],
  )

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return notes.filter((note) => {
      if (category !== 'All' && note.category !== category) return false
      if (!q) return true
      return `${note.title} ${note.content} ${note.category}`.toLowerCase().includes(q)
    })
  }, [notes, query, category])

  const pinnedNotes = useMemo(
    () => (category === 'All' && !query.trim() ? filtered.filter((n) => n.pinned) : []),
    [filtered, query, category],
  )
  const regularNotes = useMemo(
    () => (category === 'All' && !query.trim() ? filtered.filter((n) => !n.pinned) : filtered),
    [filtered, query, category],
  )

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setFormError('')
    if (!form.title.trim() && !form.content.trim()) {
      setFormError('Add a title or some content')
      return
    }
    setSaving(true)
    try {
      const now = Date.now()
      const note: Note = {
        id: editing?.id ?? createId(),
        kind: 'note',
        title: form.title.trim() || 'Untitled note',
        content: form.content,
        category: form.category,
        pinned: form.pinned,
        createdAt: editing?.createdAt ?? now,
        updatedAt: now,
      }
      await saveRecord(note)
      setEditorOpen(false)
      setForm(EMPTY_FORM)
      notify(editing ? 'Note updated' : 'Note created', 'success')
    } catch {
      setFormError('Could not save note')
    } finally {
      setSaving(false)
    }
  }

  const togglePin = async (note: Note) => {
    try {
      await saveRecord({ ...note, pinned: !note.pinned, updatedAt: Date.now() })
      notify(note.pinned ? 'Note unpinned' : 'Note pinned', 'success')
    } catch {
      notify('Could not update note', 'error')
    }
  }

  const confirmDelete = async () => {
    if (!deleteTarget) return
    try {
      await deleteVaultRecord(deleteTarget.id)
      setDeleteTarget(null)
      setEditorOpen(false)
      notify('Note deleted', 'success')
    } catch {
      notify('Could not delete note', 'error')
    }
  }

  const renderCard = (note: Note) => (
    <article
      key={note.id}
      className={`note-card ${note.pinned ? 'note-card--pinned' : ''}`}
    >
      <div className="note-card-top">
        <div className="note-card-badges">
          <span className={`chip ${note.category === 'Important' || note.pinned ? 'chip--purple' : 'chip--subtle'}`}>
            {note.category}
          </span>
          {note.pinned && <PinFilledIcon size={13} className="pin-inline" />}
        </div>
        <div className="note-card-actions">
          <button
            className={`icon-btn ${note.pinned ? 'icon-btn--accent' : ''}`}
            type="button"
            onClick={() => void togglePin(note)}
            aria-label={note.pinned ? `Unpin ${note.title}` : `Pin ${note.title}`}
          >
            {note.pinned ? <PinFilledIcon size={16} /> : <PinIcon size={16} />}
          </button>
          <button
            className="icon-btn"
            type="button"
            onClick={() => openEditor(note)}
            aria-label={`Edit ${note.title}`}
          >
            <EditIcon size={16} />
          </button>
          <button
            className="icon-btn icon-btn--subtle-danger"
            type="button"
            onClick={() => setDeleteTarget(note)}
            aria-label={`Delete ${note.title}`}
          >
            <TrashIcon size={16} />
          </button>
        </div>
      </div>
      <button
        type="button"
        className="note-card-body"
        onClick={() => openEditor(note)}
      >
        <h3>{note.title || 'Untitled note'}</h3>
        {note.content && <p>{note.content}</p>}
      </button>
      <div className="note-card-foot">
        <span>{formatShortDate(note.createdAt)}</span>
      </div>
    </article>
  )

  return (
    <div className="screen">
      <Header
        title="Notes"
        subtitle={`${notes.length} ${notes.length === 1 ? 'note' : 'notes'} · encrypted locally`}
        action={
          <button
            className="icon-btn icon-btn--primary"
            type="button"
            onClick={() => openEditor(null)}
            aria-label="Create note"
          >
            <PlusIcon size={21} />
          </button>
        }
      />

      <div className="search-bar">
        <SearchIcon size={18} />
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search notes…"
          aria-label="Search notes"
        />
      </div>

      <div className="chips-scroll" role="group" aria-label="Filter notes by category">
        {(['All', ...NOTE_CATEGORIES] as const).map((cat) => (
          <button
            key={cat}
            type="button"
            className={`chip-chip ${category === cat ? 'chip-chip--active' : ''}`}
            onClick={() => setCategory(cat)}
            aria-pressed={category === cat}
          >
            {cat}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={<NoteIcon size={30} />}
          title={notes.length === 0 ? 'No notes yet' : 'No matching notes'}
          description={
            notes.length === 0
              ? 'Keep important information, ideas, and personal details close at hand.'
              : 'Try another search term or category.'
          }
          action={
            notes.length === 0 ? (
              <button className="btn btn--primary" type="button" onClick={() => openEditor(null)}>
                <PlusIcon size={17} /> Create note
              </button>
            ) : undefined
          }
        />
      ) : (
        <>
          {pinnedNotes.length > 0 && (
            <section className="section">
              <div className="section-head">
                <h2 className="section-title"><PinFilledIcon size={15} className="pin-inline" /> Pinned</h2>
              </div>
              <div className="notes-grid">{pinnedNotes.map(renderCard)}</div>
            </section>
          )}
          {regularNotes.length > 0 && (
            <section className="section">
              <div className="section-head">
                <h2 className="section-title">All notes</h2>
              </div>
              <div className="notes-grid">{regularNotes.map(renderCard)}</div>
            </section>
          )}
        </>
      )}

      <Sheet
        open={editorOpen}
        onClose={() => setEditorOpen(false)}
        title={editing ? 'Edit note' : 'New note'}
        subtitle="Only you can read this — encrypted on your device"
        action={
          <button
            className="btn btn--primary btn--sm"
            type="submit"
            form="note-form"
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
                aria-label="Delete note"
              >
                <TrashIcon size={18} />
              </button>
            )}
            <button
              className="btn btn--secondary"
              type="button"
              onClick={() => setEditorOpen(false)}
            >
              Cancel
            </button>
            <button
              className="btn btn--primary"
              type="submit"
              form="note-form"
              disabled={saving}
            >
              {saving ? 'Saving…' : editing ? 'Save changes' : 'Create note'}
            </button>
          </div>
        }
      >
        <form id="note-form" className="form" onSubmit={(e) => void submit(e)}>
          <div className="field">
            <label className="field-label" htmlFor="note-title">Title</label>
            <input
              id="note-title"
              className="input input--title"
              value={form.title}
              onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))}
              placeholder="Note title"
              autoComplete="off"
            />
          </div>

          <div className="field">
            <label className="field-label" htmlFor="note-content">Content</label>
            <textarea
              id="note-content"
              className="input textarea textarea--editor"
              rows={9}
              value={form.content}
              onChange={(e) => setForm((p) => ({ ...p, content: e.target.value }))}
              placeholder="Write anything you want to keep safe…"
            />
          </div>

          <div className="field-row">
            <div className="field">
              <label className="field-label" htmlFor="note-category">Category</label>
              <select
                id="note-category"
                className="input select"
                value={form.category}
                onChange={(e) =>
                  setForm((p) => ({ ...p, category: e.target.value as NoteCategory }))
                }
              >
                {NOTE_CATEGORIES.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>
            <div className="field">
              <span className="field-label">Pin note</span>
              <button
                type="button"
                className={`pin-toggle ${form.pinned ? 'pin-toggle--active' : ''}`}
                onClick={() => setForm((p) => ({ ...p, pinned: !p.pinned }))}
                aria-pressed={form.pinned}
              >
                {form.pinned ? <PinFilledIcon size={17} /> : <PinIcon size={17} />}
                {form.pinned ? 'Pinned' : 'Pin to top'}
              </button>
            </div>
          </div>

          {editing && (
            <p className="meta-dates">
              Created {formatDateTime(editing.createdAt)} · Modified {formatDateTime(editing.updatedAt)}
            </p>
          )}
          {formError && <p className="form-error" role="alert">{formError}</p>}
        </form>
      </Sheet>

      <ConfirmDialog
        open={deleteTarget !== null}
        title="Delete note?"
        message={
          deleteTarget
            ? `“${deleteTarget.title || 'Untitled note'}” will be permanently deleted from your vault.`
            : ''
        }
        confirmLabel="Delete"
        danger
        onConfirm={confirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  )
}
