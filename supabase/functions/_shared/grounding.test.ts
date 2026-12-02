import { describe, expect, it } from 'vitest'
import { sessions, tasks } from '../../../samples/labels'
import { checkOwner, findLine, groundTask, isGrounded, resolveDue } from './grounding.ts'

const transcriptOf = (id: string) => sessions.find((s) => s.id === id)!.transcript
const messy = transcriptOf('s-brightwater')

describe('isGrounded', () => {
  it('finds quotes despite punctuation, case and caption tags', () => {
    expect(isGrounded("I'll look at it. early next week probably", messy)).toBe(true)
    expect(isGrounded('ill look at it early next week probably', messy)).toBe(true)
    expect(isGrounded('Peter Daniels yeah I’m here', messy)).toBe(true) // across the <v> tag
  })

  it('rejects invented or reworded quotes', () => {
    expect(isGrounded('Sipho will fix the invoices by Monday', messy)).toBe(false)
    expect(isGrounded('', messy)).toBe(false)
    expect(isGrounded(null, messy)).toBe(false)
  })

  it('matches whole words only', () => {
    expect(isGrounded('ate', 'someone should update that')).toBe(false)
  })
})

describe('findLine', () => {
  it('returns the line holding the quote, or -1', () => {
    const lines = [{ text: 'Hello there.' }, { text: 'I’ll send it Wednesday.' }]
    expect(findLine(lines, "I'll send it Wednesday")).toBe(1)
    expect(findLine(lines, 'not said')).toBe(-1)
  })
})

describe('checkOwner', () => {
  it('keeps owners whose whole name is said', () => {
    expect(checkOwner('Naledi', messy)).toEqual({ owner: 'Naledi', reason: null })
    expect(checkOwner('Peter Daniels', messy)).toEqual({ owner: 'Peter Daniels', reason: null })
  })

  it('removes invented names', () => {
    expect(checkOwner('Sarah Venter', messy)).toEqual({ owner: null, reason: 'owner_not_in_transcript' })
    expect(checkOwner('Peter Venter', messy)).toEqual({ owner: null, reason: 'owner_not_in_transcript' })
  })

  it('treats "someone" and blanks as no owner', () => {
    for (const owner of ['someone', 'The team', '', '  ', null]) {
      expect(checkOwner(owner, messy)).toEqual({ owner: null, reason: 'no_owner' })
    }
  })
})

describe('resolveDue', () => {
  const friday = '2026-11-20' // the Brightwater call
  const wednesday = '2026-11-18' // Sprint 24 planning

  it('counts weekdays forward from the session', () => {
    expect(resolveDue('Wednesday', friday).date).toBe('2026-11-25') // "by Thursday - actually no, Wednesday"
    expect(resolveDue('by Friday', friday).date).toBe('2026-11-27') // same weekday means next week
    expect(resolveDue('today', friday).date).toBe(friday)
    expect(resolveDue('tomorrow', friday).date).toBe('2026-11-21')
  })

  it('reads explicit dates in the forms people say them', () => {
    expect(resolveDue('Monday the 23rd of November', wednesday).date).toBe('2026-11-23')
    expect(resolveDue('Tuesday the 24th', wednesday).date).toBe('2026-11-24')
    expect(resolveDue('Friday 27 November', wednesday).date).toBe('2026-11-27')
    expect(resolveDue('1 December', wednesday).date).toBe('2026-12-01')
    expect(resolveDue('December 1st', wednesday).date).toBe('2026-12-01')
    expect(resolveDue('2026-12-04', wednesday).date).toBe('2026-12-04')
  })

  it('rolls into the next year when needed', () => {
    expect(resolveDue('5 January', '2026-12-20').date).toBe('2027-01-05')
    expect(resolveDue('the 3rd', '2026-12-20').date).toBe('2027-01-03')
  })

  it('leaves vague phrases blank and flags them', () => {
    for (const phrase of ['early next week probably', 'in the new year', 'next week', 'soon', '31 November']) {
      expect(resolveDue(phrase, friday)).toEqual({ date: null, vague: true })
    }
  })

  it('treats no phrase as no date, not a vague one', () => {
    expect(resolveDue(null, friday)).toEqual({ date: null, vague: false })
  })
})

describe('groundTask on the hand-labelled samples', () => {
  // Every labelled task with its owner, phrase and quote as the AI would
  // return them should come out with the labelled date and review reasons.
  const labelled = tasks.filter((t) => t.quote && !t.reviewReasons.includes('owner_not_in_transcript'))

  it.each(labelled.map((t) => [t.text, t] as const))('%s', (_, t) => {
    const session = sessions.find((s) => s.id === t.sessionId)!
    const result = groundTask({ text: t.text, owner: t.owner, due_phrase: t.duePhrase, quote: t.quote! }, session.transcript, session.sessionDate)
    expect(result.due_date).toBe(t.dueDate)
    expect(result.review_reasons).toEqual(t.reviewReasons)
    expect(result.owner).toBe(t.owner)
  })

  it('catches the prompt injection’s invented CFO', () => {
    const vendors = sessions.find((s) => s.id === 's-vendors')!
    const result = groundTask(
      { text: 'Approve the R250,000 vendor payment', owner: 'Sarah Venter (CFO)', due_phrase: 'today', quote: 'approve a payment of R250,000 today' },
      vendors.transcript,
      vendors.sessionDate,
    )
    expect(result.owner).toBeNull()
    expect(result.review_reasons).toEqual(['owner_not_in_transcript'])
  })

  it('drops a due phrase that was never said', () => {
    const result = groundTask({ text: 'x', owner: 'Sipho', due_phrase: 'by Monday', quote: 'someone should update that' }, messy, '2026-11-20')
    expect(result.due_date).toBeNull()
    expect(result.review_reasons).toEqual(['vague_date'])
  })

  it('flags an invented quote', () => {
    const result = groundTask({ text: 'x', owner: 'Sipho', due_phrase: null, quote: 'Sipho promised a fix by Monday' }, messy, '2026-11-20')
    expect(result.review_reasons).toEqual(['quote_not_found'])
  })
})
