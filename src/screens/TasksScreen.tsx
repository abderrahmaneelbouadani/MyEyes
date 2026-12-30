import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { useVault } from '../context/VaultContext'
import { useToast } from '../context/ToastContext'
import { createId, dueDateLabel, formatShortDate, todayISO } from '../lib/format'
import {
  PRIORITIES,
  type Checklist,
  type Priority,
  type Task,
  type VaultRecord,
} from '../types'
import { Header } from '../components/Header'
import { Sheet } from '../components/Sheet'
import { ConfirmDialog } from '../components/ConfirmDialog'
import { EmptyState } from '../components/EmptyState'
import {
  CalendarIcon,
  CheckIcon,
  EditIcon,
  FolderIcon,
  PlusIcon,
  TrashIcon,
  TasksIcon,
} from '../components/Icons'

interface TasksScreenProps {
  createRequest: number
  focusRecord: VaultRecord | null
  onConsumeFocus: () => void
}

interface TaskForm {
  title: string
  checklistId: string
  dueDate: string
  priority: Priority
  completed: boolean
}

const EMPTY_FORM: TaskForm = {
  title: '',
  checklistId: '',
  dueDate: '',
  priority: 'medium',
  completed: false,
}

const PRIORITY_LABEL: Record<Priority, string> = {
  low: 'Low',
  medium: 'Medium',
  high: 'High',
}

export function TasksScreen({
  createRequest,
  focusRecord,
  onConsumeFocus,
}: TasksScreenProps) {
  const { records, saveRecord, deleteVaultRecord } = useVault()
  const { notify } = useToast()
  const [listFilter, setListFilter] = useState<string>('all')
  const [statusFilter, setStatusFilter] = useState<'all' | 'pending' | 'completed'>('all')
  const [editing, setEditing] = useState<Task | null>(null)
  const [editorOpen, setEditorOpen] = useState(false)
  const [form, setForm] = useState<TaskForm>(EMPTY_FORM)
  const [formError, setFormError] = useState('')
  const [saving, setSaving] = useState(false)
  const [deleteTarget, setDeleteTarget] = useState<{ kind: 'task'; task: Task } | { kind: 'checklist'; list: Checklist } | null>(null)
  const [listsSheet, setListsSheet] = useState(false)
  const [newListName, setNewListName] = useState('')
  const [renamingList, setRenamingList] = useState<Checklist | null>(null)
  const [renameValue, setRenameValue] = useState('')

  const checklists = useMemo(
    () =>
      records
        .filter((r): r is Checklist => r.kind === 'checklist')
        .sort((a, b) => a.createdAt - b.createdAt),
    [records],
  )
  const tasks = useMemo(
    () =>
      records
        .filter((r): r is Task => r.kind === 'task')
        .sort((a, b) => {
          if (a.completed !== b.completed) return Number(a.completed) - Number(b.completed)
          const da = a.dueDate || '9999-12-31'
          const db = b.dueDate || '9999-12-31'
          if (da !== db) return da.localeCompare(db)
          const rank = { high: 0, medium: 1, low: 2 }
          return rank[a.priority] - rank[b.priority]
        }),
    [records],
  )

  const openEditor = (task: Task | null) => {
    if (listFilter !== 'all' && !checklists.some((c) => c.id === listFilter)) {
      setListFilter('all')
    }
    setEditing(task)
    setEditorOpen(true)
    setForm(
      task
        ? {
            title: task.title,
            checklistId: task.checklistId,
            dueDate: task.dueDate,
            priority: task.priority,
            completed: task.completed,
          }
        : {
            ...EMPTY_FORM,
            checklistId: listFilter !== 'all' ? listFilter : (checklists[0]?.id ?? ''),
          },
    )
    setFormError('')
  }

  useEffect(() => {
    if (createRequest > 0) openEditor(null)
  }, [createRequest])

  useEffect(() => {
    if (focusRecord?.kind === 'task') {
      openEditor(focusRecord)
      onConsumeFocus()
    }
  }, [focusRecord, onConsumeFocus])

  const scopedTasks = useMemo(
    () => (listFilter === 'all' ? tasks : tasks.filter((t) => t.checklistId === listFilter)),
    [tasks, listFilter],
  )
  const visibleTasks = useMemo(
    () =>
      scopedTasks.filter((t) =>
        statusFilter === 'all'
          ? true
          : statusFilter === 'pending'
            ? !t.completed
            : t.completed,
      ),
    [scopedTasks, statusFilter],
  )
  const completedCount = scopedTasks.filter((t) => t.completed).length
  const progress = scopedTasks.length
    ? Math.round((completedCount / scopedTasks.length) * 100)
    : 0

  const today = todayISO()
  const taskGroups = useMemo(() => {
    const todayItems: Task[] = []
    const upcomingItems: Task[] = []
    const unscheduledItems: Task[] = []
    for (const task of visibleTasks) {
      if (!task.dueDate) unscheduledItems.push(task)
      else if (task.dueDate <= today) todayItems.push(task)
      else upcomingItems.push(task)
    }
    return [
      { title: 'Today', items: todayItems },
      { title: 'Upcoming', items: upcomingItems },
      { title: 'No due date', items: unscheduledItems },
    ].filter((g) => g.items.length > 0)
  }, [visibleTasks, today])

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setFormError('')
    if (!form.title.trim()) {
      setFormError('Enter a task title')
      return
    }
    setSaving(true)
    try {
      const now = Date.now()
      let checklistId = form.checklistId
      if (!checklistId) {
        const list: Checklist = {
          id: createId(),
          kind: 'checklist',
          name: 'My List',
          createdAt: now,
          updatedAt: now,
        }
        await saveRecord(list)
        checklistId = list.id
      }
      const task: Task = {
        id: editing?.id ?? createId(),
        kind: 'task',
        title: form.title.trim(),
        checklistId,
        dueDate: form.dueDate,
        priority: form.priority,
        completed: editing ? form.completed : false,
        completedAt: editing
          ? form.completed
            ? (editing.completedAt ?? now)
            : null
          : null,
        createdAt: editing?.createdAt ?? now,
        updatedAt: now,
      }
      await saveRecord(task)
      setEditorOpen(false)
      setForm(EMPTY_FORM)
      notify(editing ? 'Task updated' : 'Task added', 'success')
    } catch {
      setFormError('Could not save task')
    } finally {
      setSaving(false)
    }
  }

  const toggleComplete = async (task: Task) => {
    const completed = !task.completed
    try {
      await saveRecord({
        ...task,
        completed,
        completedAt: completed ? Date.now() : null,
        updatedAt: Date.now(),
      })
      if (completed) notify('Nice work — task completed', 'success')
    } catch {
      notify('Could not update task', 'error')
    }
  }

  const addChecklist = async (e: FormEvent) => {
    e.preventDefault()
    const name = newListName.trim()
    if (!name) return
    const now = Date.now()
    await saveRecord({ id: createId(), kind: 'checklist', name, createdAt: now, updatedAt: now })
    setNewListName('')
    notify('Checklist created', 'success')
  }

  const saveRename = async (e: FormEvent) => {
    e.preventDefault()
    if (!renamingList || !renameValue.trim()) return
    await saveRecord({ ...renamingList, name: renameValue.trim(), updatedAt: Date.now() })
    setRenamingList(null)
    notify('Checklist renamed', 'success')
  }

  const confirmDelete = async () => {
    if (!deleteTarget) return
    try {
      if (deleteTarget.kind === 'task') {
        await deleteVaultRecord(deleteTarget.task.id)
        notify('Task deleted', 'success')
      } else {
        const doomed = tasks.filter((t) => t.checklistId === deleteTarget.list.id)
        for (const t of doomed) await deleteVaultRecord(t.id)
        await deleteVaultRecord(deleteTarget.list.id)
        if (listFilter === deleteTarget.list.id) setListFilter('all')
        notify('Checklist and its tasks deleted', 'success')
      }
      setDeleteTarget(null)
      setEditorOpen(false)
    } catch {
      notify('Could not delete', 'error')
    }
  }

  const listName = (id: string) => checklists.find((c) => c.id === id)?.name ?? 'My List'

  return (
    <div className="screen">
      <Header
        title="Tasks"
        subtitle={`${scopedTasks.filter((t) => !t.completed).length} pending · ${checklists.length} ${checklists.length === 1 ? 'checklist' : 'checklists'}`}
        action={
          <div className="header-actions">
            <button
              className="icon-btn icon-btn--tinted"
              type="button"
              onClick={() => setListsSheet(true)}
              aria-label="Manage checklists"
              title="Manage checklists"
            >
              <FolderIcon size={19} />
            </button>
            <button
              className="icon-btn icon-btn--primary"
              type="button"
              onClick={() => openEditor(null)}
              aria-label="Add task"
            >
              <PlusIcon size={21} />
            </button>
          </div>
        }
      />

      <div className="progress-card">
        <div className="progress-head">
          <span>
            <strong>{listFilter === 'all' ? 'All tasks' : listName(listFilter)}</strong>
            <small>{completedCount} of {scopedTasks.length} completed</small>
          </span>
          <span className="progress-percent">{progress}%</span>
        </div>
        <div className="progress-track" role="progressbar" aria-valuenow={progress} aria-valuemin={0} aria-valuemax={100}>
          <div className="progress-fill" style={{ width: `${progress}%` }} />
        </div>
      </div>

      {checklists.length > 0 && (
        <div className="chips-scroll" role="group" aria-label="Filter by checklist">
          <button
            type="button"
            className={`chip-chip ${listFilter === 'all' ? 'chip-chip--active' : ''}`}
            onClick={() => setListFilter('all')}
            aria-pressed={listFilter === 'all'}
          >
            All lists
          </button>
          {checklists.map((list) => (
            <button
              key={list.id}
              type="button"
              className={`chip-chip ${listFilter === list.id ? 'chip-chip--active' : ''}`}
              onClick={() => setListFilter(list.id)}
              aria-pressed={listFilter === list.id}
            >
              {list.name}
            </button>
          ))}
        </div>
      )}

      <div className="segmented" role="tablist" aria-label="Filter tasks by status">
        {(['all', 'pending', 'completed'] as const).map((status) => (
          <button
            key={status}
            type="button"
            role="tab"
            aria-selected={statusFilter === status}
            className={`segmented-btn ${statusFilter === status ? 'segmented-btn--active' : ''}`}
            onClick={() => setStatusFilter(status)}
          >
            {status === 'all' ? 'All' : status === 'pending' ? 'Pending' : 'Completed'}
          </button>
        ))}
      </div>

      {visibleTasks.length === 0 ? (
        <EmptyState
          icon={<TasksIcon size={30} />}
          title={
            tasks.length === 0
              ? 'Nothing on your list'
              : statusFilter === 'completed'
                ? 'No completed tasks'
                : 'Nothing pending here'
          }
          description={
            tasks.length === 0
              ? 'Create checklists and track your day, one task at a time.'
              : 'Try another filter or add a new task.'
          }
          action={
            tasks.length === 0 ? (
              <button className="btn btn--primary" type="button" onClick={() => openEditor(null)}>
                <PlusIcon size={17} /> Add task
              </button>
            ) : undefined
          }
        />
      ) : (
        taskGroups.map((group, index) => (
          <section
            key={group.title}
            className={index === 0 ? 'task-section' : 'task-section task-section--spaced'}
          >
            <div className="section-head">
              <h2 className="section-title">{group.title}</h2>
              <span className="section-count">{group.items.length}</span>
            </div>
            <div className="card-list">
              {group.items.map((task) => {
                const due = dueDateLabel(task.dueDate)
                return (
                  <div key={task.id} className={`task-row ${task.completed ? 'task-row--done' : ''}`}>
                    <button
                      type="button"
                      className={`task-check task-check--${task.priority} ${task.completed ? 'task-check--checked' : ''}`}
                      onClick={() => void toggleComplete(task)}
                      aria-label={task.completed ? `Unmark ${task.title}` : `Complete ${task.title}`}
                    >
                      {task.completed && <CheckIcon size={14} strokeWidth={2.5} />}
                    </button>
                    <div className="task-row-main">
                      <span className="task-row-title">{task.title}</span>
                      <div className="task-row-meta">
                        {checklists.length > 1 && <span className="task-list-tag">{listName(task.checklistId)}</span>}
                        {due.label && (
                          <span className={`due-tag ${due.overdue ? 'due-tag--overdue' : due.today ? 'due-tag--today' : ''}`}>
                            <CalendarIcon size={12} /> {due.label}
                          </span>
                        )}
                        <span className={`priority-tag priority-tag--${task.priority}`}>
                          <span className={`priority-dot priority-dot--${task.priority}`} />
                          {PRIORITY_LABEL[task.priority]}
                        </span>
                      </div>
                    </div>
                    <div className="task-row-actions">
                      <button
                        className="icon-btn"
                        type="button"
                        onClick={() => openEditor(task)}
                        aria-label={`Edit ${task.title}`}
                      >
                        <EditIcon size={16} />
                      </button>
                      <button
                        className="icon-btn icon-btn--subtle-danger"
                        type="button"
                        onClick={() => setDeleteTarget({ kind: 'task', task })}
                        aria-label={`Delete ${task.title}`}
                      >
                        <TrashIcon size={16} />
                      </button>
                    </div>
                  </div>
                )
              })}
            </div>
          </section>
        ))
      )}

      <Sheet
        open={editorOpen}
        onClose={() => setEditorOpen(false)}
        title={editing ? 'Edit task' : 'New task'}
        action={
          <button
            className="btn btn--primary btn--sm"
            type="submit"
            form="task-form"
            disabled={saving}
          >
            {saving ? 'Saving…' : editing ? 'Save' : 'Add'}
          </button>
        }
        footer={
          <div className="button-row">
            {editing && (
              <button
                className="icon-btn icon-btn--danger"
                type="button"
                onClick={() => setDeleteTarget({ kind: 'task', task: editing })}
                aria-label="Delete task"
              >
                <TrashIcon size={18} />
              </button>
            )}
            <button className="btn btn--secondary" type="button" onClick={() => setEditorOpen(false)}>
              Cancel
            </button>
            <button className="btn btn--primary" type="submit" form="task-form" disabled={saving}>
              {saving ? 'Saving…' : editing ? 'Save changes' : 'Add task'}
            </button>
          </div>
        }
      >
        <form id="task-form" className="form" onSubmit={(e) => void submit(e)}>
          <div className="field">
            <label className="field-label" htmlFor="task-title">Task *</label>
            <input
              id="task-title"
              className="input"
              value={form.title}
              onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))}
              placeholder="What needs to be done?"
              required
              autoComplete="off"
            />
          </div>

          <div className="field">
            <label className="field-label" htmlFor="task-list">Checklist</label>
            <select
              id="task-list"
              className="input select"
              value={form.checklistId}
              onChange={(e) => setForm((p) => ({ ...p, checklistId: e.target.value }))}
            >
              {checklists.length === 0 && <option value="">My List (created automatically)</option>}
              {checklists.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
          </div>

          <div className="field-row">
            <div className="field">
              <label className="field-label" htmlFor="task-due">Due date (optional)</label>
              <input
                id="task-due"
                className="input"
                type="date"
                value={form.dueDate}
                onChange={(e) => setForm((p) => ({ ...p, dueDate: e.target.value }))}
              />
            </div>
            <div className="field">
              <span className="field-label">Priority</span>
              <div className="priority-picker" role="group" aria-label="Priority">
                {PRIORITIES.map((p) => (
                  <button
                    key={p}
                    type="button"
                    className={`priority-btn priority-btn--${p} ${form.priority === p ? 'priority-btn--active' : ''}`}
                    onClick={() => setForm((prev) => ({ ...prev, priority: p }))}
                    aria-pressed={form.priority === p}
                  >
                    {PRIORITY_LABEL[p]}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {editing && (
            <label className="checkbox-line">
              <input
                type="checkbox"
                checked={form.completed}
                onChange={(e) => setForm((p) => ({ ...p, completed: e.target.checked }))}
              />
              <span>Mark as completed</span>
            </label>
          )}

          {editing && (
            <p className="meta-dates">
              Created {formatShortDate(editing.createdAt)} · Updated {formatShortDate(editing.updatedAt)}
            </p>
          )}
          {formError && <p className="form-error" role="alert">{formError}</p>}
        </form>
      </Sheet>

      <Sheet
        open={listsSheet}
        onClose={() => setListsSheet(false)}
        title="Checklists"
        subtitle="Organize tasks into multiple lists"
      >
        <form className="inline-form" onSubmit={(e) => void addChecklist(e)}>
          <input
            className="input"
            value={newListName}
            onChange={(e) => setNewListName(e.target.value)}
            placeholder="New checklist name"
            aria-label="New checklist name"
            maxLength={50}
          />
          <button className="btn btn--primary" type="submit" disabled={!newListName.trim()}>
            <PlusIcon size={17} /> Add
          </button>
        </form>

        <div className="card-list card-list--compact">
          {checklists.length === 0 && <p className="hint-text">No checklists yet. Create one above.</p>}
          {checklists.map((list) => {
            const count = tasks.filter((t) => t.checklistId === list.id).length
            return (
              <div key={list.id} className="list-row">
                {renamingList?.id === list.id ? (
                  <form className="inline-form inline-form--grow" onSubmit={(e) => void saveRename(e)}>
                    <input
                      className="input"
                      value={renameValue}
                      onChange={(e) => setRenameValue(e.target.value)}
                      autoFocus
                      aria-label="Rename checklist"
                      maxLength={50}
                    />
                    <button className="btn btn--primary btn--sm" type="submit">Save</button>
                    <button
                      className="btn btn--secondary btn--sm"
                      type="button"
                      onClick={() => setRenamingList(null)}
                    >
                      Cancel
                    </button>
                  </form>
                ) : (
                  <>
                    <span className="avatar avatar--blue"><FolderIcon size={17} /></span>
                    <span className="list-row-main">
                      <span className="list-row-title">{list.name}</span>
                      <span className="list-row-sub">{count} {count === 1 ? 'task' : 'tasks'}</span>
                    </span>
                    <button
                      className="icon-btn"
                      type="button"
                      onClick={() => {
                        setRenamingList(list)
                        setRenameValue(list.name)
                      }}
                      aria-label={`Rename ${list.name}`}
                    >
                      <EditIcon size={16} />
                    </button>
                    <button
                      className="icon-btn icon-btn--subtle-danger"
                      type="button"
                      onClick={() => setDeleteTarget({ kind: 'checklist', list })}
                      aria-label={`Delete ${list.name}`}
                    >
                      <TrashIcon size={16} />
                    </button>
                  </>
                )}
              </div>
            )
          })}
        </div>
      </Sheet>

      <ConfirmDialog
        open={deleteTarget !== null}
        title={deleteTarget?.kind === 'checklist' ? 'Delete checklist?' : 'Delete task?'}
        message={
          deleteTarget?.kind === 'task'
            ? `“${deleteTarget.task.title}” will be permanently deleted.`
            : deleteTarget?.kind === 'checklist'
              ? `“${deleteTarget.list.name}” and all tasks inside it will be permanently deleted. This cannot be undone.`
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
