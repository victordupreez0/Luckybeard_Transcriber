import { Link, useSearchParams } from 'react-router'
import { itemsFor, latestRun, meetings as allMeetings } from '../mocks/data'
import { formatDay, formatWeekday, plural } from '../lib/format'
import type { Meeting } from '../types'

export function MeetingsPage() {
  // Prototype only: /meetings?empty shows the empty state.
  const [params] = useSearchParams()
  const meetings = params.has('empty')
    ? []
    : allMeetings.toSorted((a, b) => b.meetingDate.localeCompare(a.meetingDate)) // newest first

  const open = meetings.flatMap((m) => itemsFor(m.id)).filter((a) => a.status !== 'done')
  const toReview = open.filter((a) => a.reviewReasons.length > 0)

  return (
    <section>
      <header className="mb-10">
        <h1 className="text-4xl tracking-tight sm:text-5xl">Meetings</h1>
        {meetings.length > 0 && (
          <p className="mt-3 text-ink-soft">
            {plural(meetings.length, 'meeting')} · {plural(open.length, 'open item')}
            {toReview.length > 0 && <> · <span className="text-flag">{toReview.length} need review</span></>}
          </p>
        )}
      </header>

      {meetings.length === 0 ? <EmptyState /> : (
        // The red rule running down the list is the notebook margin:
        // dates sit left of it, what the meeting produced sits right of it.
        <ol className="relative border-t border-rule before:absolute before:inset-y-0 before:left-[5.5rem] before:w-px before:bg-margin/60">
          {meetings.map((m) => <MeetingRow key={m.id} meeting={m} />)}
        </ol>
      )}
    </section>
  )
}

function MeetingRow({ meeting }: { meeting: Meeting }) {
  const run = latestRun(meeting.id)
  const items = itemsFor(meeting.id)
  const open = items.filter((a) => a.status !== 'done')
  const toReview = open.filter((a) => a.reviewReasons.length > 0)

  return (
    <li className="border-b border-rule">
      <Link
        to={`/meetings/${meeting.id}`}
        className="grid grid-cols-[5.5rem_1fr] gap-x-8 py-6 transition-colors hover:bg-paper-deep/60"
      >
        <div className="pr-4 text-right">
          <p className="font-serif text-xl italic leading-tight">{formatDay(meeting.meetingDate)}</p>
          <p className="text-xs text-ink-faint">{formatWeekday(meeting.meetingDate)}</p>
        </div>

        <div className="min-w-0 pr-2">
          <h2 className="text-2xl leading-snug">{meeting.title}</h2>
          {meeting.summary && <p className="mt-1.5 line-clamp-2 max-w-2xl text-sm text-ink-soft">{meeting.summary}</p>}

          <p className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-sm">
            {run?.status === 'failed' && <span className="text-flag">Analysis failed · transcript saved</span>}
            {run?.status === 'running' && <span className="text-ink-soft">Analysing…</span>}
            {run?.status === 'succeeded' && items.length === 0 && <span className="text-ink-faint">No action items</span>}
            {run?.status === 'succeeded' && items.length > 0 && (
              <span className="text-ink-soft">
                {open.length === 0 ? 'All items done' : `${open.length} open of ${items.length}`}
              </span>
            )}
            {toReview.length > 0 && (
              <span className="flex items-center gap-1.5 text-flag">
                <span className="size-1.5 rounded-full bg-flag" aria-hidden="true" />
                {toReview.length} need review
              </span>
            )}
          </p>
        </div>
      </Link>
    </li>
  )
}

function EmptyState() {
  return (
    <div className="rounded-2xl border border-dashed border-rule px-8 py-16 text-center">
      <p className="font-serif text-6xl leading-none text-margin" aria-hidden="true">&ldquo;</p>
      <h2 className="mt-2 text-3xl">Start with your first transcript</h2>
      <p className="mx-auto mt-2 max-w-md text-ink-soft">
        Paste or upload a meeting transcript. Verbatim pulls out the decisions and action items, each backed by the exact words that were said.
      </p>
      <Link to="/meetings/new" className="mt-6 inline-block rounded-full bg-ink px-5 py-2.5 text-sm font-medium text-paper hover:bg-ink-soft">
        Add a meeting
      </Link>
    </div>
  )
}
