import { useMemo, useState } from 'react'
import { Link, useParams } from 'react-router'
import { ActionItemRow } from '../components/ActionItemRow'
import { decisionsFor, itemsFor, latestRun, meetings } from '../mocks/data'
import { formatDate, plural } from '../lib/format'
import { parseTranscript, type TranscriptLine } from '../lib/transcript'
import type { ActionItem, Meeting } from '../types'

// Keyed by id so local state resets when moving between meetings.
export function MeetingDetailPage() {
  const { id } = useParams()
  const meeting = meetings.find((m) => m.id === id)
  return meeting ? <MeetingDetail key={meeting.id} meeting={meeting} /> : <NotFound />
}

// One "source" per decision or item: a footnote number and the line it came from.
interface Source { key: string; footnote: number; line: number }

// Prototype only: a plain substring search. Replaced by the grounding module (#6).
const findLine = (lines: TranscriptLine[], quote: string | null) =>
  quote ? lines.findIndex((l) => l.text.includes(quote)) : -1

function MeetingDetail({ meeting }: { meeting: Meeting }) {
  const run = latestRun(meeting.id)
  const decisions = decisionsFor(meeting.id)
  const [items, setItems] = useState<ActionItem[]>(() => itemsFor(meeting.id))
  const [activeKey, setActiveKey] = useState<string | null>(null)

  const lines = useMemo(() => parseTranscript(meeting.transcript), [meeting.transcript])

  const sources = useMemo(() => {
    const all = [
      ...decisions.map((d) => ({ key: d.id, quote: d.quote })),
      ...items.map((a) => ({ key: a.id, quote: a.quote })),
    ]
    const map = new Map<string, Source>()
    all.forEach((s, i) => map.set(s.key, { key: s.key, footnote: i + 1, line: findLine(lines, s.quote) }))
    return map
  }, [decisions, items, lines])

  const activeLine = activeKey ? sources.get(activeKey)?.line ?? -1 : -1
  const open = items.filter((a) => a.status !== 'done')
  const toReview = open.filter((a) => a.reviewReasons.length > 0)

  function showSource(key: string) {
    setActiveKey(key)
    const line = sources.get(key)?.line ?? -1
    document.getElementById(`line-${line}`)?.scrollIntoView({ block: 'center', behavior: smoothOrInstant() })
  }

  function showItem(key: string) {
    setActiveKey(key)
    const el = document.getElementById(`item-${key}`) ?? document.getElementById(`decision-${key}`)
    el?.scrollIntoView({ block: 'center', behavior: smoothOrInstant() })
    el?.focus({ preventScroll: true })
  }

  const toggleDone = (itemId: string) =>
    setItems((all) => all.map((a) => (a.id === itemId ? { ...a, status: a.status === 'done' ? 'todo' : 'done' } : a)))

  return (
    <article>
      <Link to="/meetings" className="text-sm text-ink-soft hover:text-ink">← Meetings</Link>

      <header className="mt-6 max-w-3xl">
        <p className="text-sm text-ink-soft">{formatDate(meeting.meetingDate)}</p>
        <h1 className="mt-1 text-4xl leading-tight tracking-tight sm:text-5xl">{meeting.title}</h1>
        {run?.status === 'succeeded' && (
          <p className="mt-3 text-sm text-ink-soft">
            {plural(decisions.length, 'decision')} · {plural(items.length, 'action item')}
            {toReview.length > 0 && <> · <span className="text-flag">{toReview.length} need review</span></>}
          </p>
        )}
      </header>

      {meeting.summary && (
        <section aria-labelledby="summary-heading" className="mt-8 max-w-3xl">
          <h2 id="summary-heading" className="sr-only">Summary</h2>
          <p className="font-serif text-xl leading-relaxed">{meeting.summary}</p>
        </section>
      )}

      {run && run.status !== 'succeeded' && (
        <p className="mt-8 max-w-3xl rounded-xl border border-rule bg-card px-5 py-4 text-ink-soft">
          {run.status === 'failed' ? run.error : 'Analysing…'}
        </p>
      )}

      <div className="mt-12 grid gap-12 lg:grid-cols-[minmax(0,1fr)_24rem]">
        {/* Notes: first on mobile, in the right-hand margin on desktop */}
        <aside className="lg:sticky lg:top-6 lg:order-2 lg:max-h-[calc(100vh-3rem)] lg:self-start lg:overflow-y-auto">
          {run?.status === 'succeeded' && (
            <>
              <NotesHeading>Decisions</NotesHeading>
              {decisions.length === 0 ? (
                <p className="px-3 pb-6 text-sm text-ink-faint">No decisions were made.</p>
              ) : (
                <ul className="mb-8">
                  {decisions.map((d) => (
                    <li
                      key={d.id}
                      id={`decision-${d.id}`}
                      tabIndex={-1}
                      className={`rounded-lg px-3 py-3 outline-none transition-colors ${activeKey === d.id ? 'bg-marker/35' : ''}`}
                    >
                      <p className="leading-snug">
                        {d.text}
                        <button
                          type="button"
                          onClick={() => showSource(d.id)}
                          aria-label={`Show where this was decided (source ${sources.get(d.id)?.footnote})`}
                          className="ml-1 align-super font-serif text-xs text-margin hover:underline"
                        >
                          {sources.get(d.id)?.footnote}
                        </button>
                      </p>
                      {d.tentative && <p className="mt-1 text-sm italic text-flag">Tentative, not final</p>}
                    </li>
                  ))}
                </ul>
              )}

              <NotesHeading>Action items</NotesHeading>
              {items.length === 0 ? (
                <p className="px-3 text-sm text-ink-faint">Nobody signed up for anything in this meeting.</p>
              ) : (
                <ul>
                  {items.map((a) => (
                    <ActionItemRow
                      key={a.id}
                      item={a}
                      footnote={sources.get(a.id)?.footnote}
                      active={activeKey === a.id}
                      onToggleDone={() => toggleDone(a.id)}
                      onShowSource={() => showSource(a.id)}
                    />
                  ))}
                </ul>
              )}
            </>
          )}
        </aside>

        <section aria-labelledby="transcript-heading" className="lg:order-1">
          <h2 id="transcript-heading" className="mb-4 text-sm font-medium text-ink-soft">Transcript</h2>
          <Transcript lines={lines} sources={[...sources.values()]} activeLine={activeLine} onFootnote={showItem} quotes={quotesByKey(decisions, items)} />
        </section>
      </div>
    </article>
  )
}

function Transcript(props: {
  lines: TranscriptLine[]
  sources: Source[]
  quotes: Map<string, string>
  activeLine: number
  onFootnote: (key: string) => void
}) {
  return (
    <ol className="font-serif text-[15px] leading-7">
      {props.lines.map((line, i) => {
        const here = props.sources.filter((s) => s.line === line.index)
        const speakerChanged = line.speaker && line.speaker !== props.lines[i - 1]?.speaker
        const active = props.activeLine === line.index

        return (
          <li key={line.index} id={`line-${line.index}`} className="grid scroll-mt-24 grid-cols-[4.5rem_1fr]">
            {/* Left of the margin rule: time, and footnote numbers pointing back to notes */}
            <div className="flex items-start justify-end gap-1.5 pt-0.5 pr-3 font-sans text-xs text-ink-faint">
              {here.map((s) => (
                <button
                  key={s.key}
                  type="button"
                  onClick={() => props.onFootnote(s.key)}
                  aria-label={`Go to note ${s.footnote}`}
                  className="font-serif text-sm text-margin hover:underline"
                >
                  {s.footnote}
                </button>
              ))}
              {here.length === 0 && line.time && <span className="pt-0.5">{line.time.replace(/^00:(\d\d:\d\d)$/, '$1')}</span>}
            </div>

            <div className={`border-l border-margin/50 pl-5 ${speakerChanged ? 'pt-3' : ''}`}>
              {speakerChanged && <p className="font-sans text-xs font-medium tracking-wide text-ink-soft">{line.speaker}</p>}
              <p className={`rounded-sm transition-colors ${active ? 'bg-marker/50' : ''}`}>
                <Highlighted text={line.text} quotes={here.map((s) => props.quotes.get(s.key) ?? '')} />
              </p>
            </div>
          </li>
        )
      })}
    </ol>
  )
}

// Underlines every source quote inside a line with a highlighter stroke.
function Highlighted({ text, quotes }: { text: string; quotes: string[] }) {
  const ranges = quotes
    .map((q) => ({ start: q ? text.indexOf(q) : -1, end: 0, q }))
    .filter((r) => r.start >= 0)
    .map((r) => ({ ...r, end: r.start + r.q.length }))
    .sort((a, b) => a.start - b.start)

  const parts: React.ReactNode[] = []
  let cursor = 0
  for (const r of ranges) {
    if (r.start < cursor) continue // overlapping quotes: keep the first
    parts.push(text.slice(cursor, r.start))
    parts.push(
      <mark key={r.start} className="bg-transparent text-inherit underline decoration-marker decoration-[5px] underline-offset-[-1px] [text-decoration-skip-ink:none]">
        {text.slice(r.start, r.end)}
      </mark>,
    )
    cursor = r.end
  }
  parts.push(text.slice(cursor))
  return <>{parts}</>
}

function NotesHeading({ children }: { children: React.ReactNode }) {
  return <h2 className="mb-1 px-3 text-sm font-medium text-ink-soft">{children}</h2>
}

function NotFound() {
  return (
    <section className="py-16 text-center">
      <p className="font-serif text-6xl leading-none text-margin" aria-hidden="true">&ldquo;</p>
      <h1 className="mt-2 text-4xl">Meeting not found</h1>
      <p className="mt-2 text-ink-soft">It may have been deleted, or it belongs to someone else.</p>
      <Link to="/meetings" className="mt-6 inline-block text-sm underline underline-offset-4">Back to meetings</Link>
    </section>
  )
}

const quotesByKey = (decisions: { id: string; quote: string }[], items: ActionItem[]) =>
  new Map<string, string>([...decisions.map((d) => [d.id, d.quote] as const), ...items.map((a) => [a.id, a.quote ?? ''] as const)])

const smoothOrInstant = (): ScrollBehavior =>
  window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth'
