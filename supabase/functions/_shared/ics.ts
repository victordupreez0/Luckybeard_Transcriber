// Builds an iCalendar (.ics) feed of due tasks, as all-day events.
// Plain text format from RFC 5545: CRLF line endings, escaped text, and
// long lines folded.

export interface FeedTask {
  id: string
  text: string
  owner: string | null
  dueDate: string // YYYY-MM-DD
  sessionTitle: string
}

const escape = (text: string) => text.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n')

// Lines over 75 bytes (not characters: "é" is two) must be split, each
// continuation starting with a space. Never splits inside a character.
const bytes = (char: string) => new TextEncoder().encode(char).length
const fold = (line: string) => {
  const parts: string[] = []
  let part = ''
  let size = 0
  for (const char of line) {
    const limit = parts.length === 0 ? 75 : 74 // continuations lose one byte to the space
    if (size + bytes(char) > limit) {
      parts.push(part)
      part = ''
      size = 0
    }
    part += char
    size += bytes(char)
  }
  parts.push(part)
  return parts.join('\r\n ')
}

const day = (iso: string) => iso.replaceAll('-', '')
const nextDay = (iso: string) => new Date(Date.parse(`${iso}T00:00:00Z`) + 86_400_000).toISOString().slice(0, 10)

export function buildCalendar(tasks: FeedTask[], now = new Date()): string {
  const stamp = now.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '')
  const events = tasks.flatMap((t) => [
    'BEGIN:VEVENT',
    `UID:${t.id}@verbatim`,
    `DTSTAMP:${stamp}`,
    `DTSTART;VALUE=DATE:${day(t.dueDate)}`,
    `DTEND;VALUE=DATE:${day(nextDay(t.dueDate))}`,
    `SUMMARY:${escape(t.text)}`,
    `DESCRIPTION:${escape(`${t.owner ? `Owner: ${t.owner}\n` : 'No owner yet\n'}From: ${t.sessionTitle}`)}`,
    'TRANSP:TRANSPARENT', // shows the task without blocking the day
    'END:VEVENT',
  ])
  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Verbatim//Tasks//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'X-WR-CALNAME:Verbatim tasks',
    ...events,
    'END:VCALENDAR',
  ].map(fold).join('\r\n') + '\r\n'
}

// The token in the URL is only ever compared by its hash.
export async function sha256Hex(text: string) {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text))
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('')
}
