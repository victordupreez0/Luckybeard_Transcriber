import { z } from 'zod'

// Form-side validation for a new meeting. The database enforces the same
// limits with CHECK constraints, so skipping the UI doesn't skip the rules.
export const newMeetingSchema = z.object({
  title: z.string().trim().min(1, 'Give the meeting a title').max(200, 'Keep the title under 200 characters'),
  meetingDate: z.iso.date('Pick the date of the meeting'),
  transcript: z
    .string()
    .trim()
    .min(1, 'Paste a transcript or upload a file')
    .max(200_000, 'That transcript is over 200,000 characters. Split it into parts.'),
})

export type NewMeetingInput = z.infer<typeof newMeetingSchema>

export const TRANSCRIPT_EXTENSIONS = ['.txt', '.vtt', '.md']
export const MAX_FILE_BYTES = 1_000_000
