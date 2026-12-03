import { formatDate, plural } from '../lib/format'
import type { TranscriptLine } from '../lib/transcript'
import type { Decision, ReviewReason, Task } from '../types'
import { Icon } from './Icon'
import type { Source } from './Transcript'

interface Props {
  lines: TranscriptLine[]
  decisions: Decision[]
  tasks: Task[]
  sources: Map<string, Source>
  aimedAtAI: TranscriptLine[]
  onShowNote: (key: string) => void
  onShowLine: (index: number) => void
}

// Shows what code checked after the AI answered, so the trust is visible,
// not just claimed. Every flagged thing links to the task or line it's about.
export function ChecksPanel(props: Props) {
  const { tasks } = props
  const quoted = [...props.decisions, ...tasks].filter((x) => x.quote)
  const missing = quoted.filter((x) => (props.sources.get(x.id)?.line ?? -1) < 0)
  const flagged = (reason: ReviewReason) => tasks.filter((t) => t.reviewReasons.includes(reason))
  const ownerRemoved = flagged('owner_not_in_transcript')
  const ownerless = tasks.filter((t) => !t.owner) // includes owners that were removed
  const vague = flagged('vague_date')
  const owned = tasks.filter((t) => t.owner)
  const dated = tasks.filter((t) => t.duePhrase && t.dueDate)

  const issues = missing.length + ownerless.length + vague.length + props.aimedAtAI.length
  const noteLink = (x: Decision | Task) => ({ key: x.id, text: x.text, onClick: () => props.onShowNote(x.id) })

  return (
    <details open={issues > 0} className="card group mt-4">
      <summary className="flex cursor-pointer list-none flex-wrap items-center gap-x-3 gap-y-1 rounded-2xl px-5 py-3.5 [&::-webkit-details-marker]:hidden">
        <span className={`flex size-7 items-center justify-center rounded-full ${issues ? 'bg-marker/40 text-[#7a4d05]' : 'bg-grounded/10 text-grounded'}`}>
          <Icon name="shield" className="size-4" />
        </span>
        <span className="text-sm font-semibold">Checked against the transcript</span>
        <span className="text-sm text-ink-soft">
          {quoted.length - missing.length}/{quoted.length} quotes found · {plural(dated.length, 'date')} worked out ·{' '}
          <span className={issues ? 'font-medium text-[#8a5a06]' : 'text-grounded'}>{issues ? `${issues} to look at` : 'nothing to look at'}</span>
        </span>
        <Icon name="chevronDown" className="ml-auto size-4 text-ink-faint transition-transform group-open:rotate-180" />
      </summary>

      <ul className="divide-y divide-rule border-t border-rule">
        <Check
          ok={missing.length === 0}
          title={`${quoted.length - missing.length} of ${quoted.length} quotes found word for word`}
          detail="Every decision and task must quote the transcript exactly, or it’s flagged."
          links={missing.map(noteLink)}
        />
        <Check
          ok={ownerRemoved.length === 0}
          title={ownerRemoved.length ? `${plural(ownerRemoved.length, 'owner')} not in the transcript, removed` : owned.length === 1 ? 'The owner is named in the transcript' : `All ${owned.length} owners are named in the transcript`}
          detail="The AI can’t assign a task to someone nobody mentioned."
          links={ownerRemoved.map(noteLink)}
        />
        <Check
          ok={ownerless.length === 0}
          title={ownerless.length ? `${plural(ownerless.length, 'task')} without an owner` : 'Every task has an owner'}
          detail="Left blank instead of guessing who should do it."
          links={ownerless.map(noteLink)}
        />
        <Check
          ok={vague.length === 0}
          title={`${plural(dated.length, 'due date')} worked out from the session date${vague.length ? `, ${vague.length} too vague` : ''}`}
          detail="The AI only quotes what was said. Code turns it into a date, and leaves vague ones blank."
          links={[
            ...dated.map((t) => ({ key: t.id, text: `“${t.duePhrase}” → ${formatDate(t.dueDate!)}`, onClick: () => props.onShowNote(t.id) })),
            ...vague.map((t) => ({ key: t.id, text: `“${t.duePhrase ?? '?'}” → left blank`, onClick: () => props.onShowNote(t.id), flag: true })),
          ]}
        />
        {props.aimedAtAI.length > 0 && (
          <Check
            ok={false}
            title={`${plural(props.aimedAtAI.length, 'line')} aimed at the AI`}
            detail="These read like instructions to an AI. The transcript is always sent as data, but check anything that came from them."
            links={props.aimedAtAI.map((l) => ({ key: `line-${l.index}`, text: `“${l.text.slice(0, 70)}…”`, onClick: () => props.onShowLine(l.index), flag: true }))}
          />
        )}
      </ul>
    </details>
  )
}

interface CheckLink { key: string; text: string; onClick: () => void; flag?: boolean }

function Check(props: { ok: boolean; title: string; detail: string; links: CheckLink[] }) {
  return (
    <li className="flex gap-3 px-5 py-3">
      <span className={`mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full ${props.ok ? 'bg-grounded text-card' : 'bg-marker text-[#6e4304]'}`}>
        <Icon name={props.ok ? 'check' : 'alert'} className="size-3 stroke-[3]" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-medium">{props.title}</p>
        <p className="text-[13px] text-ink-soft">{props.detail}</p>
        {props.links.length > 0 && (
          <ul className="mt-1.5 flex flex-wrap gap-1.5">
            {props.links.map((l) => (
              <li key={l.key}>
                <button
                  type="button"
                  onClick={l.onClick}
                  className={`max-w-full truncate rounded-full border px-2.5 py-0.5 text-left text-xs transition hover:border-ink-faint ${
                    l.flag || !props.ok ? 'border-marker bg-marker/20 text-[#6e4304]' : 'border-rule bg-paper text-ink-soft'
                  }`}
                >
                  {l.text}
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </li>
  )
}
