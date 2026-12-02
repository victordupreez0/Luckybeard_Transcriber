import type { ReviewReason, Task, TaskStatus } from '../types'

// Plain-English reasons, written for the person reviewing, not the developer.
export const REVIEW_LABELS: Record<ReviewReason, string> = {
  no_owner: 'Nobody took this on',
  owner_not_in_transcript: 'Owner isn’t mentioned in the transcript',
  vague_date: 'Date too vague to pin down',
  quote_not_found: 'Source quote not found in the transcript',
}

export const isOverdue = (task: Task, today: string) =>
  task.status !== 'done' && task.dueDate !== null && task.dueDate < today

export const NO_OWNER = '-' // filter value for "tasks nobody owns"

export interface TaskFilters {
  status: 'open' | TaskStatus | 'all'
  owner: string | null // null = everyone
  overdue: boolean
  review: boolean
}

export function matchesFilters(task: Task, f: TaskFilters, today: string) {
  const statusOk = f.status === 'all' || (f.status === 'open' ? task.status !== 'done' : task.status === f.status)
  const ownerOk = f.owner === null || (f.owner === NO_OWNER ? !task.owner : task.owner === f.owner)
  const reviewOk = !f.review || (task.status !== 'done' && task.reviewReasons.length > 0)
  return statusOk && ownerOk && reviewOk && (!f.overdue || isOverdue(task, today))
}

// Soonest first, undated last, done at the bottom.
export function groupTasks(tasks: Task[], today: string) {
  const sorted = tasks.toSorted((a, b) => (a.dueDate ?? '9999').localeCompare(b.dueDate ?? '9999'))
  const open = sorted.filter((t) => t.status !== 'done')
  return [
    { label: 'Overdue', tasks: open.filter((t) => isOverdue(t, today)) },
    { label: 'Coming up', tasks: open.filter((t) => t.dueDate !== null && t.dueDate >= today) },
    { label: 'No due date', tasks: open.filter((t) => t.dueDate === null) },
    { label: 'Done', tasks: sorted.filter((t) => t.status === 'done') },
  ].filter((g) => g.tasks.length > 0)
}
