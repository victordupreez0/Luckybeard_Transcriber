import { useEffect, useState } from 'react'
import type { AnalysisRun, RunStage } from '../types'
import { Icon, Spinner } from './Icon'

// The real steps of a run, shown instead of streaming raw AI output.
const STAGES: { stage: RunStage; label: string }[] = [
  { stage: 'saved', label: 'Transcript saved' },
  { stage: 'reading', label: 'Reading the transcript' },
  { stage: 'decisions', label: 'Writing the summary and finding decisions' },
  { stage: 'items', label: 'Pulling out tasks, owners and dates' },
  { stage: 'checking', label: 'Checking every quote against the transcript' },
]
const ORDER = STAGES.map((s) => s.stage)
const labelOf = (stage: RunStage) => STAGES.find((s) => s.stage === stage)?.label ?? 'Finishing up'

export function RunPanel({ run, onRetry }: { run: AnalysisRun | null; onRetry: () => void }) {
  if (!run) {
    return (
      <div className="card flex flex-wrap items-center gap-4 p-6">
        <div className="flex-1">
          <h2 className="text-base">Not analysed yet</h2>
          <p className="mt-1 text-sm text-ink-soft">The transcript is saved. Run the analysis when you’re ready.</p>
        </div>
        <button type="button" onClick={onRetry} className="btn btn-primary">Analyse</button>
      </div>
    )
  }

  if (run.status === 'failed') {
    return (
      <div role="alert" className="card flex flex-wrap items-start gap-4 border-flag/30 p-6">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-flag/10 text-flag">
          <Icon name="alert" className="size-5" />
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="text-base">Analysis stopped while {labelOf(run.stage).toLowerCase()}</h2>
          <p className="mt-1 text-ink-soft">{run.error}</p>
          <p className="mt-3 flex items-center gap-1.5 text-sm font-medium text-grounded">
            <Icon name="check" /> Your transcript is saved. Nothing was lost.
          </p>
        </div>
        <button type="button" onClick={onRetry} className="btn btn-primary"><Icon name="refresh" />Retry</button>
      </div>
    )
  }

  return <Running run={run} />
}

function Running({ run }: { run: AnalysisRun }) {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(timer)
  }, [])

  const seconds = Math.max(0, Math.round((now - Date.parse(run.startedAt)) / 1000))
  const current = ORDER.indexOf(run.stage)

  return (
    <div className="card overflow-hidden">
      <div className="flex items-center justify-between px-6 pt-5 pb-4">
        <h2 className="flex items-center gap-2.5 text-base"><Spinner className="size-4 text-margin" />Analysing</h2>
        <span className="font-mono text-sm tabular-nums text-ink-soft" aria-hidden="true">{seconds}s</span>
      </div>
      <div className="h-1 bg-paper-deep">
        <div className="h-full rounded-r-full bg-margin transition-[width] duration-700 ease-out" style={{ width: `${((current + 0.5) / ORDER.length) * 100}%` }} />
      </div>

      <ol className="space-y-2.5 px-6 py-4" aria-live="polite">
        {STAGES.map((s, i) => {
          const done = i === 0 || i < current
          const now = !done && i === current
          return (
            <li key={s.stage} className={`flex items-center gap-3 text-sm transition-colors ${done ? 'text-ink' : now ? 'font-medium text-ink' : 'text-ink-faint'}`}>
              <span className="flex size-5 items-center justify-center">
                {done ? (
                  <span className="flex size-5 items-center justify-center rounded-full bg-grounded text-card"><Icon name="check" className="size-3 stroke-[3]" /></span>
                ) : now ? (
                  <Spinner className="size-4 text-margin" />
                ) : (
                  <span className="size-1.5 rounded-full bg-ink-faint/50" />
                )}
              </span>
              {s.label}
              {now && <span className="sr-only">, in progress</span>}
            </li>
          )
        })}
      </ol>

      <p className="border-t border-rule bg-paper/60 px-6 py-3 text-sm text-ink-soft">
        Free models can take up to 30 seconds. Your transcript is saved, so you can leave this page.
      </p>
    </div>
  )
}
