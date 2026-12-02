import { useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router'
import { Field } from '../components/Field'
import { Icon } from '../components/Icon'
import { KIND_LABELS, todayISO } from '../lib/format'
import { MAX_FILE_BYTES, SESSION_KINDS, TRANSCRIPT_EXTENSIONS, errorProps, firstErrors, newSessionSchema } from '../lib/schemas'
import { samples } from '../lib/samples'
import { createSession } from '../lib/store'
import type { SessionKind } from '../types'

export function NewSessionPage() {
  const navigate = useNavigate()
  const [title, setTitle] = useState('')
  const [kind, setKind] = useState<SessionKind>('meeting')
  const [sessionDate, setSessionDate] = useState(todayISO)
  const [transcript, setTranscript] = useState('')
  const [fileName, setFileName] = useState<string | null>(null)
  const [errors, setErrors] = useState<Partial<Record<string, string>>>({})
  const [dragging, setDragging] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)

  const clearError = (field: string) => setErrors((e) => ({ ...e, [field]: undefined }))

  async function loadFile(file: File) {
    const ext = file.name.slice(file.name.lastIndexOf('.')).toLowerCase()
    if (!TRANSCRIPT_EXTENSIONS.includes(ext)) return setErrors((e) => ({ ...e, transcript: `Use a ${TRANSCRIPT_EXTENSIONS.join(', ')} file` }))
    if (file.size > MAX_FILE_BYTES) return setErrors((e) => ({ ...e, transcript: 'That file is over 1 MB' }))
    setTranscript(await file.text())
    setFileName(file.name)
    if (!title) setTitle(file.name.replace(/\.[^.]+$/, '').replace(/[-_]+/g, ' '))
    clearError('transcript')
  }

  function fillSample(sample: (typeof samples)[number]) {
    setTitle(sample.title)
    setKind(sample.kind)
    setSessionDate(sample.sessionDate)
    setTranscript(sample.transcript)
    setFileName(null)
    setErrors({})
  }

  async function onSubmit(event: FormEvent) {
    event.preventDefault()
    if (submitting) return // no double submission

    const result = newSessionSchema.safeParse({ title, kind, sessionDate, transcript })
    if (!result.success) return setErrors(firstErrors(result.error))

    setSubmitting(true)
    setSaveError(null)
    try {
      const session = await createSession(result.data)
      navigate(`/sessions/${session.id}`)
    } catch (error) {
      setSaveError((error as Error).message) // what was typed stays in the form
      setSubmitting(false)
    }
  }

  return (
    <section className="mx-auto max-w-3xl animate-rise">
      <h1 className="text-2xl sm:text-3xl">New session</h1>
      <p className="mt-2 max-w-xl text-sm text-ink-soft">
        Paste a transcript or drop in a .txt, .vtt or .md file. It’s saved before anything is analysed, so it can’t get lost.
      </p>

      <div className="mt-6 flex flex-wrap items-center gap-2 text-sm">
        <span className="text-ink-soft">No transcript handy? Try a sample:</span>
        {samples.map((s) => (
          <button key={s.label} type="button" onClick={() => fillSample(s)} className="chip">
            <Icon name="file" className="size-3.5" />{s.label}
          </button>
        ))}
      </div>

      <form onSubmit={onSubmit} noValidate className="card mt-6 space-y-6 p-5 sm:p-7">
        {saveError && <p role="alert" className="rounded-xl bg-flag/10 px-4 py-3 text-sm text-flag">{saveError}</p>}
        <Field label="Title" htmlFor="title" error={errors.title}>
          <input
            id="title"
            value={title}
            onChange={(e) => { setTitle(e.target.value); clearError('title') }}
            placeholder="Sprint 24 planning"
            className="input"
            {...errorProps('title', errors.title)}
          />
        </Field>

        <div className="grid gap-6 sm:grid-cols-2">
          <Field label="Kind" htmlFor="kind" error={errors.kind}>
            <select id="kind" value={kind} onChange={(e) => setKind(e.target.value as SessionKind)} className="input" {...errorProps('kind', errors.kind)}>
              {SESSION_KINDS.map((k) => <option key={k} value={k}>{KIND_LABELS[k]}</option>)}
            </select>
          </Field>
          <Field label="Date" htmlFor="sessionDate" error={errors.sessionDate}>
            <input id="sessionDate" type="date" value={sessionDate} onChange={(e) => setSessionDate(e.target.value)} className="input" {...errorProps('sessionDate', errors.sessionDate)} />
          </Field>
        </div>

        <Field label="Transcript" htmlFor="transcript" error={errors.transcript}>
          <div
            onDragOver={(e) => { e.preventDefault(); setDragging(true) }}
            onDragLeave={() => setDragging(false)}
            onDrop={(e) => {
              e.preventDefault()
              setDragging(false)
              const file = e.dataTransfer.files[0]
              if (file) void loadFile(file)
            }}
            className={`relative overflow-hidden rounded-xl border bg-paper/50 transition-colors ${
              dragging ? 'border-margin ring-4 ring-margin/10' : errors.transcript ? 'border-flag' : 'border-rule'
            }`}
          >
            <textarea
              id="transcript"
              value={transcript}
              onChange={(e) => { setTranscript(e.target.value); clearError('transcript') }}
              placeholder="Paste the transcript here, or drop a file on this box"
              className="block h-80 w-full resize-y bg-transparent px-4 py-3 font-serif text-[15px] leading-7 outline-none placeholder:text-ink-faint"
              {...errorProps('transcript', errors.transcript)}
            />
            {dragging && (
              <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center gap-2 bg-card/90 font-medium">
                <Icon name="upload" className="size-6 text-margin" />
                Drop to load the transcript
              </div>
            )}
          </div>
        </Field>

        <div className="flex flex-wrap items-center justify-between gap-4 border-t border-rule pt-6 text-sm text-ink-soft">
          <div className="flex flex-wrap items-center gap-3">
            <label className="btn btn-secondary cursor-pointer has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-margin">
              <Icon name="upload" />Upload a file
              <input
                type="file"
                accept={TRANSCRIPT_EXTENSIONS.join(',')}
                className="sr-only"
                onChange={(e) => {
                  const file = e.target.files?.[0]
                  if (file) void loadFile(file)
                  e.target.value = '' // allow re-picking the same file
                }}
              />
            </label>
            <span className="tabular-nums">
              {fileName && <>{fileName} · </>}
              {transcript.length.toLocaleString('en-GB')} characters
            </span>
          </div>
          <button type="submit" aria-busy={submitting} className="btn btn-primary px-5 py-2.5">
            {submitting ? 'Saving…' : 'Save and analyse'}
          </button>
        </div>
      </form>
    </section>
  )
}
