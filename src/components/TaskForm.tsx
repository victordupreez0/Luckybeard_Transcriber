import { useId, useState, type FormEvent } from 'react'
import { taskSchema } from '../lib/schemas'
import type { TaskFields } from '../mocks/store'
import type { Task, TaskStatus } from '../types'
import { Icon } from './Icon'

const STATUSES: { value: TaskStatus; label: string }[] = [
  { value: 'todo', label: 'To do' },
  { value: 'in_progress', label: 'In progress' },
  { value: 'done', label: 'Done' },
]

// Used both to edit a task and to add one by hand.
export function TaskForm(props: {
  initial?: Task
  suggestions: string[]
  onSave: (fields: TaskFields) => void
  onCancel: () => void
  onDelete?: () => void
}) {
  const id = useId()
  const [text, setText] = useState(props.initial?.text ?? '')
  const [owner, setOwner] = useState(props.initial?.owner ?? '')
  const [dueDate, setDueDate] = useState(props.initial?.dueDate ?? '')
  const [status, setStatus] = useState<TaskStatus>(props.initial?.status ?? 'todo')
  const [error, setError] = useState<string | null>(null)
  const [confirmingDelete, setConfirmingDelete] = useState(false)

  function submit(event: FormEvent) {
    event.preventDefault()
    const result = taskSchema.safeParse({ text, owner, dueDate, status })
    if (!result.success) return setError(result.error.issues[0].message)
    const f = result.data
    props.onSave({ text: f.text, owner: f.owner || null, dueDate: f.dueDate || null, status: f.status })
  }

  return (
    <form
      onSubmit={submit}
      onKeyDown={(e) => e.key === 'Escape' && props.onCancel()}
      className="animate-rise space-y-3 rounded-xl border border-rule bg-paper/70 p-3"
    >
      <textarea
        aria-label="Task"
        autoFocus
        rows={2}
        value={text}
        onChange={(e) => { setText(e.target.value); setError(null) }}
        onKeyDown={(e) => e.key === 'Enter' && (e.metaKey || e.ctrlKey) && e.currentTarget.form?.requestSubmit()}
        placeholder="What needs doing?"
        aria-invalid={!!error}
        className="input resize-none"
      />

      <div className="grid grid-cols-2 gap-2">
        <label className="text-xs font-medium text-ink-soft">
          Owner
          <input list={`${id}-owners`} value={owner} onChange={(e) => setOwner(e.target.value)} placeholder="Nobody yet" className="input mt-1 py-2 text-sm" />
          <datalist id={`${id}-owners`}>
            {props.suggestions.map((s) => <option key={s} value={s} />)}
          </datalist>
        </label>
        <label className="text-xs font-medium text-ink-soft">
          Due
          <input type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} className="input mt-1 py-2 text-sm" />
        </label>
      </div>

      <fieldset className="flex flex-wrap gap-1.5">
        <legend className="sr-only">Status</legend>
        {STATUSES.map((s) => (
          <label key={s.value} className="chip cursor-pointer py-1 text-xs has-[:checked]:border-ink has-[:checked]:bg-ink has-[:checked]:text-card has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-margin">
            <input type="radio" name={`${id}-status`} value={s.value} checked={status === s.value} onChange={() => setStatus(s.value)} className="sr-only" />
            {s.label}
          </label>
        ))}
      </fieldset>

      {error && <p role="alert" className="text-sm text-flag">{error}</p>}

      <div className="flex items-center gap-1">
        {props.onDelete && (
          <button
            type="button"
            onClick={() => (confirmingDelete ? props.onDelete?.() : setConfirmingDelete(true))}
            onBlur={() => setConfirmingDelete(false)}
            className={`btn px-3 text-flag hover:bg-flag/10 ${confirmingDelete ? 'bg-flag/10' : ''}`}
          >
            <Icon name="trash" />
            {confirmingDelete ? 'Click again to delete' : 'Delete'}
          </button>
        )}
        <span className="flex-1" />
        <button type="button" onClick={props.onCancel} className="btn btn-ghost px-3">Cancel</button>
        <button type="submit" className="btn btn-primary px-4">Save</button>
      </div>
    </form>
  )
}
