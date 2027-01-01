import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type ClipboardEvent,
  type FormEvent,
} from 'react'
import { useVault } from '../context/VaultContext'
import { useToast } from '../context/ToastContext'
import { createId, formatFullDateTime, formatNoteListDate } from '../lib/format'
import { groupNotesByDate } from '../lib/noteGroups'
import { prepareNoteImage } from '../lib/noteImages'
import {
  noteEditorHtml,
  notePlainText,
  notePreviewText,
  richTextToPlain,
  sanitizeNoteHtml,
} from '../lib/noteRichText'
import {
  NOTE_CATEGORIES,
  type Note,
  type NoteCategory,
  type NoteImage,
  type VaultRecord,
} from '../types'
import { Header } from '../components/Header'
import { Sheet } from '../components/Sheet'
import { ConfirmDialog } from '../components/ConfirmDialog'
import { EmptyState } from '../components/EmptyState'
import { NavBack } from '../components/Rows'
import { useScreenMotion } from '../components/motion'
import {
  BoldIcon,
  BriefcaseIcon,
  ChecklistIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  CircleAlertIcon,
  ClearFormatIcon,
  DotsIcon,
  FlagIcon,
  FolderIcon,
  HeadingIcon,
  ImagePlusIcon,
  ItalicIcon,
  LightbulbIcon,
  ListIcon,
  ListOrderedIcon,
  LockIcon,
  NoteIcon,
  PinFilledIcon,
  PinIcon,
  SearchIcon,
  SearchXIcon,
  SquarePenIcon,
  StrikethroughIcon,
  TrashIcon,
  UnderlineIcon,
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
  category: NoteCategory
  pinned: boolean
  images: NoteImage[]
}

interface FormatState {
  bold: boolean
  italic: boolean
  underline: boolean
  strikeThrough: boolean
  unorderedList: boolean
  orderedList: boolean
  heading: boolean
}

const EMPTY_FORM: NoteForm = {
  title: '',
  category: 'Personal',
  pinned: false,
  images: [],
}

const EMPTY_FORMATS: FormatState = {
  bold: false,
  italic: false,
  underline: false,
  strikeThrough: false,
  unorderedList: false,
  orderedList: false,
  heading: false,
}

const MAX_NOTE_IMAGES = 8

function queryState(command: string): boolean {
  try {
    return document.queryCommandState(command)
  } catch {
    return false
  }
}

function caretAtTextOffset(root: Node, offset: number): Range | null {
  const clamped = Math.max(0, offset)
  if (root.nodeType === Node.TEXT_NODE) {
    const text = root as Text
    const range = document.createRange()
    range.setStart(text, Math.min(clamped, text.length))
    range.collapse(true)
    return range
  }
  if (!(root instanceof HTMLElement)) return null

  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
  let remaining = clamped
  let last: Text | null = null
  let node = walker.nextNode() as Text | null
  while (node) {
    const length = node.textContent?.length ?? 0
    if (remaining <= length) {
      const range = document.createRange()
      range.setStart(node, remaining)
      range.collapse(true)
      return range
    }
    remaining -= length
    last = node
    node = walker.nextNode() as Text | null
  }

  const range = document.createRange()
  if (last) {
    range.setStart(last, last.length)
  } else {
    range.selectNodeContents(root)
  }
  range.collapse(true)
  return range
}

function NoteListRow({ note, onOpen }: { note: Note; onOpen: () => void }) {
  const cover = note.images?.[0]
  return (
    <button className="note-row" type="button" onClick={onOpen}>
      <span className="note-row-main">
        <span className="note-row-title-line">
          <span className="note-row-title">{note.title || 'Untitled note'}</span>
          {note.pinned && <PinFilledIcon size={14} className="note-row-pin" />}
        </span>
        <span className="note-row-meta">
          <span className="note-row-date">{formatNoteListDate(note.updatedAt)}</span>
          <span aria-hidden="true" className="note-row-sep">·</span>
          <span className="note-row-category">{note.category}</span>
          <span className="note-row-lock" aria-label="Encrypted note" title="Encrypted note">
            <LockIcon size={12} />
          </span>
        </span>
        <span className="note-row-snippet">{notePreviewText(note)}</span>
      </span>
      {cover && <img className="note-row-thumb" src={cover.dataUrl} alt="" />}
    </button>
  )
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
  const [editorInitialHtml, setEditorInitialHtml] = useState('')
  const [editorText, setEditorText] = useState('')
  const [formatState, setFormatState] = useState<FormatState>(EMPTY_FORMATS)
  const [processingImages, setProcessingImages] = useState(false)
  const [formError, setFormError] = useState('')
  const [saving, setSaving] = useState(false)
  const [deleteTarget, setDeleteTarget] = useState<Note | null>(null)
  const [categoriesOpen, setCategoriesOpen] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [lightboxImage, setLightboxImage] = useState<NoteImage | null>(null)
  const editorRef = useRef<HTMLDivElement>(null)
  const editorHtmlRef = useRef('')
  const savedRangeRef = useRef<Range | null>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const scrollRef = useRef<HTMLElement>(null)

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

  const saveEditorSelection = useCallback(() => {
    const editor = editorRef.current
    const selection = window.getSelection()
    if (!editor || !selection || selection.rangeCount === 0) return
    const range = selection.getRangeAt(0)
    if (editor.contains(range.commonAncestorContainer)) {
      savedRangeRef.current = range.cloneRange()
    }
  }, [])

  const updateFormatState = useCallback(() => {
    const editor = editorRef.current
    const selection = window.getSelection()
    if (!editor || !selection || selection.rangeCount === 0) return
    if (!editor.contains(selection.anchorNode)) return
    let block = ''
    try {
      block = String(document.queryCommandValue('formatBlock') || '')
        .toLowerCase()
        .replace(/[<>]/g, '')
    } catch {
      block = ''
    }
    const next: FormatState = {
      bold: queryState('bold'),
      italic: queryState('italic'),
      underline: queryState('underline'),
      strikeThrough: queryState('strikeThrough'),
      unorderedList: queryState('insertUnorderedList'),
      orderedList: queryState('insertOrderedList'),
      heading: block === 'h1' || block === 'h2',
    }
    setFormatState((prev) =>
      prev.bold === next.bold &&
      prev.italic === next.italic &&
      prev.underline === next.underline &&
      prev.strikeThrough === next.strikeThrough &&
      prev.unorderedList === next.unorderedList &&
      prev.orderedList === next.orderedList &&
      prev.heading === next.heading
        ? prev
        : next,
    )
  }, [])

  useEffect(() => {
    if (!editorOpen) return
    const onSelectionChange = () => {
      saveEditorSelection()
      updateFormatState()
    }
    document.addEventListener('selectionchange', onSelectionChange)
    try {
      document.execCommand('styleWithCSS', false, 'false')
    } catch {
      // Older WebKit builds may not expose styleWithCSS; tag-based markup still works.
    }
    return () => document.removeEventListener('selectionchange', onSelectionChange)
  }, [editorOpen, saveEditorSelection, updateFormatState])

  useEffect(() => {
    if (!lightboxImage) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLightboxImage(null)
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [lightboxImage])

  const openEditor = (note: Note | null) => {
    const initialHtml = note ? noteEditorHtml(note) : ''
    setEditing(note)
    setEditorOpen(true)
    setForm(
      note
        ? {
            title: note.title,
            category: note.category,
            pinned: note.pinned,
            images: note.images ? [...note.images] : [],
          }
        : {
            ...EMPTY_FORM,
            category: category === 'All' ? 'Personal' : category,
            images: [],
          },
    )
    setEditorInitialHtml(initialHtml)
    editorHtmlRef.current = initialHtml
    savedRangeRef.current = null
    setEditorText(note ? notePlainText(note) : '')
    setFormatState(EMPTY_FORMATS)
    setProcessingImages(false)
    setFormError('')
  }

  useEffect(() => {
    if (createRequest > 0) {
      openEditor(null)
      onConsumeCreate()
    }
    // createRequest is a signal intentionally consumed once per increment.
    // eslint-disable-next-line react-hooks/exhaustive-deps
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
      return `${note.title} ${notePlainText(note)} ${note.category}`.toLowerCase().includes(q)
    })
  }, [notes, query, category])

  useEffect(() => {
    if (scrollRef.current) scrollRef.current.scrollTop = 0
  }, [query, category])

  const searching = query.trim().length > 0
  const pinnedNotes = useMemo(
    () => (!searching ? filtered.filter((n) => n.pinned) : []),
    [filtered, searching],
  )
  const regularGroups = useMemo(
    () => (!searching ? groupNotesByDate(filtered.filter((n) => !n.pinned)) : []),
    [filtered, searching],
  )
  const searchResults = useMemo(
    () => [...filtered].sort((a, b) => b.updatedAt - a.updatedAt),
    [filtered],
  )

  const syncEditorFromDom = () => {
    const html = editorRef.current?.innerHTML ?? ''
    editorHtmlRef.current = html
    setEditorText(richTextToPlain(html))
  }

  const handleEditorInput = () => {
    syncEditorFromDom()
    saveEditorSelection()
    updateFormatState()
  }

  const handleEditorPaste = (e: ClipboardEvent<HTMLDivElement>) => {
    const html = e.clipboardData.getData('text/html')
    const text = e.clipboardData.getData('text/plain')
    if (!html && !text) return
    e.preventDefault()
    if (!restoreEditorSelection()) return
    const clean = html ? sanitizeNoteHtml(html) : ''
    try {
      if (clean) {
        document.execCommand('insertHTML', false, clean)
      } else if (text) {
        document.execCommand('insertText', false, text)
      }
    } catch {
      // Ignore paste failures; the editor remains usable.
    }
    syncEditorFromDom()
    saveEditorSelection()
    updateFormatState()
  }

  const restoreEditorSelection = (): boolean => {
    const editor = editorRef.current
    if (!editor) return false
    editor.focus({ preventScroll: true })
    const selection = window.getSelection()
    if (!selection) return false
    selection.removeAllRanges()
    const saved = savedRangeRef.current
    if (saved && editor.contains(saved.commonAncestorContainer)) {
      selection.addRange(saved)
    } else {
      const range = document.createRange()
      range.selectNodeContents(editor)
      range.collapse(false)
      selection.addRange(range)
    }
    return true
  }

  const applyFormat = (
    command:
      | 'bold'
      | 'italic'
      | 'underline'
      | 'strikeThrough'
      | 'insertUnorderedList'
      | 'insertOrderedList'
      | 'heading'
      | 'clear',
  ) => {
    if (!restoreEditorSelection()) return
    try {
      if (command === 'heading') {
        const current = String(document.queryCommandValue('formatBlock') || '')
          .toLowerCase()
          .replace(/[<>]/g, '')
        document.execCommand(
          'formatBlock',
          false,
          current === 'h2' || current === 'h1' ? '<div>' : '<h2>',
        )
      } else if (command === 'clear') {
        document.execCommand('removeFormat')
        document.execCommand('formatBlock', false, '<div>')
      } else {
        document.execCommand(command)
      }
    } catch {
      // execCommand is the most broadly supported way to format contenteditable on iOS.
    }
    syncEditorFromDom()
    saveEditorSelection()
    updateFormatState()
  }

  const insertChecklistLine = () => {
    if (!restoreEditorSelection()) return
    const editor = editorRef.current
    const selection = window.getSelection()
    if (!editor || !selection || selection.rangeCount === 0) return

    const range = selection.getRangeAt(0)
    let block: Node = range.startContainer
    if (block === editor) {
      const child = editor.childNodes[Math.min(range.startOffset, editor.childNodes.length - 1)]
      if (!child) {
        const node = document.createTextNode('☐ ')
        editor.appendChild(node)
        const next = document.createRange()
        next.setStart(node, 2)
        next.collapse(true)
        selection.removeAllRanges()
        selection.addRange(next)
        savedRangeRef.current = next.cloneRange()
        syncEditorFromDom()
        updateFormatState()
        return
      }
      block = child
    }

    // Prefer the nearest block container (list item, paragraph, heading) so
    // the checkbox marker lands at the start of the line, not at the caret.
    let blockElement: HTMLElement | null = null
    let cursor: Node | null = block
    while (cursor && cursor !== editor) {
      if (
        cursor instanceof HTMLElement &&
        ['DIV', 'P', 'LI', 'H1', 'H2', 'H3', 'BLOCKQUOTE'].includes(cursor.tagName)
      ) {
        blockElement = cursor
        break
      }
      cursor = cursor.parentNode
    }

    const target: Node = blockElement ?? block
    const existingText = target.textContent ?? ''
    const caretRange = range.cloneRange()
    if (!caretRange.collapsed) caretRange.collapse(false)
    let caretOffset = target.textContent?.length ?? 0
    try {
      if (
        target === caretRange.startContainer ||
        (caretRange.startContainer.nodeType === Node.ELEMENT_NODE &&
          target.contains(caretRange.startContainer)) ||
        (caretRange.startContainer.nodeType === Node.TEXT_NODE &&
          target.contains(caretRange.startContainer))
      ) {
        const prefix = caretRange.cloneRange()
        prefix.selectNodeContents(target)
        prefix.setEnd(caretRange.startContainer, caretRange.startOffset)
        caretOffset = prefix.toString().length
      } else if (caretRange.startContainer === editor) {
        const children = Array.from(editor.childNodes)
        const index = children.indexOf(target as ChildNode)
        caretOffset = index >= 0 && caretRange.startOffset > index ? target.textContent?.length ?? 0 : 0
      }
    } catch {
      caretOffset = target.textContent?.length ?? 0
    }

    if (target instanceof HTMLElement && !/^\s*[☐☑✅■□]/.test(existingText)) {
      const marker = document.createTextNode('☐ ')
      target.insertBefore(marker, target.firstChild)
      caretOffset += marker.length
    } else if (target.nodeType === Node.TEXT_NODE && !/^\s*[☐☑✅■□]/.test(existingText)) {
      const marker = document.createTextNode('☐ ')
      target.parentNode?.insertBefore(marker, target)
    }

    const next = caretAtTextOffset(target, caretOffset)
    if (next) {
      selection.removeAllRanges()
      selection.addRange(next)
      savedRangeRef.current = next.cloneRange()
    }
    syncEditorFromDom()
    saveEditorSelection()
    updateFormatState()
  }

  const handleImagesSelected = async (e: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? [])
    e.target.value = ''
    if (files.length === 0) return
    const remaining = MAX_NOTE_IMAGES - form.images.length
    if (remaining <= 0) {
      notify(`You can add up to ${MAX_NOTE_IMAGES} photos per note`, 'warning')
      return
    }
    if (files.length > remaining) {
      notify(`Adding ${remaining} of ${files.length} photos (limit ${MAX_NOTE_IMAGES})`, 'info')
    }
    setProcessingImages(true)
    try {
      const prepared: NoteImage[] = []
      for (const file of files.slice(0, remaining)) {
        prepared.push(await prepareNoteImage(file))
      }
      setForm((prev) => ({
        ...prev,
        images: [...prev.images, ...prepared].slice(0, MAX_NOTE_IMAGES),
      }))
      if (prepared.length > 0) {
        notify(prepared.length === 1 ? 'Photo added' : `${prepared.length} photos added`, 'success')
      }
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Could not add photo', 'error')
    } finally {
      setProcessingImages(false)
    }
  }

  const removeImage = (id: string) => {
    setForm((prev) => ({ ...prev, images: prev.images.filter((image) => image.id !== id) }))
  }

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setFormError('')
    const html = sanitizeNoteHtml(editorRef.current?.innerHTML ?? editorHtmlRef.current)
    const plain = richTextToPlain(html)
    if (!form.title.trim() && !plain.trim() && form.images.length === 0) {
      setFormError('Add a title, some text, or a photo')
      return
    }
    setSaving(true)
    try {
      const now = Date.now()
      const note: Note = {
        id: editing?.id ?? createId(),
        kind: 'note',
        title: form.title.trim() || 'Untitled note',
        content: plain,
        category: form.category,
        pinned: form.pinned,
        createdAt: editing?.createdAt ?? now,
        updatedAt: now,
        ...(html ? { richContent: html } : {}),
        ...(form.images.length > 0 ? { images: form.images } : {}),
      }
      await saveRecord(note)
      setEditorOpen(false)
      setForm(EMPTY_FORM)
      setEditorInitialHtml('')
      editorHtmlRef.current = ''
      setEditorText('')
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
      setLightboxImage(null)
      notify('Note deleted', 'success')
    } catch {
      notify('Could not delete note', 'error')
    }
  }

  const togglePin = async (note: Note) => {
    try {
      await saveRecord({ ...note, pinned: !note.pinned })
      notify(note.pinned ? 'Note unpinned' : 'Note pinned', 'success')
    } catch {
      notify('Could not update note', 'error')
    }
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
    const canSave =
      !saving &&
      !processingImages &&
      (Boolean(form.title.trim()) || Boolean(editorText.trim()) || form.images.length > 0)

    return (
      <div className="screen editor-screen note-editor-screen" ref={screenRef}>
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
              disabled={!canSave}
            >
              {saving ? 'Saving…' : 'Save'}
            </button>
          }
        />
        <form id="note-form" className="scroll editor note-editor" onSubmit={(e) => void submit(e)}>
          <input
            className="editor-title"
            value={form.title}
            onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))}
            placeholder="Title"
            aria-label="Title"
            autoComplete="off"
          />
          <div className="chips wrap editor-chips" role="group" aria-label="Note category">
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
          <div className="editor-canvas">
            {!editorText.trim() && (
              <div className="editor-placeholder" aria-hidden="true">
                Start writing…
              </div>
            )}
            <div
              ref={editorRef}
              className="editor-rich rich-text"
              contentEditable
              suppressContentEditableWarning
              role="textbox"
              aria-multiline="true"
              aria-label="Note content"
              onInput={handleEditorInput}
              onPaste={handleEditorPaste}
              onKeyUp={saveEditorSelection}
              onMouseUp={saveEditorSelection}
              onTouchEnd={saveEditorSelection}
              dangerouslySetInnerHTML={{ __html: editorInitialHtml }}
            />
          </div>

          {form.images.length > 0 && (
            <div className="editor-photos">
              <div className="editor-photos-head">
                <ImagePlusIcon size={15} />
                <span>Photos</span>
                <span className="editor-photos-count">{form.images.length}/{MAX_NOTE_IMAGES}</span>
              </div>
              <div className="editor-photo-grid">
                {form.images.map((image) => (
                  <div className="editor-photo" key={image.id}>
                    <img src={image.dataUrl} alt="" />
                    <button
                      className="editor-photo-remove"
                      type="button"
                      onClick={() => removeImage(image.id)}
                      aria-label="Remove photo"
                    >
                      <XIcon size={14} />
                    </button>
                  </div>
                ))}
              </div>
              <p className="cap editor-hint">Photos are encrypted with this note.</p>
            </div>
          )}

          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            multiple
            style={{ display: 'none' }}
            onChange={(e) => void handleImagesSelected(e)}
          />

          {processingImages && <p className="cap editor-hint">Preparing photos…</p>}
          {formError && (
            <div className="err" role="alert">
              <CircleAlertIcon size={16} />
              <span>{formError}</span>
            </div>
          )}
          {editing && (
            <p className="cap editor-hint">
              Created {formatFullDateTime(editing.createdAt)} · Edited{' '}
              {formatFullDateTime(editing.updatedAt)}
            </p>
          )}
        </form>

        <div className="editor-dock">
          <div className="editor-format-bar" role="toolbar" aria-label="Text formatting">
            <button
              className="fmt-btn"
              type="button"
              onClick={() => applyFormat('bold')}
              aria-label="Bold"
              aria-pressed={formatState.bold}
            >
              <BoldIcon size={20} />
            </button>
            <button
              className="fmt-btn"
              type="button"
              onClick={() => applyFormat('italic')}
              aria-label="Italic"
              aria-pressed={formatState.italic}
            >
              <ItalicIcon size={20} />
            </button>
            <button
              className="fmt-btn"
              type="button"
              onClick={() => applyFormat('underline')}
              aria-label="Underline"
              aria-pressed={formatState.underline}
            >
              <UnderlineIcon size={20} />
            </button>
            <button
              className="fmt-btn"
              type="button"
              onClick={() => applyFormat('strikeThrough')}
              aria-label="Strikethrough"
              aria-pressed={formatState.strikeThrough}
            >
              <StrikethroughIcon size={20} />
            </button>
            <span className="fmt-sep" aria-hidden="true" />
            <button
              className="fmt-btn"
              type="button"
              onClick={() => applyFormat('heading')}
              aria-label="Heading"
              aria-pressed={formatState.heading}
            >
              <HeadingIcon size={20} />
            </button>
            <button
              className="fmt-btn"
              type="button"
              onClick={() => applyFormat('insertUnorderedList')}
              aria-label="Bulleted list"
              aria-pressed={formatState.unorderedList}
            >
              <ListIcon size={20} />
            </button>
            <button
              className="fmt-btn"
              type="button"
              onClick={() => applyFormat('insertOrderedList')}
              aria-label="Numbered list"
              aria-pressed={formatState.orderedList}
            >
              <ListOrderedIcon size={20} />
            </button>
            <button
              className="fmt-btn"
              type="button"
              onClick={insertChecklistLine}
              aria-label="Checklist line"
            >
              <ChecklistIcon size={20} />
            </button>
            <span className="fmt-sep" aria-hidden="true" />
            <button
              className="fmt-btn"
              type="button"
              onClick={() => applyFormat('clear')}
              aria-label="Clear formatting"
            >
              <ClearFormatIcon size={20} />
            </button>
          </div>
          <div
            className="toolbar editor-utility-bar"
            style={{ paddingBottom: 'calc(var(--safe-bottom) + 4px)' }}
          >
            <button
              className="ibtn"
              type="button"
              onClick={() => fileInputRef.current?.click()}
              aria-label="Add photos"
              disabled={processingImages || form.images.length >= MAX_NOTE_IMAGES}
            >
              <ImagePlusIcon size={20} />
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
            <span className="grow cap editor-count">
              {form.images.length > 0 &&
                `${form.images.length} photo${form.images.length === 1 ? '' : 's'} · `}
              {editorText.length} characters
            </span>
          </div>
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
          <h1 className="lt" style={{ marginBottom: 16 }}>
            Categories
          </h1>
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
    const bodyHtml = noteEditorHtml(selected)
    const hasBody = notePlainText(selected).trim().length > 0
    const images = selected.images ?? []
    return (
      <div className="screen note-detail-screen" ref={screenRef}>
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
              <button className="tbtn strong" type="button" onClick={() => openEditor(selected)}>
                Edit
              </button>
            </>
          }
        />
        <main className="scroll note-detail-scroll">
          <h1 className="lt note-detail-title">{selected.title || 'Untitled note'}</h1>
          <div className="note-detail-badges">
            <span className="badge acc">{selected.category}</span>
            {selected.pinned && (
              <span className="badge acc">
                <PinIcon size={12} />
                Pinned
              </span>
            )}
            <span className="badge note-lock-badge">
              <LockIcon size={12} />
              Encrypted
            </span>
          </div>
          <div className="note-detail-dates">
            <span>
              <strong>Edited</strong> {formatFullDateTime(selected.updatedAt)}
            </span>
            <span>
              <strong>Created</strong> {formatFullDateTime(selected.createdAt)}
            </span>
          </div>
          {hasBody && (
            <div
              className="note-detail-body rich-text"
              dangerouslySetInnerHTML={{ __html: bodyHtml }}
            />
          )}
          {images.length > 0 && (
            <div className={`note-gallery${images.length === 1 ? ' single' : ''}`}>
              {images.map((image) => (
                <button
                  key={image.id}
                  type="button"
                  onClick={() => setLightboxImage(image)}
                  aria-label="View photo"
                >
                  <img src={image.dataUrl} alt="" />
                </button>
              ))}
            </div>
          )}
          <div className="group note-detail-danger" style={{ marginTop: 32 }}>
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
        {lightboxImage && (
          <div
            className="note-lightbox"
            role="dialog"
            aria-modal="true"
            aria-label="Photo"
            onClick={() => setLightboxImage(null)}
          >
            <button
              className="note-lightbox-close"
              type="button"
              onClick={() => setLightboxImage(null)}
              aria-label="Close photo"
            >
              <XIcon size={22} />
            </button>
            <img
              src={lightboxImage.dataUrl}
              alt=""
              onClick={(e) => e.stopPropagation()}
            />
          </div>
        )}
        {deleteDialog}
      </div>
    )
  }

  return (
    <div className="screen notes-list-screen" ref={screenRef}>
      <Header
        left={
          <button
            className="ibtn notes-back"
            type="button"
            onClick={() => setCategoriesOpen(true)}
            aria-label="Browse note categories"
          >
            <ChevronLeftIcon size={26} />
          </button>
        }
        title="Notes"
        right={
          <button
            className="ibtn"
            type="button"
            onClick={() => setMenuOpen(true)}
            aria-label="Notes options"
          >
            <DotsIcon size={22} />
          </button>
        }
      />
      <main className="scroll notes-scroll" ref={scrollRef}>
        {category !== 'All' && (
          <div className="notes-filter-row">
            <button
              className="notes-filter-chip"
              type="button"
              onClick={() => setCategory('All')}
              aria-label={`Clear ${category} filter`}
            >
              <FolderIcon size={14} />
              <span>{category}</span>
              <XIcon size={14} />
            </button>
            <span className="cap">
              {notes.filter((n) => n.category === category).length}{' '}
              {notes.filter((n) => n.category === category).length === 1 ? 'note' : 'notes'}
            </span>
          </div>
        )}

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
            <div className="notes-results-count">
              {filtered.length} {filtered.length === 1 ? 'result' : 'results'}
            </div>
            <div className="notes-group-card">
              {searchResults.map((note) => (
                <NoteListRow key={note.id} note={note} onOpen={() => setSelectedId(note.id)} />
              ))}
            </div>
          </>
        ) : (
          <>
            {pinnedNotes.length > 0 && (
              <section className="notes-group">
                <h2 className="notes-group-title">Pinned</h2>
                <div className="notes-group-card">
                  {pinnedNotes.map((note) => (
                    <NoteListRow key={note.id} note={note} onOpen={() => setSelectedId(note.id)} />
                  ))}
                </div>
              </section>
            )}
            {regularGroups.map((group) => (
              <section className="notes-group" key={group.key}>
                <h2 className="notes-group-title">{group.label}</h2>
                <div className="notes-group-card">
                  {group.notes.map((note) => (
                    <NoteListRow
                      key={note.id}
                      note={note}
                      onOpen={() => setSelectedId(note.id)}
                    />
                  ))}
                </div>
              </section>
            ))}
          </>
        )}
      </main>

      <div className="notes-dock">
        <div className="notes-search">
          <SearchIcon size={18} />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search notes"
            aria-label="Search notes"
            autoComplete="off"
          />
          {query && (
            <button
              className="ibtn"
              type="button"
              onClick={() => setQuery('')}
              aria-label="Clear search"
            >
              <XIcon size={18} />
            </button>
          )}
        </div>
        <button
          className="notes-compose"
          type="button"
          onClick={() => openEditor(null)}
          aria-label="New note"
        >
          <SquarePenIcon size={23} />
        </button>
      </div>

      <Sheet open={menuOpen} onClose={() => setMenuOpen(false)} title="Notes">
        <div className="group plain notes-menu">
          <button
            className="li"
            type="button"
            onClick={() => {
              setMenuOpen(false)
              openEditor(null)
            }}
          >
            <span className="glyph">
              <SquarePenIcon size={17} />
            </span>
            <span className="grow">New note</span>
          </button>
          <button
            className="li"
            type="button"
            onClick={() => {
              setMenuOpen(false)
              setCategoriesOpen(true)
            }}
          >
            <span className="glyph">
              <FolderIcon size={17} />
            </span>
            <span className="grow">Categories</span>
            <ChevronRightIcon size={18} className="chev" />
          </button>
          {category !== 'All' && (
            <button
              className="li"
              type="button"
              onClick={() => {
                setMenuOpen(false)
                setCategory('All')
                setSelectedId(null)
              }}
            >
              <span className="glyph">
                <NoteIcon size={17} />
              </span>
              <span className="grow">Show all notes</span>
            </button>
          )}
        </div>
      </Sheet>
    </div>
  )
}
