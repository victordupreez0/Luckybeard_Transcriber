import { useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { Icon, Spinner } from '../components/Icon'
import { Segmented } from '../components/Segmented'
import { TaskRow } from '../components/TaskRow'
import { KIND_LABELS, formatDayNumber, formatMonth, plural, todayISO } from '../lib/format'
import { NO_OWNER, groupTasks, isOverdue, matchesFilters, type TaskFilters } from '../lib/tasks'
import { useStore } from '../mocks/store'
import type { Session, SessionKind } from '../types'

// Home: every session you've added, and every task from them, one toggle apart.
// The view and task filters live in the URL so Back and shared links work.
export function SessionsPage() {
  const [params, setParams] = useSearchParams()
  const { sessions, tasks } = useStore()
  const today = todayISO()
  const view = params.get('view') === 'tasks' ? 'tasks' : 'sessions'

  const open = tasks.filter((t) => t.status !== 'done')
  const overdue = open.filter((t) => isOverdue(t, today)).length
  const toReview = open.filter((t) => t.reviewReasons.length > 0).length
  const showTasks = (filter: Record<string, string> = {}) => setParams({ view: 'tasks', ...filter })

  return (
    <div className="animate-rise">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-2xl sm:text-3xl">{view === 'tasks' ? 'Tasks' : 'Sessions'}</h1>
        <Segmented
          label="Show"
          value={view}
          onChange={(v) => (v === 'tasks' ? showTasks() : setParams({}))}
          options={[
            { value: 'sessions', label: 'Sessions', count: sessions.length },
            { value: 'tasks', label: 'Tasks', count: open.length },
          ]}
        />
      </header>

      <div className="mt-6 grid grid-cols-3 gap-3">
        <Stat label="Open tasks" value={open.length} onClick={() => showTasks()} />
        <Stat label="Overdue" value={overdue} tone="text-flag" onClick={() => showTasks({ overdue: '1' })} />
        <Stat label="Need review" value={toReview} tone="text-[#8a5a06]" dot onClick={() => showTasks({ review: '1' })} />
      </div>

      <div className="mt-8">{view === 'tasks' ? <TaskList /> : <SessionList sessions={sessions} />}</div>
    </div>
  )
}

function Stat(props: { label: string; value: number; tone?: string; dot?: boolean; onClick: () => void }) {
  return (
    <button type="button" onClick={props.onClick} className="card px-4 py-3 text-left transition hover:border-ink-faint/40">
      <p className="flex items-center gap-1.5 text-xs font-medium text-ink-soft">
        {props.dot && <span className="size-2 rounded-full bg-marker" aria-hidden="true" />}
        {props.label}
      </p>
      <p className={`mt-1 text-2xl font-semibold tabular-nums ${props.value > 0 ? props.tone ?? '' : 'text-ink-faint'}`}>{props.value}</p>
    </button>
  )
}

// Sessions

function SessionList({ sessions }: { sessions: Session[] }) {
  const { runs, tasks } = useStore()
  const [query, setQuery] = useState('')
  const [kind, setKind] = useState<SessionKind | 'all'>('all')
  const [newestFirst, setNewestFirst] = useState(true)

  if (sessions.length === 0) return <EmptySessions />

  const q = query.trim().toLowerCase()
  const kinds = [...new Set(sessions.map((s) => s.kind))]
  const shown = sessions
    .filter((s) => kind === 'all' || s.kind === kind)
    .filter((s) => !q || `${s.title}\n${s.summary ?? ''}\n${s.transcript}`.toLowerCase().includes(q))
    .toSorted((a, b) => (newestFirst ? -1 : 1) * a.sessionDate.localeCompare(b.sessionDate))

  return (
    <section aria-label="Sessions">
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative min-w-56 flex-1">
          <Icon name="search" className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-ink-faint" />
          <label htmlFor="session-search" className="sr-only">Search sessions</label>
          <input
            id="session-search"
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search titles, summaries and what was said"
            className="input rounded-full pl-10"
          />
        </div>
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter by kind">
          <button type="button" aria-pressed={kind === 'all'} onClick={() => setKind('all')} className="chip">All</button>
          {kinds.map((k) => (
            <button key={k} type="button" aria-pressed={kind === k} onClick={() => setKind(k)} className="chip">{KIND_LABELS[k]}</button>
          ))}
        </div>
        <button type="button" onClick={() => setNewestFirst((n) => !n)} className="btn btn-ghost">
          <Icon name="arrowUpDown" />
          {newestFirst ? 'Newest first' : 'Oldest first'}
        </button>
      </div>

      {shown.length === 0 ? (
        <div className="card mt-5 px-6 py-12 text-center">
          <p className="font-semibold">No sessions match</p>
          <button type="button" onClick={() => { setQuery(''); setKind('all') }} className="btn btn-secondary mt-4">Clear search</button>
        </div>
      ) : (
        <ol className="card mt-5 divide-y divide-rule overflow-hidden">
          {shown.map((s, i) => (
            <SessionRow
              key={s.id}
              session={s}
              index={i}
              status={runs.filter((r) => r.sessionId === s.id).at(-1)?.status}
              taskCount={tasks.filter((t) => t.sessionId === s.id).length}
              open={tasks.filter((t) => t.sessionId === s.id && t.status !== 'done')}
            />
          ))}
        </ol>
      )}
    </section>
  )
}

function SessionRow(props: {
  session: Session
  index: number
  status?: string
  taskCount: number
  open: { reviewReasons: unknown[] }[]
}) {
  const { session } = props
  const toReview = props.open.filter((t) => t.reviewReasons.length > 0).length

  return (
    <li className="animate-rise" style={{ animationDelay: `${props.index * 40}ms` }}>
      <Link
        to={`/sessions/${session.id}`}
        className="grid grid-cols-[2.5rem_1fr] gap-x-4 px-4 py-4 transition-colors hover:bg-paper/70 sm:grid-cols-[3rem_1fr] sm:gap-x-5 sm:px-5"
      >
        <div className="text-center">
          <p className="text-xl leading-none font-semibold tabular-nums">{formatDayNumber(session.sessionDate)}</p>
          <p className="mt-1 text-[11px] font-medium tracking-wide text-ink-faint uppercase">{formatMonth(session.sessionDate)}</p>
        </div>

        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
            <h2 className="text-[15px] leading-snug">{session.title}</h2>
            <span className="badge">{KIND_LABELS[session.kind]}</span>
          </div>
          {session.summary && <p className="mt-1 line-clamp-2 max-w-2xl text-sm text-ink-soft">{session.summary}</p>}

          <p className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-[13px]">
            {props.status === 'running' && <span className="flex items-center gap-2 text-ink-soft"><Spinner className="size-3 text-margin" />Analysing…</span>}
            {props.status === 'failed' && <span className="flex items-center gap-1.5 text-flag"><Icon name="alert" className="size-3.5" />Analysis failed · transcript saved</span>}
            {props.status === 'succeeded' && (
              <span className="text-ink-soft">
                {props.taskCount === 0 ? 'No tasks' : props.open.length === 0 ? 'All tasks done' : `${props.open.length} of ${plural(props.taskCount, 'task')} open`}
              </span>
            )}
            {toReview > 0 && (
              <span className="flex items-center gap-1.5 font-medium text-[#8a5a06]">
                <span className="size-2 rounded-full bg-marker" aria-hidden="true" />
                {toReview} to review
              </span>
            )}
          </p>
        </div>

      </Link>
    </li>
  )
}

function EmptySessions() {
  return (
    <div className="card px-8 py-16 text-center">
      <span className="mx-auto flex size-14 items-center justify-center rounded-2xl bg-ink text-marker">
        <Icon name="quote" className="size-6" />
      </span>
      <h2 className="mt-4 text-lg">Start with your first transcript</h2>
      <p className="mx-auto mt-2 max-w-md text-ink-soft">
        Paste or upload any conversation. Verbatim pulls out the decisions and tasks, each backed by the exact words that were said.
      </p>
      <Link to="/sessions/new" className="btn btn-primary mt-6"><Icon name="plus" />New session</Link>
    </div>
  )
}

// Tasks

const STATUS_OPTIONS = [
  { value: 'open', label: 'Open' },
  { value: 'todo', label: 'To do' },
  { value: 'in_progress', label: 'In progress' },
  { value: 'done', label: 'Done' },
  { value: 'all', label: 'All' },
] as const

function TaskList() {
  const [params, setParams] = useSearchParams()
  const { tasks, sessions } = useStore()
  const today = todayISO()
  // Tasks ticked off here stay on screen until you leave, so they don't vanish mid-click.
  const [kept, setKept] = useState(() => new Set<string>())

  const status = STATUS_OPTIONS.find((o) => o.value === params.get('status'))?.value ?? 'open'
  const filters: TaskFilters = { status, owner: params.get('owner'), overdue: params.has('overdue'), review: params.has('review') }
  const filtered = filters.status !== 'open' || filters.owner !== null || filters.overdue || filters.review

  function setFilter(key: string, value: string | null) {
    const next = new URLSearchParams(params)
    if (value === null) next.delete(key)
    else next.set(key, value)
    setParams(next, { replace: true })
  }

  const owners = [...new Set(tasks.flatMap((t) => t.owner ?? []))].sort()
  const shown = tasks.filter((t) => kept.has(t.id) || matchesFilters(t, filters, today))
  const groups = groupTasks(shown, today)
  const sessionById = new Map(sessions.map((s) => [s.id, s]))

  return (
    <section aria-label="Tasks">
      <div className="flex flex-wrap items-center gap-3">
        <Segmented label="Status" value={filters.status} onChange={(v) => setFilter('status', v === 'open' ? null : v)} options={[...STATUS_OPTIONS]} />
        <label className="sr-only" htmlFor="owner-filter">Owner</label>
        <select
          id="owner-filter"
          value={filters.owner ?? ''}
          onChange={(e) => setFilter('owner', e.target.value || null)}
          className="input w-auto rounded-full py-2 pr-9 text-sm"
        >
          <option value="">Everyone</option>
          {owners.map((o) => <option key={o} value={o}>{o}</option>)}
          <option value={NO_OWNER}>No owner</option>
        </select>
        <button type="button" aria-pressed={filters.overdue} onClick={() => setFilter('overdue', filters.overdue ? null : '1')} className="chip">Overdue</button>
        <button type="button" aria-pressed={filters.review} onClick={() => setFilter('review', filters.review ? null : '1')} className="chip">Needs review</button>
        {filtered && (
          <button type="button" onClick={() => setParams({ view: 'tasks' }, { replace: true })} className="btn btn-ghost px-3">
            <Icon name="x" />Clear
          </button>
        )}
      </div>

      {groups.length === 0 ? (
        <div className="card mt-5 px-6 py-14 text-center">
          <p className="font-semibold">{filtered ? 'Nothing matches these filters' : 'No open tasks'}</p>
          <p className="mt-1 text-ink-soft">{filtered ? 'Try a different owner or status.' : 'Everything from your sessions is done.'}</p>
        </div>
      ) : (
        <div className="mt-5 space-y-8">
          {groups.map((g) => (
            <section key={g.label} aria-label={g.label}>
              <h2 className="mb-2 flex items-baseline gap-2 px-1 text-sm">
                <span className={g.label === 'Overdue' ? 'text-flag' : ''}>{g.label}</span>
                <span className="font-normal text-ink-faint tabular-nums">{g.tasks.length}</span>
              </h2>
              <ul className="card divide-y divide-rule/70 p-1.5">
                {g.tasks.map((t) => (
                  <TaskRow
                    key={t.id}
                    task={t}
                    session={sessionById.get(t.sessionId)}
                    suggestions={owners}
                    onToggle={() => setKept((k) => new Set(k).add(t.id))}
                  />
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}
    </section>
  )
}
