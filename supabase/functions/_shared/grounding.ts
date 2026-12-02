// Grounding: code checks every claim the AI makes against the transcript.
//
// The AI reads; this module decides what to trust. It has no imports, so the
// edge function (Deno), the browser and the tests (Node) all run the same code.
//
// What it guarantees: quotes, owners and due phrases really appear in the
// transcript, and dates are worked out by code from the session date.
// What it can't: a real quote read the wrong way still passes. Grounded is
// not the same as correct, which is why flagged tasks go to a person.

export type ReviewReason = 'no_owner' | 'owner_not_in_transcript' | 'vague_date' | 'quote_not_found'

// Lowercase words only: ignores punctuation, curly quotes, caption tags and
// spacing, which differ between the transcript and the AI's copy of it.
export const normalise = (text: string) =>
  text
    .toLowerCase()
    .replace(/<v\s+([^>]*)>/g, ' $1 ') // VTT voice tags: keep the speaker's name
    .replace(/<[^>]*>/g, ' ') // other caption markup
    .replace(/[’‘]/g, "'")
    .replace(/'/g, '') // "I'll" and "Ill" match
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()

// Whole words in order: "ate" doesn't match inside "update".
const containsWords = (haystack: string, needle: string) => {
  const n = normalise(needle)
  return n.length > 0 && ` ${normalise(haystack)} `.includes(` ${n} `)
}

export const isGrounded = (quote: string | null | undefined, transcript: string) => !!quote && containsWords(transcript, quote)

// The index of the first line that holds the quote, or -1.
export const findLine = (lines: { text: string }[], quote: string) => lines.findIndex((l) => containsWords(l.text, quote))

// Words that fill the owner slot without naming anyone.
const NOT_A_PERSON = new Set([
  'someone', 'somebody', 'anyone', 'anybody', 'everyone', 'everybody', 'nobody', 'no one',
  'we', 'us', 'they', 'team', 'the team', 'all', 'tbd', 'tba', 'unknown', 'unassigned', 'none', 'n a', 'null',
])

// An owner counts only if every word of their name is said in the transcript.
// "Peter Daniels" passes; "Sarah Venter" (invented) and "someone" don't.
export function checkOwner(owner: string | null | undefined, transcript: string): { owner: string | null; reason: ReviewReason | null } {
  const name = owner?.trim() ?? ''
  if (!name || NOT_A_PERSON.has(normalise(name))) return { owner: null, reason: 'no_owner' }
  const allSaid = normalise(name).split(' ').every((word) => containsWords(transcript, word))
  return allSaid ? { owner: name, reason: null } : { owner: null, reason: 'owner_not_in_transcript' }
}

// Due dates

const WEEKDAYS = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday']
const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec']
const MONTH = String.raw`(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*`
const DAY_NUM = String.raw`(\d{1,2})(?:st|nd|rd|th)?`

const DAY_MS = 86_400_000
const parse = (iso: string) => new Date(`${iso}T00:00:00Z`)
const iso = (d: Date) => d.toISOString().slice(0, 10)
const addDays = (date: string, n: number) => iso(new Date(parse(date).getTime() + n * DAY_MS))

// A real calendar date, or null for things like 31 November.
const makeDate = (year: number, month: number, day: number) => {
  const d = new Date(Date.UTC(year, month, day))
  return d.getUTCMonth() === month && d.getUTCDate() === day ? iso(d) : null
}

// Turns what was said ("Wednesday", "Monday the 23rd of November", "today")
// into a date, counting from the day of the session. Anything it can't pin
// to one day ("early next week probably", "in the new year") is vague.
// ponytail: English phrases only; other languages come back vague.
export function resolveDue(phrase: string | null | undefined, sessionDate: string): { date: string | null; vague: boolean } {
  const p = normalise(phrase ?? '')
  if (!p) return { date: null, vague: false } // no date was mentioned
  const session = parse(sessionDate)
  const year = session.getUTCFullYear()

  const isoMatch = (phrase ?? '').match(/\b(\d{4})-(\d{2})-(\d{2})\b/)
  if (isoMatch) return found(makeDate(+isoMatch[1], +isoMatch[2] - 1, +isoMatch[3]))

  if (/\b(today|tonight|end of (the )?day|eod)\b/.test(p)) return found(sessionDate)
  if (/\btomorrow\b/.test(p)) return found(addDays(sessionDate, 1))

  // "23rd of November", "1 December", "November 23"
  const dayFirst = p.match(new RegExp(`\\b${DAY_NUM} (?:of )?${MONTH}\\b`))
  const monthFirst = p.match(new RegExp(`\\b${MONTH} ${DAY_NUM}\\b`))
  const dayMonth = dayFirst ? { day: +dayFirst[1], month: dayFirst[2] } : monthFirst ? { day: +monthFirst[2], month: monthFirst[1] } : null
  if (dayMonth) {
    const month = MONTHS.indexOf(dayMonth.month)
    const day = dayMonth.day
    // A date more than six months before the session means next year ("5 January" said in December).
    const thisYear = makeDate(year, month, day)
    if (thisYear && parse(thisYear).getTime() < session.getTime() - 182 * DAY_MS) return found(makeDate(year + 1, month, day))
    return found(thisYear)
  }

  // "Tuesday the 24th": the next 24th on or after the session.
  const dayOnly = p.match(/\b(?:the )?(\d{1,2})(?:st|nd|rd|th)\b/)
  if (dayOnly) {
    const day = +dayOnly[1]
    for (let m = 0; m < 3; m++) {
      const month = new Date(Date.UTC(year, session.getUTCMonth() + m, 1)) // rolls over into next year
      const d = makeDate(month.getUTCFullYear(), month.getUTCMonth(), day)
      if (d && d >= sessionDate) return found(d)
    }
    return { date: null, vague: true }
  }

  // "Wednesday", "by Friday", "next Monday": the next one after the session day.
  if (!/\bweek\b/.test(p)) {
    const weekday = WEEKDAYS.findIndex((w) => new RegExp(`\\b${w}\\b`).test(p))
    if (weekday >= 0) {
      const ahead = (weekday - session.getUTCDay() + 7) % 7 || 7
      return found(addDays(sessionDate, ahead))
    }
  }

  return { date: null, vague: true }
}

const found = (date: string | null) => ({ date, vague: date === null })

// A task as the AI returned it, and as it is saved after the checks.

export interface AiTask { text: string; owner: string | null; due_phrase: string | null; quote: string }

export interface GroundedTask {
  text: string
  owner: string | null
  due_date: string | null
  due_phrase: string | null
  quote: string
  review_reasons: ReviewReason[]
}

export function groundTask(task: AiTask, transcript: string, sessionDate: string): GroundedTask {
  const reasons: ReviewReason[] = []
  if (!isGrounded(task.quote, transcript)) reasons.push('quote_not_found')

  const owner = checkOwner(task.owner, transcript)
  if (owner.reason) reasons.push(owner.reason)

  // A due phrase the transcript doesn't contain is treated as never said.
  const phrase = task.due_phrase?.trim() || null
  const due = phrase && isGrounded(phrase, transcript) ? resolveDue(phrase, sessionDate) : { date: null, vague: !!phrase }
  if (due.vague) reasons.push('vague_date')

  return { text: task.text.trim(), owner: owner.owner, due_date: due.date, due_phrase: phrase, quote: task.quote.trim(), review_reasons: reasons }
}
