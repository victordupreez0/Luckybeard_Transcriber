import { useEffect, useMemo, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router'
import { Icon } from '../components/Icon'
import { ChecksPanel } from '../components/ChecksPanel'
import { RunPanel } from '../components/RunPanel'
import { TaskForm } from '../components/TaskForm'
import { TaskRow } from '../components/TaskRow'
import { Transcript, type Source } from '../components/Transcript'
import { KIND_LABELS, formatLongDate, plural } from '../lib/format'
import { findLine, linesAimedAtAI } from '../lib/checks'
import { parseTranscript } from '../lib/transcript'
import { addTask, analyse, deleteDecision, updateDecision, updateSession, useStore } from '../mocks/store'
import type { Decision, Session } from '../types'

// Keyed by id so local state resets when moving between sessions.
export function SessionPage() {
  const { id } = useParams()
  const session = useStore().sessions.find((s) => s.id === id)
  return session ? <SessionView key={session.id} session={session} /> : <NotFound />
}

function SessionView({ session }: { session: Session }) {
  const store = useStore()
  const [params] = useSearchParams()
  const [activeKey, setActiveKey] = useState<string | null>(params.get('task'))
  const [adding, setAdding] = useState(false)

  const run = store.runs.filter((r) => r.sessionId === session.id).at(-1) ?? null
  const decisions = store.decisions.filter((d) => d.sessionId === session.id)
  const tasks = store.tasks.filter((t) => t.sessionId === session.id)
  const lines = useMemo(() => parseTranscript(session.transcript), [session.transcript])
  const aimedAtAI = useMemo(() => linesAimedAtAI(lines), [lines])
  const ready = run?.status === 'succeeded'

  // Every decision and task with a quote links to the line it came from.
  const sources = new Map<string, Source>()
  for (const s of [...decisions, ...tasks]) {
    if (s.quote) sources.set(s.id, { key: s.id, line: findLine(lines, s.quote), quote: s.quote, label: s.text })
  }
  const showSourceOf = (key: string) => (sources.has(key) ? () => showSource(key) : undefined)

  // Owner suggestions: who spoke, and who already owns something.
  const suggestions = dedupe([
    ...lines.flatMap((l) => l.speaker ?? []).filter((n) => !/^(speaker \d+|unknown)$/i.test(n)),
    ...tasks.flatMap((t) => t.owner ?? []),
  ])

  const open = tasks.filter((t) => t.status !== 'done')
  const toReview = open.filter((t) => t.reviewReasons.length > 0)

  // Arriving from the tasks view with ?task=… scrolls to that task, once.
  const [arrivedAt] = useState(activeKey)
  useEffect(() => {
    if (arrivedAt) scrollTo(`task-${arrivedAt}`)
  }, [arrivedAt])

  function showSource(key: string) {
    setActiveKey(key)
    scrollTo(`line-${sources.get(key)?.line ?? -1}`)
  }

  function showLine(index: number) {
    setActiveKey(null)
    scrollTo(`line-${index}`)
  }

  function showNote(key: string) {
    setActiveKey(key)
    const el = document.getElementById(`task-${key}`) ?? document.getElementById(`decision-${key}`)
    el?.scrollIntoView({ block: 'center', behavior: motion() })
    el?.focus({ preventScroll: true })
  }

  return (
    <article className="animate-rise">
      <Link to="/" className="btn btn-ghost -ml-3"><Icon name="chevronLeft" />All sessions</Link>

      <header className="mt-4">
        <div className="max-w-3xl">
          <p className="flex flex-wrap items-center gap-2 text-sm text-ink-soft">
            <span className="badge">{KIND_LABELS[session.kind]}</span>
            {formatLongDate(session.sessionDate)}
          </p>
          <h1 className="mt-2.5 text-2xl leading-tight text-balance sm:text-3xl">{session.title}</h1>
          {ready && (
            <p className="mt-3 text-sm text-ink-soft">
              {plural(decisions.length, 'decision')} · {plural(tasks.length, 'task')}
              {toReview.length > 0 && <> · <span className="font-medium text-[#8a5a06]">{toReview.length} to review</span></>}
            </p>
          )}
        </div>
      </header>

      {ready ? (
        <>
          <Summary session={session} />
          <ChecksPanel lines={lines} decisions={decisions} tasks={tasks} sources={sources} aimedAtAI={aimedAtAI} onShowNote={showNote} onShowLine={showLine} />
        </>
      ) : (
        <div className="mt-6"><RunPanel run={run} onRetry={() => void analyse(session.id)} /></div>
      )}

      <div className={`mt-6 grid gap-6 ${ready ? 'lg:grid-cols-[minmax(0,1fr)_26rem]' : ''}`}>
        {ready && (
          <aside className="space-y-6 lg:sticky lg:top-24 lg:order-2 lg:max-h-[calc(100vh-7rem)] lg:self-start lg:overflow-y-auto lg:pb-1">
            <section className="card p-2" aria-labelledby="decisions-heading">
              <NotesHeading id="decisions-heading" title="Decisions" count={decisions.length} />
              {decisions.length === 0 ? (
                <p className="px-3 pb-3 text-sm text-ink-faint">No decisions were made.</p>
              ) : (
                <ul>
                  {decisions.map((d) => (
                    <DecisionRow key={d.id} decision={d} active={activeKey === d.id} onShowSource={showSourceOf(d.id)} />
                  ))}
                </ul>
              )}
            </section>

            <section className="card p-2" aria-labelledby="tasks-heading">
              <NotesHeading id="tasks-heading" title="Tasks" count={tasks.length}>
                {!adding && <button type="button" onClick={() => setAdding(true)} className="btn btn-ghost px-3 py-1.5"><Icon name="plus" />Add</button>}
              </NotesHeading>
              {tasks.length === 0 && !adding && (
                <p className="px-3 pb-3 text-sm text-ink-faint">No tasks came out of this session.</p>
              )}
              <ul>
                {tasks.map((t) => (
                  <TaskRow key={t.id} task={t} active={activeKey === t.id} onShowSource={showSourceOf(t.id)} suggestions={suggestions} />
                ))}
              </ul>
              {adding && (
                <div className="p-1">
                  <TaskForm
                    suggestions={suggestions}
                    onCancel={() => setAdding(false)}
                    onSave={(fields) => { addTask(session.id, fields); setAdding(false) }}
                  />
                </div>
              )}
            </section>
          </aside>
        )}

        <section aria-labelledby="transcript-heading" className="card px-3 py-6 sm:px-6 lg:order-1">
          <div className="mb-4 flex items-baseline justify-between px-2">
            <h2 id="transcript-heading" className="text-sm">Transcript</h2>
            <p className="text-xs text-ink-faint">{plural(lines.length, 'line')} · {plural(new Set(lines.flatMap((l) => l.speaker ?? [])).size, 'speaker')}</p>
          </div>
          <Transcript lines={lines} sources={[...sources.values()]} activeKey={activeKey} onQuote={showNote} flagged={new Set(aimedAtAI.map((l) => l.index))} />
        </section>
      </div>
    </article>
  )
}

function Summary({ session }: { session: Session }) {
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState(session.summary ?? '')

  const save = () => { updateSession(session.id, { summary: draft.trim() }); setEditing(false) }

  return (
    <section aria-labelledby="summary-heading" className="card mt-6 p-5 sm:p-6">
      <div className="mb-2 flex items-center justify-between">
        <h2 id="summary-heading" className="text-xs font-semibold tracking-wide text-ink-faint uppercase">
          Summary
        </h2>
        {!editing && (
          <button type="button" onClick={() => { setDraft(session.summary ?? ''); setEditing(true) }} className="btn btn-ghost px-3 py-1.5">
            <Icon name="pencil" className="size-3.5" />Edit
          </button>
        )}
      </div>
      {editing ? (
        <div className="space-y-3">
          <textarea
            aria-label="Summary"
            autoFocus
            rows={5}
            maxLength={5000}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Escape') setEditing(false); if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) save() }}
            className="input leading-relaxed"
          />
          <div className="flex justify-end gap-1">
            <button type="button" onClick={() => setEditing(false)} className="btn btn-ghost">Cancel</button>
            <button type="button" onClick={save} className="btn btn-primary">Save</button>
          </div>
        </div>
      ) : (
        <p className="max-w-3xl text-[15px] leading-relaxed text-pretty">
          {session.summary || <span className="text-ink-faint">No summary.</span>}
        </p>
      )}
    </section>
  )
}

function DecisionRow(props: { decision: Decision; active: boolean; onShowSource?: () => void }) {
  const { decision } = props
  const [editing, setEditing] = useState(false)
  const [text, setText] = useState(decision.text)
  const [tentative, setTentative] = useState(decision.tentative)
  const [confirmingDelete, setConfirmingDelete] = useState(false)

  if (editing) {
    return (
      <li id={`decision-${decision.id}`} className="p-1">
        <form
          className="animate-rise space-y-3 rounded-xl border border-rule bg-paper/70 p-3"
          onKeyDown={(e) => e.key === 'Escape' && setEditing(false)}
          onSubmit={(e) => {
            e.preventDefault()
            if (!text.trim()) return
            updateDecision(decision.id, { text: text.trim(), tentative })
            setEditing(false)
          }}
        >
          <textarea aria-label="Decision" autoFocus rows={2} maxLength={500} value={text} onChange={(e) => setText(e.target.value)} aria-invalid={!text.trim()} className="input resize-none" />
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={tentative} onChange={(e) => setTentative(e.target.checked)} className="size-4 accent-ink" />
            Tentative, not final
          </label>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => (confirmingDelete ? deleteDecision(decision.id) : setConfirmingDelete(true))}
              onBlur={() => setConfirmingDelete(false)}
              className={`btn px-3 text-flag hover:bg-flag/10 ${confirmingDelete ? 'bg-flag/10' : ''}`}
            >
              <Icon name="trash" />{confirmingDelete ? 'Click again to delete' : 'Delete'}
            </button>
            <span className="flex-1" />
            <button type="button" onClick={() => setEditing(false)} className="btn btn-ghost px-3">Cancel</button>
            <button type="submit" className="btn btn-primary px-4">Save</button>
          </div>
        </form>
      </li>
    )
  }

  return (
    <li
      id={`decision-${decision.id}`}
      tabIndex={-1}
      onClick={(e) => props.onShowSource && !(e.target as HTMLElement).closest('button') && props.onShowSource()}
      className={`group flex gap-3 rounded-lg px-3 py-2.5 outline-none transition-colors duration-300 ${props.onShowSource ? 'cursor-pointer' : ''} ${props.active ? 'bg-pick/25 shadow-[inset_3px_0_0_var(--color-pick-ring)]' : 'hover:bg-paper/80'}`}
    >
      <span className="mt-2 size-1.5 shrink-0 rounded-full bg-ink" aria-hidden="true" />
      <div className="min-w-0 flex-1">
        <p className="text-[14.5px] leading-snug">
          {props.onShowSource ? (
            <button type="button" onClick={props.onShowSource} title="Show where this was decided" className="text-left">{decision.text}</button>
          ) : decision.text}
        </p>
        {decision.tentative && <p className="mt-1.5 inline-flex rounded-full bg-[#fde4d7] px-2 py-0.5 text-xs font-medium text-[#83361a]">Tentative, not final</p>}
      </div>
      <button
        type="button"
        aria-label={`Edit decision “${decision.text}”`}
        onClick={() => { setText(decision.text); setTentative(decision.tentative); setEditing(true) }}
        className="btn-icon -mr-1 opacity-0 group-hover:opacity-100 focus-visible:opacity-100 [@media(hover:none)]:opacity-100"
      >
        <Icon name="pencil" className="size-3.5" />
      </button>
    </li>
  )
}

function NotesHeading(props: { id: string; title: string; count: number; children?: React.ReactNode }) {
  return (
    <div className="flex min-h-11 items-center justify-between px-3 pt-1">
      <h2 id={props.id} className="flex items-baseline gap-2 text-sm">
        {props.title}
        <span className="font-normal text-ink-faint tabular-nums">{props.count}</span>
      </h2>
      {props.children}
    </div>
  )
}

function NotFound() {
  return (
    <section className="card mx-auto max-w-xl px-8 py-16 text-center">
      <span className="mx-auto flex size-14 items-center justify-center rounded-2xl bg-paper-deep text-ink-soft">
        <Icon name="lock" className="size-6" />
      </span>
      <h1 className="mt-5 text-2xl">Session not found</h1>
      <p className="mt-2 text-ink-soft">It may have been deleted, or you haven’t been invited to it.</p>
      <Link to="/" className="btn btn-secondary mt-6">Back to your sessions</Link>
    </section>
  )
}

const dedupe = (names: string[]) => {
  const seen = new Set<string>()
  return names.filter((n) => !seen.has(n.toLowerCase()) && seen.add(n.toLowerCase()))
}

const motion = (): ScrollBehavior => (window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth')
const scrollTo = (id: string) => document.getElementById(id)?.scrollIntoView({ block: 'center', behavior: motion() })
