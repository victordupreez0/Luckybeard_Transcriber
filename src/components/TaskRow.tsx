import { useState } from 'react'
import { Link } from 'react-router'
import { formatDate, todayISO } from '../lib/format'
import { REVIEW_LABELS, isOverdue } from '../lib/tasks'
import { deleteTask, updateTask } from '../mocks/store'
import type { Session, Task } from '../types'
import { Icon } from './Icon'
import { Avatar } from './People'
import { TaskForm } from './TaskForm'

interface Props {
  task: Task
  active?: boolean
  onShowSource?: () => void // set only when the task has a source quote
  session?: Session // shown as a link when listed outside its session
  suggestions?: string[]
  onToggle?: () => void
}

export function TaskRow({ task, active, onShowSource, session, suggestions = [], onToggle }: Props) {
  const [editing, setEditing] = useState(false)
  const done = task.status === 'done'
  const overdue = isOverdue(task, todayISO())

  if (editing) {
    return (
      <li id={`task-${task.id}`} className="px-2 py-2">
        <TaskForm
          initial={task}
          suggestions={suggestions}
          onCancel={() => setEditing(false)}
          // A person checked and saved it, so the review flags are settled.
          onSave={(fields) => { updateTask(task.id, { ...fields, reviewReasons: [] }); setEditing(false) }}
          onDelete={() => deleteTask(task.id)}
        />
      </li>
    )
  }

  return (
    <li
      id={`task-${task.id}`}
      tabIndex={-1}
      // Clicking anywhere on the row (except its controls) shows the source.
      onClick={(e) => onShowSource && !(e.target as HTMLElement).closest('button, a') && onShowSource()}
      className={`group flex gap-3 rounded-lg px-3 py-2.5 outline-none transition-colors duration-300 ${onShowSource ? 'cursor-pointer' : ''} ${
        active ? 'bg-pick/25 shadow-[inset_3px_0_0_var(--color-pick-ring)]' : 'hover:bg-paper/80'
      }`}
    >
      <button
        type="button"
        role="checkbox"
        aria-checked={done}
        aria-label={`Mark “${task.text}” as ${done ? 'not done' : 'done'}`}
        onClick={() => { updateTask(task.id, { status: done ? 'todo' : 'done' }); onToggle?.() }}
        className={`mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full border-[1.5px] transition-all ${
          done ? 'scale-105 border-grounded bg-grounded text-card' : 'border-ink-faint/70 hover:border-ink'
        }`}
      >
        {done && <Icon name="check" className="size-3 stroke-[3]" />}
      </button>

      <div className="min-w-0 flex-1">
        <p className={`text-[14.5px] leading-snug transition-colors ${done ? 'text-ink-faint line-through decoration-ink-faint/50' : ''}`}>
          {onShowSource ? (
            <button type="button" onClick={onShowSource} title="Show where this was said" className="text-left">
              {task.text}
            </button>
          ) : task.text}
        </p>

        <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[12.5px] text-ink-soft">
          {task.owner ? (
            <span className="inline-flex items-center gap-1.5"><Avatar name={task.owner} size="size-5 ring-0" />{task.owner}</span>
          ) : (
            <span className="font-medium text-flag">No owner</span>
          )}
          {task.dueDate ? (
            <span className={`inline-flex items-center gap-1 ${overdue ? 'font-medium text-flag' : ''}`}>
              <Icon name="calendar" className="size-3.5" />
              {overdue && 'Overdue · '}{formatDate(task.dueDate)}
            </span>
          ) : task.duePhrase ? (
            <span className="italic">“{task.duePhrase}”</span>
          ) : null}
          {task.status === 'in_progress' && <span className="rounded-full bg-[#dde9fa] px-2 py-0.5 text-xs font-medium text-[#1d4675]">In progress</span>}
          {task.origin === 'manual' && <span className="text-ink-faint">Added by hand</span>}
          {session && (
            <Link to={`/sessions/${session.id}?task=${task.id}`} className="inline-flex min-w-0 items-center gap-1 hover:text-ink hover:underline">
              <Icon name="file" className="size-3.5 shrink-0" />
              <span className="truncate">{session.title}</span>
            </Link>
          )}
        </div>

        {!done && task.reviewReasons.length > 0 && (
          <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 rounded-lg bg-marker/25 px-2.5 py-1.5 text-[13px] text-[#6e4304]">
            <span className="flex flex-1 items-center gap-1.5">
              <Icon name="alert" className="size-3.5 shrink-0" />
              {task.reviewReasons.map((r) => REVIEW_LABELS[r]).join(' · ')}
            </span>
            <button type="button" onClick={() => updateTask(task.id, { reviewReasons: [] })} className="font-medium underline-offset-2 hover:underline">
              Looks right
            </button>
          </div>
        )}
      </div>

      <button
        type="button"
        aria-label={`Edit “${task.text}”`}
        onClick={() => setEditing(true)}
        className="btn-icon -mr-1 opacity-0 group-hover:opacity-100 focus-visible:opacity-100 [@media(hover:none)]:opacity-100"
      >
        <Icon name="pencil" className="size-3.5" />
      </button>
    </li>
  )
}
