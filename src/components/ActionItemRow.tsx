import type { ActionItem, ReviewReason } from '../types'
import { formatDate } from '../lib/format'
import { TODAY } from '../mocks/data'

// Plain-English reasons, written for the person reviewing, not the developer.
export const REVIEW_LABELS: Record<ReviewReason, string> = {
  no_owner: 'Nobody took this on',
  owner_not_in_transcript: 'Owner isn’t mentioned in the transcript',
  vague_date: 'Date too vague to pin down',
  quote_not_found: 'Source quote not found in the transcript',
}

interface Props {
  item: ActionItem
  footnote?: number
  active?: boolean
  onToggleDone: () => void
  onShowSource?: () => void
}

export function ActionItemRow({ item, footnote, active, onToggleDone, onShowSource }: Props) {
  const done = item.status === 'done'
  const overdue = !done && item.dueDate !== null && item.dueDate < TODAY

  return (
    <li
      id={`item-${item.id}`}
      tabIndex={-1}
      className={`group flex gap-3 rounded-lg px-3 py-3 outline-none transition-colors ${active ? 'bg-marker/35' : 'hover:bg-paper-deep/70'}`}
    >
      <button
        type="button"
        role="checkbox"
        aria-checked={done}
        aria-label={`Mark “${item.text}” as ${done ? 'not done' : 'done'}`}
        onClick={onToggleDone}
        className={`mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full border-[1.5px] transition-colors ${
          done ? 'border-grounded bg-grounded text-card' : 'border-ink-faint hover:border-ink'
        }`}
      >
        {done && (
          <svg width="11" height="11" viewBox="0 0 12 12" aria-hidden="true">
            <path d="M2.5 6.5l2.5 2.5 4.5-5.5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        )}
      </button>

      <div className="min-w-0 flex-1">
        <p className={`leading-snug ${done ? 'text-ink-faint line-through decoration-ink-faint/60' : ''}`}>
          {item.text}
          {footnote !== undefined && onShowSource && (
            <button
              type="button"
              onClick={onShowSource}
              aria-label={`Show where this was said (source ${footnote})`}
              className="ml-1 align-super font-serif text-xs text-margin hover:underline"
            >
              {footnote}
            </button>
          )}
        </p>

        <p className="mt-1 flex flex-wrap gap-x-3 text-sm text-ink-soft">
          {item.owner ? <span>{item.owner}</span> : <span className="text-flag">No owner</span>}
          {item.dueDate ? (
            <span className={overdue ? 'text-flag' : ''}>{overdue && 'Overdue · '}{formatDate(item.dueDate)}</span>
          ) : item.duePhrase ? (
            <span className="italic">“{item.duePhrase}”</span>
          ) : null}
          {item.status === 'in_progress' && <span>In progress</span>}
        </p>

        {!done && item.reviewReasons.length > 0 && (
          <p className="mt-1.5 flex items-center gap-1.5 text-sm text-flag">
            <span className="size-1.5 shrink-0 rounded-full bg-flag" aria-hidden="true" />
            {item.reviewReasons.map((r) => REVIEW_LABELS[r]).join(' · ')}
          </p>
        )}
      </div>
    </li>
  )
}
