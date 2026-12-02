import type { SessionKind } from '../types'

// Dates are stored as plain "YYYY-MM-DD". Formatting them in UTC stops a
// timezone shift from turning 20 Nov into 19 Nov for someone west of UTC.
const fmt = (options: Intl.DateTimeFormatOptions) => (iso: string) =>
  new Intl.DateTimeFormat('en-GB', { timeZone: 'UTC', ...options }).format(new Date(`${iso.slice(0, 10)}T00:00:00Z`))

export const formatDayNumber = fmt({ day: 'numeric' }) // "20"
export const formatMonth = fmt({ month: 'short' }) // "Nov"
export const formatDate = fmt({ weekday: 'short', day: 'numeric', month: 'short' }) // "Fri 20 Nov"
export const formatLongDate = fmt({ weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }) // "Friday 20 November 2026"

// Today's date in the user's own timezone, as "YYYY-MM-DD".
export const todayISO = () => new Date().toLocaleDateString('en-CA')

export const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`

export const initials = (name: string) =>
  name.split(/\s+/).filter(Boolean).map((w) => w[0]).slice(0, 2).join('').toUpperCase()

export const KIND_LABELS: Record<SessionKind, string> = {
  meeting: 'Meeting',
  call: 'Call',
  interview: 'Interview',
  talk: 'Talk',
  other: 'Other',
}
