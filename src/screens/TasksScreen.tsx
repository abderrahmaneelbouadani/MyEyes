import {
  useEffect,
  useMemo,
  useState,
  type CSSProperties,
  type FormEvent,
  type ReactNode,
} from 'react'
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
import { NavBack, ProgressCard, TaskRow } from '../components/Rows'
import { useScreenMotion } from '../components/motion'
import {
  CalendarIcon,
  CheckIcon,
  CircleAlertIcon,
  EditIcon,
  FolderIcon,
  LockIcon,
  PlusIcon,
  RotateCcwIcon,
  TasksIcon,
  TrashIcon,
} from '../components/Icons'

interface TasksScreenProps {
  createRequest: number
  focusRecord: VaultRecord | null
  onConsumeFocus: () => void
  onConsumeCreate: () => void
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

type TaskTab = 'today' | 'upcoming' | 'done' | 'lists'

const TASK_TABS = [
  ['today', 'Today'],
  ['upcoming', 'Upcoming'],
  ['done', 'Done'],
  ['lists', 'Lists'],
] as const

const segStyle = (count: number, index: number) =>
  ({ '--n': count, '--i': Math.max(0, index) }) as CSSProperties

export function TasksScreen({
  createRequest,
  focusRecord,
  onConsumeFocus,
  onConsumeCreate,
}: TasksScreenProps) {
  const { records, saveRecord, deleteVaultRecord, lock } = useVault()
  const { notify } = useToast()
  const [tab, setTab] = useState<TaskTab>('today')
  const [listFilter, setListFilter] = useState<string>('all')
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
  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(null)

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

  const selectedTask = useMemo(
    () => tasks.find((task) => task.id === selectedTaskId) ?? null,
    [tasks, selectedTaskId],
  )

  const screenRef = useScreenMotion({
    route: selectedTask ? `tasks:detail:${selectedTask.id}` : 'tasks:list',
    depth: selectedTask ? 1 : 0,
    filter: selectedTask ? '' : `${tab}:${listFilter}`,
  })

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
            dueDate: todayISO(),
            checklistId: listFilter !== 'all' ? listFilter : (checklists[0]?.id ?? ''),
          },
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
    if (focusRecord?.kind === 'task') {
      setSelectedTaskId(focusRecord.id)
      onConsumeFocus()
    }
  }, [focusRecord, onConsumeFocus])

  const scopedTasks = useMemo(
    () => (listFilter === 'all' ? tasks : tasks.filter((t) => t.checklistId === listFilter)),
    [tasks, listFilter],
  )

  const today = todayISO()
  const tomorrow = (() => {
    const d = new Date(`${today}T00:00:00`)
    d.setDate(d.getDate() + 1)
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
  })()
  const nextWeek = (() => {
    const d = new Date(`${today}T00:00:00`)
    d.setDate(d.getDate() + 7)
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
  })()

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setFormError('')
    if (!form.title.trim()) {
      setFormError('Enter a task name.')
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
        if (selectedTaskId === deleteTarget.task.id) setSelectedTaskId(null)
        notify('Task deleted', 'success')
      } else {
        const doomed = tasks.filter((t) => t.checklistId === deleteTarget.list.id)
        for (const t of doomed) await deleteVaultRecord(t.id)
        await deleteVaultRecord(deleteTarget.list.id)
        if (listFilter === deleteTarget.list.id) setListFilter('all')
        if (selectedTask && selectedTask.checklistId === deleteTarget.list.id) {
          setSelectedTaskId(null)
        }
        notify('Checklist and its tasks deleted', 'success')
      }
      setDeleteTarget(null)
      setEditorOpen(false)
    } catch {
      notify('Could not delete', 'error')
    }
  }

  const listName = (id: string) => checklists.find((c) => c.id === id)?.name ?? 'My List'

  const taskRow = (task: Task) => (
    <TaskRow
      key={task.id}
      task={task}
      listLabel={listName(task.checklistId)}
      onToggle={() => toggleComplete(task)}
      onOpen={() => setSelectedTaskId(task.id)}
    />
  )

  const emptyGroup = (text: string) => <div className="group"><div className="li sub">{text}</div></div>

  const todayItems = scopedTasks.filter((t) => t.dueDate && (t.dueDate === today || (t.dueDate < today && !t.completed)))
  const upcomingItems = scopedTasks
    .filter((t) => !t.completed && (!t.dueDate || t.dueDate > today))
    .sort((a, b) => (a.dueDate || '9999').localeCompare(b.dueDate || '9999'))
  const doneItems = scopedTasks.filter((t) => t.completed)

  let body: ReactNode
  if (tasks.length === 0) {
    body = (
      <EmptyState
        icon={<TasksIcon size={32} />}
        title="No tasks yet"
        description="Plan your first task."
        action={
          <button className="btn btn--primary" type="button" onClick={() => openEditor(null)}>
            <PlusIcon size={20} /> Add task
          </button>
        }
      />
    )
  } else if (tab === 'today') {
    body = (
      <>
        <ProgressCard done={todayItems.filter((t) => t.completed).length} total={todayItems.length} label="Today" />
        <h3 className="sec">To do</h3>
        {todayItems.filter((t) => !t.completed).length ? (
          <div className="group">{todayItems.filter((t) => !t.completed).map(taskRow)}</div>
        ) : (
          emptyGroup('All done for today.')
        )}
        <h3 className="sec muted">Completed</h3>
        {todayItems.filter((t) => t.completed).length ? (
          <div className="group">{todayItems.filter((t) => t.completed).map(taskRow)}</div>
        ) : (
          emptyGroup('Nothing completed yet.')
        )}
      </>
    )
  } else if (tab === 'upcoming') {
    const dates = [...new Set(upcomingItems.map((t) => t.dueDate))]
    body = dates.length ? (
      dates.map((d) => (
        <div key={d}>
          <h3 className="sec">{dueDateLabel(d).label || 'No due date'}</h3>
          <div className="group">{upcomingItems.filter((t) => t.dueDate === d).map(taskRow)}</div>
        </div>
      ))
    ) : (
      <EmptyState
        icon={<CalendarIcon size={32} />}
        title="Nothing upcoming"
        description="Tasks with future dates appear here."
      />
    )
  } else if (tab === 'done') {
    body = doneItems.length ? (
      <>
        <div className="label">{doneItems.length} completed</div>
        <div className="group">{doneItems.map(taskRow)}</div>
      </>
    ) : (
      <EmptyState
        icon={<TasksIcon size={32} />}
        title="Nothing completed"
        description="Finished tasks appear here."
      />
    )
  } else {
    body = checklists.length ? (
      checklists.map((list) => {
        const x = tasks.filter((t) => t.checklistId === list.id)
        const d = x.filter((t) => t.completed).length
        return (
          <ProgressCard
            key={list.id}
            done={d}
            total={x.length}
            label={list.name}
            onClick={() => {
              setListFilter(list.id)
              setTab('today')
            }}
          />
        )
      })
    ) : (
      <EmptyState
        icon={<FolderIcon size={32} />}
        title="No checklists yet"
        description="Use the folder button to create a checklist."
      />
    )
  }

  return (
    <div className="screen" ref={screenRef}>
      {selectedTask ? (
        <>
          <Header
            left={<NavBack label="Tasks" onClick={() => setSelectedTaskId(null)} />}
            right={
              <button className="tbtn" type="button" onClick={() => openEditor(selectedTask)}>
                Edit
              </button>
            }
          />
          <main className="scroll">
            <div className="group">
              <TaskRow
                task={selectedTask}
                inDetail
                listLabel={listName(selectedTask.checklistId)}
                onToggle={() => toggleComplete(selectedTask)}
                onOpen={() => setSelectedTaskId(selectedTask.id)}
              />
            </div>
            <div className="group plain" style={{ marginTop: 16 }}>
              <div className="li">
                <span className="grow">Status</span>
                <span className="val">{selectedTask.completed ? 'Completed' : 'Pending'}</span>
              </div>
              <div className="li">
                <span className="grow">List</span>
                <span className="val">{listName(selectedTask.checklistId)}</span>
              </div>
              <div className="li">
                <span className="grow">Due date</span>
                <span className="val">{dueDateLabel(selectedTask.dueDate).label || '—'}</span>
              </div>
              <div className="li">
                <span className="grow">Priority</span>
                <span className="val">{PRIORITY_LABEL[selectedTask.priority]}</span>
              </div>
            </div>
            <button
              className="btn btn--primary"
              style={{ marginTop: 24 }}
              type="button"
              onClick={() => void toggleComplete(selectedTask)}
            >
              {selectedTask.completed ? <RotateCcwIcon size={20} /> : <CheckIcon size={20} />}
              {selectedTask.completed ? 'Mark as pending' : 'Mark complete'}
            </button>
            <div className="group" style={{ marginTop: 12 }}>
              <button
                className="li danger"
                type="button"
                onClick={() => setDeleteTarget({ kind: 'task', task: selectedTask })}
              >
                <TrashIcon size={20} />
                <span className="grow">Delete task</span>
              </button>
            </div>
          </main>
        </>
      ) : (
        <>
          <Header
            right={
              <>
                <button
                  className="ibtn"
                  type="button"
                  onClick={() => setListsSheet(true)}
                  aria-label="Manage checklists"
                  title="Manage checklists"
                >
                  <FolderIcon size={20} />
                </button>
                <button className="ibtn" type="button" onClick={lock} aria-label="Lock now">
                  <LockIcon size={20} />
                </button>
              </>
            }
          />
          <main className="scroll has-fab">
            <h1 className="lt" style={{ marginBottom: 12 }}>Tasks</h1>
            <div
              className="seg slide"
              role="tablist"
              aria-label="Filter tasks"
              style={segStyle(TASK_TABS.length, TASK_TABS.findIndex(([k]) => k === tab))}
            >
              {TASK_TABS.map(([k, l]) => (
                <button
                  key={k}
                  type="button"
                  role="tab"
                  aria-selected={tab === k}
                  onClick={() => {
                    setTab(k)
                    if (k !== 'lists') setListFilter('all')
                  }}
                  aria-pressed={tab === k}
                >
                  {l}
                </button>
              ))}
            </div>
            {listFilter !== 'all' && (
              <div className="chips" role="group" aria-label="Active checklist">
                <button
                  className="chip"
                  type="button"
                  onClick={() => setListFilter('all')}
                  aria-pressed={false}
                >
                  All lists
                </button>
                <button className="chip" type="button" aria-pressed="true">
                  {listName(listFilter)}
                </button>
              </div>
            )}
            {body}
          </main>

          <button className="fab" type="button" onClick={() => openEditor(null)} aria-label="Add task">
            <PlusIcon size={28} />
          </button>
        </>
      )}

      <Sheet
        open={editorOpen}
        onClose={() => setEditorOpen(false)}
        title={editing ? 'Edit task' : 'New task'}
        action={
          <button
            className="tbtn strong"
            type="submit"
            form="task-form"
            disabled={saving}
          >
            {saving ? 'Saving…' : 'Save'}
          </button>
        }
      >
        {formError && (
          <div className="err" role="alert">
            <CircleAlertIcon size={16} />
            <span>{formError}</span>
          </div>
        )}
        <form id="task-form" className="form" onSubmit={(e) => void submit(e)}>
          <div className="field">
            <label htmlFor="task-title">Task</label>
            <div className="input">
              <input
                id="task-title"
                value={form.title}
                onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))}
                placeholder="What needs doing?"
                required
                autoComplete="off"
              />
            </div>
          </div>

          <div className="field">
            <label>List</label>
            <div className="chips wrap">
              {(checklists.length ? checklists : [{ id: '', name: 'My List' }]).map((l) => (
                <button
                  key={l.id || 'default'}
                  className="chip"
                  type="button"
                  onClick={() => setForm((p) => ({ ...p, checklistId: l.id }))}
                  aria-pressed={form.checklistId === l.id}
                >
                  {l.name}
                </button>
              ))}
            </div>
          </div>

          <div className="field">
            <label>Priority</label>
            <div
              className="seg slide"
              style={segStyle(PRIORITIES.length, PRIORITIES.indexOf(form.priority))}
            >
              {PRIORITIES.map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => setForm((prev) => ({ ...prev, priority: p }))}
                  aria-pressed={form.priority === p}
                >
                  {PRIORITY_LABEL[p]}
                </button>
              ))}
            </div>
          </div>

          <div className="field">
            <label>Due date</label>
            <div className="chips wrap">
              {([
                ['Today', today],
                ['Tomorrow', tomorrow],
                ['Next week', nextWeek],
                ['No date', ''],
              ] as const).map(([l, v]) => (
                <button
                  key={l}
                  className="chip"
                  type="button"
                  onClick={() => setForm((p) => ({ ...p, dueDate: v }))}
                  aria-pressed={form.dueDate === v}
                >
                  {l}
                </button>
              ))}
            </div>
          </div>

          <div className="field">
            <label htmlFor="task-due">Or choose a date</label>
            <div className="input">
              <input
                id="task-due"
                type="date"
                value={form.dueDate}
                onChange={(e) => setForm((p) => ({ ...p, dueDate: e.target.value }))}
              />
            </div>
          </div>

          {editing && (
            <label className="checkbox-line" style={{ marginTop: 16 }}>
              <input
                type="checkbox"
                checked={form.completed}
                onChange={(e) => setForm((p) => ({ ...p, completed: e.target.checked }))}
              />
              <span>Mark as completed</span>
            </label>
          )}

          {editing && (
            <p className="cap" style={{ marginTop: 16, marginLeft: 4 }}>
              Created {formatShortDate(editing.createdAt)} · Updated {formatShortDate(editing.updatedAt)}
            </p>
          )}
          <button className="btn btn--primary" style={{ marginTop: 20 }} type="submit" disabled={saving}>
            {saving ? 'Saving…' : 'Save task'}
          </button>
          {editing && (
            <button
              className="li danger"
              style={{ marginTop: 12, borderRadius: 16 }}
              type="button"
              onClick={() => setDeleteTarget({ kind: 'task', task: editing })}
            >
              <TrashIcon size={20} />
              <span className="grow">Delete task</span>
            </button>
          )}
        </form>
      </Sheet>

      <Sheet open={listsSheet} onClose={() => setListsSheet(false)} title="Checklists">
        <form className="inline-form" onSubmit={(e) => void addChecklist(e)}>
          <div className="input">
            <input
              value={newListName}
              onChange={(e) => setNewListName(e.target.value)}
              placeholder="New checklist name"
              aria-label="New checklist name"
              maxLength={50}
            />
          </div>
          <button className="btn btn--primary" type="submit" disabled={!newListName.trim()}>
            <PlusIcon size={17} /> Add
          </button>
        </form>

        <div className="group" style={{ marginTop: 16 }}>
          {checklists.length === 0 && <div className="li sub">No checklists yet. Create one above.</div>}
          {checklists.map((list) => {
            const count = tasks.filter((t) => t.checklistId === list.id).length
            return (
              <div key={list.id} className="li">
                {renamingList?.id === list.id ? (
                  <form className="inline-form grow" onSubmit={(e) => void saveRename(e)}>
                    <div className="input">
                      <input
                        value={renameValue}
                        onChange={(e) => setRenameValue(e.target.value)}
                        autoFocus
                        aria-label="Rename checklist"
                        maxLength={50}
                      />
                    </div>
                    <button className="tbtn strong" type="submit">Save</button>
                  </form>
                ) : (
                  <>
                    <span className="glyph"><FolderIcon size={17} /></span>
                    <span className="grow">
                      <span className="trunc">{list.name}</span>
                      <span className="trunc cap">{count} {count === 1 ? 'task' : 'tasks'}</span>
                    </span>
                    <button
                      className="ibtn"
                      type="button"
                      onClick={() => {
                        setRenamingList(list)
                        setRenameValue(list.name)
                      }}
                      aria-label={`Rename ${list.name}`}
                    >
                      <EditIcon size={18} />
                    </button>
                    <button
                      className="ibtn"
                      type="button"
                      onClick={() => setDeleteTarget({ kind: 'checklist', list })}
                      aria-label={`Delete ${list.name}`}
                    >
                      <TrashIcon size={18} />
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
        title={deleteTarget?.kind === 'checklist' ? 'Delete this checklist?' : 'Delete this task?'}
        message="This cannot be undone."
        confirmLabel={deleteTarget?.kind === 'checklist' ? 'Delete checklist' : 'Delete task'}
        danger
        onConfirm={confirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  )
}
