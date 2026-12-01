import { useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router'
import { MAX_FILE_BYTES, TRANSCRIPT_EXTENSIONS, newMeetingSchema, type NewMeetingInput } from '../lib/schemas'
import { TODAY } from '../mocks/data'

type Errors = Partial<Record<keyof NewMeetingInput | 'file', string>>

export function NewMeetingPage() {
  const navigate = useNavigate()
  const [title, setTitle] = useState('')
  const [meetingDate, setMeetingDate] = useState(TODAY)
  const [transcript, setTranscript] = useState('')
  const [fileName, setFileName] = useState<string | null>(null)
  const [errors, setErrors] = useState<Errors>({})
  const [dragging, setDragging] = useState(false)
  const [submitting, setSubmitting] = useState(false)

  async function loadFile(file: File) {
    const ext = file.name.slice(file.name.lastIndexOf('.')).toLowerCase()
    if (!TRANSCRIPT_EXTENSIONS.includes(ext)) {
      return setErrors((e) => ({ ...e, file: `Use a ${TRANSCRIPT_EXTENSIONS.join(', ')} file` }))
    }
    if (file.size > MAX_FILE_BYTES) {
      return setErrors((e) => ({ ...e, file: 'That file is over 1 MB' }))
    }
    setTranscript(await file.text())
    setFileName(file.name)
    if (!title) setTitle(file.name.replace(/\.[^.]+$/, '').replace(/[-_]+/g, ' '))
    setErrors((e) => ({ ...e, file: undefined, transcript: undefined }))
  }

  function onSubmit(event: FormEvent) {
    event.preventDefault()
    if (submitting) return // no double submission

    const result = newMeetingSchema.safeParse({ title, meetingDate, transcript })
    if (!result.success) {
      const fieldErrors: Errors = {}
      for (const issue of result.error.issues) {
        const field = issue.path[0] as keyof NewMeetingInput
        fieldErrors[field] ??= issue.message
      }
      return setErrors(fieldErrors)
    }

    setSubmitting(true)
    // Prototype: pretend to save, then show the analysis in progress.
    setTimeout(() => navigate('/meetings/m-brightwater?state=running'), 600)
  }

  return (
    <section className="mx-auto max-w-3xl">
      <h1 className="text-4xl tracking-tight sm:text-5xl">New meeting</h1>
      <p className="mt-3 max-w-xl text-ink-soft">
        Paste a transcript or drop in a .txt, .vtt or .md file. It’s saved before anything is analysed, so it can’t get lost.
      </p>

      <form onSubmit={onSubmit} noValidate className="mt-10 space-y-6">
        <div className="grid gap-6 sm:grid-cols-[1fr_12rem]">
          <Field label="Title" htmlFor="title" error={errors.title}>
            <input
              id="title"
              value={title}
              onChange={(e) => { setTitle(e.target.value); setErrors((er) => ({ ...er, title: undefined })) }}
              placeholder="Sprint 24 planning"
              aria-invalid={!!errors.title}
              aria-describedby={errors.title ? 'title-error' : undefined}
              className={inputClass(!!errors.title)}
            />
          </Field>
          <Field label="Date" htmlFor="meetingDate" error={errors.meetingDate}>
            <input
              id="meetingDate"
              type="date"
              value={meetingDate}
              onChange={(e) => setMeetingDate(e.target.value)}
              aria-invalid={!!errors.meetingDate}
              aria-describedby={errors.meetingDate ? 'meetingDate-error' : undefined}
              className={inputClass(!!errors.meetingDate)}
            />
          </Field>
        </div>

        <Field label="Transcript" htmlFor="transcript" error={errors.transcript ?? errors.file}>
          <div
            onDragOver={(e) => { e.preventDefault(); setDragging(true) }}
            onDragLeave={() => setDragging(false)}
            onDrop={(e) => {
              e.preventDefault()
              setDragging(false)
              const file = e.dataTransfer.files[0]
              if (file) void loadFile(file)
            }}
            className={`relative overflow-hidden rounded-xl border bg-card transition-colors ${
              dragging ? 'border-margin' : errors.transcript || errors.file ? 'border-flag' : 'border-rule'
            }`}
          >
            <textarea
              id="transcript"
              value={transcript}
              onChange={(e) => { setTranscript(e.target.value); setErrors((er) => ({ ...er, transcript: undefined, file: undefined })) }}
              placeholder="Paste the transcript here, or drop a file on this page"
              aria-invalid={!!(errors.transcript || errors.file)}
              aria-describedby={errors.transcript || errors.file ? 'transcript-error' : undefined}
              className="ruled-paper block h-96 w-full resize-y bg-transparent py-[0.4rem] pr-5 pl-16 font-serif text-[15px] leading-7 outline-none placeholder:text-ink-faint"
            />
            {dragging && (
              <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-card/90 font-serif text-2xl italic">
                Drop to load the transcript
              </div>
            )}
          </div>
        </Field>

        <div className="flex flex-wrap items-center justify-between gap-4 text-sm text-ink-soft">
          <label className="cursor-pointer rounded-full border border-rule bg-card px-4 py-2 hover:border-ink-faint focus-within:outline-2 focus-within:outline-margin">
            Upload a file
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
          <span>
            {fileName && <>{fileName} · </>}
            {transcript.length.toLocaleString('en-GB')} characters
          </span>
        </div>

        <div className="flex justify-end border-t border-rule pt-6">
          <button
            type="submit"
            aria-busy={submitting}
            className="rounded-full bg-ink px-6 py-3 text-sm font-medium text-paper hover:bg-ink-soft aria-busy:cursor-wait aria-busy:opacity-70"
          >
            {submitting ? 'Saving…' : 'Save and analyse'}
          </button>
        </div>
      </form>
    </section>
  )
}

function Field(props: { label: string; htmlFor: string; error?: string; children: React.ReactNode }) {
  return (
    <div>
      <label htmlFor={props.htmlFor} className="mb-2 block text-sm font-medium">{props.label}</label>
      {props.children}
      {props.error && (
        <p id={`${props.htmlFor}-error`} role="alert" className="mt-2 text-sm text-flag">{props.error}</p>
      )}
    </div>
  )
}

const inputClass = (invalid: boolean) =>
  `w-full rounded-lg border bg-card px-3.5 py-2.5 outline-none transition-colors focus:border-ink ${
    invalid ? 'border-flag' : 'border-rule'
  }`
