import type { TranscriptLine } from '../lib/transcript'

// Where a decision or task came from: its quote and the line that holds it.
export interface Source { key: string; line: number; quote: string; label: string }

export function Transcript(props: {
  lines: TranscriptLine[]
  sources: Source[]
  activeKey: string | null
  onQuote: (key: string) => void
  flagged?: Set<number> // lines that read like instructions to an AI
}) {
  return (
    <ol className="font-serif text-[15px] leading-[1.75]">
      {props.lines.map((line, i) => {
        const here = props.sources.filter((s) => s.line === line.index)
        const speakerChanged = line.speaker && line.speaker !== props.lines[i - 1]?.speaker

        return (
          <li key={line.index} id={`line-${line.index}`} className="grid scroll-mt-28 grid-cols-[2.75rem_1fr] sm:grid-cols-[3.5rem_1fr]">
            <span className="pt-[3px] pr-3 text-right font-sans text-[11px] tabular-nums text-ink-faint">
              {line.time?.replace(/^00:(\d\d:\d\d)$/, '$1')}
            </span>

            {/* The rule turns yellow beside lines that a note was taken from */}
            <div
              className={`border-l-2 pl-4 transition-colors ${
                here.some((s) => s.key === props.activeKey) ? 'border-pick-ring' : here.length > 0 ? 'border-marker' : 'border-rule/70'
              } ${speakerChanged ? 'pt-3.5' : ''}`}
            >
              {speakerChanged && <p className="font-sans text-xs font-semibold text-ink">{line.speaker}</p>}
              {props.flagged?.has(line.index) && (
                <p className="mt-1 inline-flex rounded-full bg-flag/10 px-2 py-0.5 font-sans text-[11px] font-medium text-flag">Reads like an instruction to the AI</p>
              )}
              <p className={props.flagged?.has(line.index) ? 'text-flag' : ''}><Highlighted text={line.text} sources={here} activeKey={props.activeKey} onQuote={props.onQuote} /></p>
            </div>
          </li>
        )
      })}
    </ol>
  )
}

// Marks every source quote in a line. Clicking a quote jumps to its note.
function Highlighted(props: { text: string; sources: Source[]; activeKey: string | null; onQuote: (key: string) => void }) {
  const { text } = props
  // Quotes are matched loosely (case, punctuation), so when the exact text
  // isn't in the line, the whole line is marked instead.
  const ranges = props.sources
    .map((s) => {
      const start = text.indexOf(s.quote)
      return start >= 0 ? { ...s, start, end: start + s.quote.length } : { ...s, start: 0, end: text.length }
    })
    .sort((a, b) => a.start - b.start)

  const parts: React.ReactNode[] = []
  let cursor = 0
  for (const r of ranges) {
    if (r.start < cursor) continue // overlapping quotes: keep the first
    parts.push(text.slice(cursor, r.start))
    parts.push(
      // A <mark> rather than a <button> so long quotes still wrap like text.
      <mark
        key={r.key}
        role="button"
        tabIndex={0}
        title={r.label}
        aria-label={`${r.label}. Go to note`}
        onClick={() => props.onQuote(r.key)}
        onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), props.onQuote(r.key))}
        className={`cursor-pointer rounded-[3px] text-inherit transition-all duration-300 hover:bg-marker/50 ${
          props.activeKey === r.key ? 'highlight-picked' : props.activeKey ? 'highlight-dim' : 'highlight'
        }`}
      >
        {text.slice(r.start, r.end)}
      </mark>,
    )
    cursor = r.end
  }
  parts.push(text.slice(cursor))
  return <>{parts}</>
}
