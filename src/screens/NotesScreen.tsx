import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { useVault } from '../context/VaultContext'
import { useToast } from '../context/ToastContext'
import { createId, formatDateTime, formatShortDate } from '../lib/format'
import { NOTE_CATEGORIES, type Note, type NoteCategory, type VaultRecord } from '../types'
import { Header } from '../components/Header'
import { ConfirmDialog } from '../components/ConfirmDialog'
import { EmptyState } from '../components/EmptyState'
import { NavBack, NoteCard } from '../components/Rows'
import { useScreenMotion } from '../components/motion'
import {
  BriefcaseIcon,
  CircleAlertIcon,
  FolderIcon,
  LightbulbIcon,
  ListIcon,
  NoteIcon,
  PinFilledIcon,
  PinIcon,
  FlagIcon,
  PlusIcon,
  SearchIcon,
  SearchXIcon,
  SquareCheckIcon,
  SquarePenIcon,
  TrashIcon,
  UserRoundIcon,
  XIcon,
} from '../components/Icons'

interface NotesScreenProps {
  createRequest: number
  focusRecord: VaultRecord | null
  onConsumeFocus: () => void
  onConsumeCreate: () => void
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
  onConsumeCreate,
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
  const [categoriesOpen, setCategoriesOpen] = useState(false)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const screenRef = useScreenMotion({
    route: editorOpen
      ? editing
        ? 'notes:edit'
        : 'notes:new'
      : categoriesOpen
        ? 'notes:categories'
        : selectedId
          ? `notes:detail:${selectedId}`
          : 'notes:list',
    depth: editorOpen ? 2 : categoriesOpen ? 1 : selectedId ? 1 : 0,
    filter: editorOpen || categoriesOpen || selectedId ? '' : category,
  })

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
    if (createRequest > 0) {
      openEditor(null)
      onConsumeCreate()
    }
  }, [createRequest, onConsumeCreate])

  useEffect(() => {
    if (focusRecord?.kind === 'note') {
      setSelectedId(focusRecord.id)
      setCategoriesOpen(false)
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

  const selected = useMemo(
    () => notes.find((note) => note.id === selectedId) ?? null,
    [notes, selectedId],
  )

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return notes.filter((note) => {
      if (category !== 'All' && note.category !== category) return false
      if (!q) return true
      return `${note.title} ${note.content} ${note.category}`.toLowerCase().includes(q)
    })
  }, [notes, query, category])

  const searching = query.trim().length > 0
  const pinnedNotes = useMemo(
    () => (!searching ? filtered.filter((n) => n.pinned) : []),
    [filtered, searching],
  )
  const regularNotes = useMemo(
    () => (!searching ? filtered.filter((n) => !n.pinned) : filtered),
    [filtered, searching],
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
      setSelectedId(note.id)
      setCategoriesOpen(false)
      notify(editing ? 'Note updated' : 'Note created', 'success')
    } catch {
      setFormError('Could not save note')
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
      notify('Note deleted', 'success')
    } catch {
      notify('Could not delete note', 'error')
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

  const insertText = (text: string) => {
    setForm((p) => ({ ...p, content: p.content ? `${p.content}\n${text}` : text }))
  }

  const deleteDialog = (
    <ConfirmDialog
      open={deleteTarget !== null}
      title="Delete this note?"
      message="This cannot be undone."
      confirmLabel="Delete note"
      danger
      onConfirm={confirmDelete}
      onCancel={() => setDeleteTarget(null)}
    />
  )

  if (editorOpen) {
    return (
      <div className="screen editor-screen" ref={screenRef}>
        <Header
          left={
            <button className="tbtn" type="button" onClick={() => setEditorOpen(false)}>
              Cancel
            </button>
          }
          title={editing ? 'Edit note' : 'New note'}
          right={
            <button
              className="tbtn strong"
              type="submit"
              form="note-form"
              disabled={saving || (!form.title.trim() && !form.content.trim())}
            >
              {saving ? 'Saving…' : 'Save'}
            </button>
          }
        />
        <form id="note-form" className="scroll editor" onSubmit={(e) => void submit(e)}>
          <input
            className="editor-title"
            value={form.title}
            onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))}
            placeholder="Title"
            aria-label="Title"
          />
          <div className="chips" role="group" aria-label="Note category">
            {NOTE_CATEGORIES.map((c) => (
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
          <textarea
            className="editor-body"
            value={form.content}
            onChange={(e) => setForm((p) => ({ ...p, content: e.target.value }))}
            placeholder="Start writing…"
            aria-label="Note content"
          />
          {formError && (
            <div className="err" role="alert">
              <CircleAlertIcon size={16} />
              <span>{formError}</span>
            </div>
          )}
          {editing && (
            <p className="cap" style={{ marginTop: 12, marginLeft: 4 }}>
              Created {formatDateTime(editing.createdAt)} · Edited {formatDateTime(editing.updatedAt)}
            </p>
          )}
        </form>
        <div className="toolbar" style={{ paddingBottom: 'calc(var(--safe-bottom) + 4px)' }}>
          <button className="ibtn" type="button" onClick={() => insertText('• ')} aria-label="Insert bullet">
            <ListIcon size={20} />
          </button>
          <button className="ibtn" type="button" onClick={() => insertText('☐ ')} aria-label="Insert checklist line">
            <SquareCheckIcon size={20} />
          </button>
          <button
            className={`ibtn${form.pinned ? ' solid' : ''}`}
            type="button"
            onClick={() => setForm((p) => ({ ...p, pinned: !p.pinned }))}
            aria-label={form.pinned ? 'Unpin' : 'Pin'}
          >
            {form.pinned ? <PinFilledIcon size={20} /> : <PinIcon size={20} />}
          </button>
          {editing && (
            <button
              className="ibtn"
              type="button"
              onClick={() => setDeleteTarget(editing)}
              aria-label="Delete note"
            >
              <TrashIcon size={20} />
            </button>
          )}
          <span className="grow cap">{form.content.length} characters</span>
        </div>
        {deleteDialog}
      </div>
    )
  }

  if (categoriesOpen) {
    return (
      <div className="screen" ref={screenRef}>
        <Header left={<NavBack label="Notes" onClick={() => setCategoriesOpen(false)} />} />
        <main className="scroll">
          <h1 className="lt" style={{ marginBottom: 16 }}>Categories</h1>
          <div className="group icons">
            {(['All', ...NOTE_CATEGORIES] as const).map((c) => (
              <button
                key={c}
                className="li"
                type="button"
                onClick={() => {
                  setCategory(c)
                  setQuery('')
                  setSelectedId(null)
                  setCategoriesOpen(false)
                }}
              >
                <span className="glyph">
                  {c === 'Personal' ? (
                    <UserRoundIcon size={17} />
                  ) : c === 'Work' ? (
                    <BriefcaseIcon size={17} />
                  ) : c === 'Education' ? (
                    <ListIcon size={17} />
                  ) : c === 'Ideas' ? (
                    <LightbulbIcon size={17} />
                  ) : c === 'Important' ? (
                    <FlagIcon size={17} />
                  ) : (
                    <NoteIcon size={17} />
                  )}
                </span>
                <span className="grow">{c === 'All' ? 'All notes' : c}</span>
                <span className="val">
                  {c === 'All' ? notes.length : notes.filter((n) => n.category === c).length}
                </span>
              </button>
            ))}
          </div>
        </main>
      </div>
    )
  }

  if (selected) {
    return (
      <div className="screen" ref={screenRef}>
        <Header
          left={<NavBack label="Notes" onClick={() => setSelectedId(null)} />}
          right={
            <>
              <button
                className={`ibtn${selected.pinned ? ' solid' : ''}`}
                type="button"
                onClick={() => void togglePin(selected)}
                aria-label={selected.pinned ? 'Unpin note' : 'Pin note'}
              >
                {selected.pinned ? <PinFilledIcon size={20} /> : <PinIcon size={20} />}
              </button>
              <button className="tbtn" type="button" onClick={() => openEditor(selected)}>
                Edit
              </button>
            </>
          }
        />
        <main className="scroll">
          <h1 className="lt" style={{ overflowWrap: 'anywhere' }}>{selected.title}</h1>
          <div className="row" style={{ marginTop: 8, flexWrap: 'wrap', gap: 8 }}>
            <span className="badge acc">{selected.category}</span>
            {selected.pinned && (
              <span className="badge acc">
                <PinIcon size={12} />
                Pinned
              </span>
            )}
          </div>
          <p className="cap" style={{ marginTop: 8 }}>
            Created {formatShortDate(selected.createdAt)} · Edited {formatShortDate(selected.updatedAt)}
          </p>
          <div className="doc">{selected.content}</div>
          <div className="group" style={{ marginTop: 32 }}>
            <button
              className="li danger"
              type="button"
              onClick={() => setDeleteTarget(selected)}
            >
              <TrashIcon size={20} />
              <span className="grow">Delete note</span>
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
          <button
            className="ibtn"
            type="button"
            onClick={() => setCategoriesOpen(true)}
            aria-label="Note categories"
          >
            <FolderIcon size={20} />
          </button>
        }
      />
      <main className="scroll has-fab">
        <h1 className="lt" style={{ marginBottom: 12 }}>Notes</h1>
        <div className="search">
          <SearchIcon size={20} />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search notes"
            aria-label="Search notes"
          />
          {query && (
            <button className="ibtn" type="button" onClick={() => setQuery('')} aria-label="Clear search">
              <XIcon size={20} />
            </button>
          )}
        </div>
        <div className="chips" role="group" aria-label="Filter notes by category">
          {(['All', ...NOTE_CATEGORIES] as const).map((cat) => (
            <button
              key={cat}
              className="chip"
              type="button"
              onClick={() => setCategory(cat)}
              aria-pressed={category === cat}
            >
              {cat}
            </button>
          ))}
        </div>

        {filtered.length === 0 ? (
          notes.length === 0 ? (
            <EmptyState
              icon={<NoteIcon size={32} />}
              title="No notes yet"
              description="Write down something worth keeping."
              action={
                <button className="btn btn--primary" type="button" onClick={() => openEditor(null)}>
                  <SquarePenIcon size={20} /> New note
                </button>
              }
            />
          ) : (
            <EmptyState
              icon={<SearchXIcon size={32} />}
              title="No results"
              description="No notes match your search or category."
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
          )
        ) : searching ? (
          <>
            <div className="label">
              {filtered.length} {filtered.length === 1 ? 'result' : 'results'}
            </div>
            <div className="stack">
              {filtered.map((note) => (
                <NoteCard key={note.id} note={note} onOpen={() => setSelectedId(note.id)} />
              ))}
            </div>
          </>
        ) : (
          <>
            {pinnedNotes.length > 0 && (
              <>
                <h3 className="sec">Pinned</h3>
                <div className="stack">
                  {pinnedNotes.map((note) => (
                    <NoteCard key={note.id} note={note} onOpen={() => setSelectedId(note.id)} />
                  ))}
                </div>
              </>
            )}
            {regularNotes.length > 0 && (
              <>
                <h3 className="sec">All notes</h3>
                <div className="stack">
                  {regularNotes.map((note) => (
                    <NoteCard key={note.id} note={note} onOpen={() => setSelectedId(note.id)} />
                  ))}
                </div>
              </>
            )}
          </>
        )}
      </main>

      <button className="fab" type="button" onClick={() => openEditor(null)} aria-label="New note">
        <PlusIcon size={28} />
      </button>

      {deleteDialog}
    </div>
  )
}
