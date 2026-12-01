// Dates are stored as plain "YYYY-MM-DD". Formatting them in UTC stops a
// timezone shift from turning 20 Nov into 19 Nov for someone west of UTC.
const fmt = (options: Intl.DateTimeFormatOptions) => (iso: string) =>
  new Intl.DateTimeFormat('en-GB', { timeZone: 'UTC', ...options }).format(new Date(`${iso.slice(0, 10)}T00:00:00Z`))

export const formatDay = fmt({ day: 'numeric', month: 'short' }) // "20 Nov"
export const formatWeekday = fmt({ weekday: 'short' }) // "Fri"
export const formatDate = fmt({ weekday: 'short', day: 'numeric', month: 'short' }) // "Fri 20 Nov"

export const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`
