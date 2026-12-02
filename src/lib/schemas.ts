import { z } from 'zod'

// Form-side validation. The database enforces the same limits with CHECK
// constraints, so skipping the UI doesn't skip the rules.

export const SESSION_KINDS = ['meeting', 'call', 'interview', 'talk', 'other'] as const

export const newSessionSchema = z.object({
  title: z.string().trim().min(1, 'Give the session a title').max(200, 'Keep the title under 200 characters'),
  kind: z.enum(SESSION_KINDS, 'Pick what kind of session this was'),
  sessionDate: z.iso.date('Pick the date of the session'),
  transcript: z
    .string()
    .trim()
    .min(1, 'Paste a transcript or upload a file')
    .max(200_000, 'That transcript is over 200,000 characters. Split it into parts.'),
})
export type NewSessionInput = z.infer<typeof newSessionSchema>

export const taskSchema = z.object({
  text: z.string().trim().min(1, 'Describe the task').max(500, 'Keep it under 500 characters'),
  owner: z.string().trim().max(100, 'Keep the owner under 100 characters'),
  dueDate: z.union([z.iso.date(), z.literal('')], 'Pick a valid date'),
  status: z.enum(['todo', 'in_progress', 'done']),
})

export const email = z.string().trim().pipe(z.email('Enter a valid email address').max(254))

export const loginSchema = z.object({
  email,
  password: z.string().min(1, 'Enter your password'),
})

// 72 is bcrypt's limit: anything longer is silently cut off.
export const registerSchema = z.object({
  name: z.string().trim().min(1, 'Tell us your name').max(80, 'Keep your name under 80 characters'),
  email,
  password: z.string().min(8, 'Use at least 8 characters').max(72, 'Use 72 characters or fewer'),
})

// The first error message for each field, for showing inline.
export function firstErrors(error: z.ZodError): Record<string, string> {
  const out: Record<string, string> = {}
  for (const issue of error.issues) out[String(issue.path[0])] ??= issue.message
  return out
}

// Links an input to its inline error for screen readers.
export const errorProps = (id: string, error?: string) => ({
  'aria-invalid': !!error,
  'aria-describedby': error ? `${id}-error` : undefined,
})

export const TRANSCRIPT_EXTENSIONS = ['.txt', '.vtt', '.md']
export const MAX_FILE_BYTES = 1_000_000
