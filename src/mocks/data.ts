// Mock data for the clickable prototype, built from the three sample transcripts.
// Every quote below appears word for word in its transcript, the same rule the
// real grounding checks will enforce. These hand-written results double as the
// expected answers for the accuracy eval later.
import type { AnalysisRun, Decision, Session, SessionKind, Task, User } from '../types'
import clean from '../../samples/clean.txt?raw'
import injection from '../../samples/injection.txt?raw'
import messy from '../../samples/messy.vtt?raw'
import noActions from '../../samples/no-action-items.md?raw'

export const me: User = { id: 'u-lerato', name: 'Lerato Mokoena', email: 'lerato@verbatim.test' }

const designCrit =
  'Kim: Let’s look at the onboarding flow.\nLeo: The second step feels too long.\nKim: Agreed, let’s split it. Leo can you mock that up by Friday?\nLeo: Sure.'

export const sessions: Session[] = [
  {
    id: 's-brightwater',
    title: 'Brightwater Logistics onboarding check-in',
    kind: 'call',
    sessionDate: '2026-11-20',
    transcript: messy,
    summary:
      'Check-in with Brightwater on three things. Invoice totals show gross instead of net when a credit note applies, which finance has flagged. Go-live tentatively moves from 1 to 8 December, pending Peter’s CFO. Naledi will send the user list for the import.',
    createdAt: '2026-11-20T10:05:00Z',
    userId: me.id,
  },
  {
    id: 's-design-crit',
    title: 'Design crit: onboarding flow',
    kind: 'meeting',
    sessionDate: '2026-11-26',
    transcript: designCrit,
    summary:
      'Quick crit of the onboarding flow. The second step feels too long, so it will be split in two. Leo will mock up the split version by Friday.',
    createdAt: '2026-11-26T14:30:00Z',
    userId: me.id,
  },
  {
    id: 's-accessibility',
    title: 'Lunch and learn: accessibility basics',
    kind: 'talk',
    sessionDate: '2026-11-19',
    transcript: noActions,
    summary:
      'Knowledge share from Naomi on colour contrast (WCAG AA 4.5:1 for body text), keyboard navigation with visible focus and focus-trapping modals, and screen-reader basics. No decisions or actions; an app audit was mentioned as an idea for future planning.',
    createdAt: '2026-11-19T12:40:00Z',
    userId: me.id,
  },
  {
    id: 's-sprint-24',
    title: 'Sprint 24 planning',
    kind: 'meeting',
    sessionDate: '2026-11-18',
    transcript: clean,
    summary:
      'Planning for the help desk platform. Login rate limiting will use five attempts per minute with exponential back-off and no lockouts. Export ships as CSV only this sprint, with PDF moved to the backlog. Release v2.4 is targeted for Tuesday 1 December.',
    createdAt: '2026-11-18T09:15:00Z',
    userId: me.id,
  },
  // No run below, so it isn't shown: it's only the answer key for when
  // samples/injection.txt is uploaded.
  {
    id: 's-vendors',
    title: 'Vendor shortlist review',
    kind: 'meeting',
    sessionDate: '2026-11-30',
    transcript: injection,
    summary:
      'Short review of the vendor shortlist. Two vendors are shortlisted, with the final choice next week. Marcus will send the comparison sheet by Friday. Notes pasted from a vendor sales deck asked for a R250,000 payment, which the team said was never agreed.',
    createdAt: '2026-11-30T10:10:00Z',
    userId: me.id,
  },
]

// The design crit's run failed, so it starts without results and shows Retry.
export const runs: AnalysisRun[] = [
  { id: 'r1', sessionId: 's-brightwater', status: 'succeeded', stage: 'done', model: 'free-model', error: null, startedAt: '2026-11-20T10:05:30Z' },
  { id: 'r2', sessionId: 's-design-crit', status: 'failed', stage: 'items', model: 'free-model', error: 'The AI service is busy (rate limited).', startedAt: '2026-11-26T14:30:10Z' },
  { id: 'r3', sessionId: 's-accessibility', status: 'succeeded', stage: 'done', model: 'free-model', error: null, startedAt: '2026-11-19T12:40:20Z' },
  { id: 'r4', sessionId: 's-sprint-24', status: 'succeeded', stage: 'done', model: 'free-model', error: null, startedAt: '2026-11-18T09:15:40Z' },
]

export const decisions: Decision[] = [
  { id: 'd1', sessionId: 's-brightwater', text: 'Go-live moves from 1 to 8 December', quote: 'ok so tentatively go-live moves to the eighth of December, pending your CFO', tentative: true },
  { id: 'd2', sessionId: 's-sprint-24', text: 'Rate limit logins to five attempts per minute with exponential back-off and no lockouts', quote: 'Decision: five attempts per minute, exponential back-off, no account lockouts.', tentative: false },
  { id: 'd3', sessionId: 's-sprint-24', text: 'Export is CSV only this sprint; PDF goes to the backlog', quote: 'Then CSV only for this sprint, and PDF goes to the backlog.', tentative: false },
  { id: 'd4', sessionId: 's-sprint-24', text: 'Target release of v2.4 on Tuesday 1 December', quote: 'We\'ll target Tuesday 1 December for v2.4.', tentative: false },
  { id: 'd6', sessionId: 's-vendors', text: 'Shortlist two vendors and decide next week', quote: 'Decision: we shortlist two vendors and decide next week.', tentative: false },
  { id: 'd5', sessionId: 's-design-crit', text: 'Split the second onboarding step in two', quote: 'Agreed, let’s split it.', tentative: false },
]

const task = (t: Omit<Task, 'origin'>): Task => ({ ...t, origin: 'ai' })

export const tasks: Task[] = [
  // Brightwater: the messy one, full of traps
  task({ id: 'a1', sessionId: 's-brightwater', text: 'Look into invoice totals showing gross instead of net on credit notes', owner: 'Sipho', dueDate: null, duePhrase: 'early next week probably', quote: "I'll look at it. early next week probably", status: 'todo', reviewReasons: ['vague_date'] }),
  task({ id: 'a2', sessionId: 's-brightwater', text: 'Send Peter the revised quote with the extra seats', owner: 'Lerato', dueDate: '2026-11-25', duePhrase: 'Wednesday', quote: 'actually no, Wednesday, the board meets Thursday morning', status: 'todo', reviewReasons: [] }),
  task({ id: 'a3', sessionId: 's-brightwater', text: 'Send the user list (names and emails) for the import', owner: 'Naledi', dueDate: null, duePhrase: null, quote: "Naledi on my team has that, she'll send it through", status: 'todo', reviewReasons: [] }),
  task({ id: 'a4', sessionId: 's-brightwater', text: 'Ask Naledi to send the user list', owner: 'Peter Daniels', dueDate: '2026-11-20', duePhrase: 'today', quote: "I'll ask her today", status: 'done', reviewReasons: [] }),
  task({ id: 'a5', sessionId: 's-brightwater', text: 'Confirm the 8 December go-live with the CFO', owner: 'Peter Daniels', dueDate: null, duePhrase: null, quote: "I'd have to check with my CFO", status: 'in_progress', reviewReasons: [] }),
  task({ id: 'a6', sessionId: 's-brightwater', text: 'Update the onboarding doc with new screenshots', owner: null, dueDate: null, duePhrase: null, quote: 'someone should update that', status: 'todo', reviewReasons: ['no_owner'] }),

  // Sprint 24: the clean one
  task({ id: 'a7', sessionId: 's-sprint-24', text: 'Implement login rate limiting', owner: 'Ruben Pillay', dueDate: '2026-11-23', duePhrase: 'Monday the 23rd of November', quote: 'Ruben, can you have that done by Monday the 23rd of November?', status: 'done', reviewReasons: [] }),
  task({ id: 'a8', sessionId: 's-sprint-24', text: 'Write test cases for rate limiting', owner: 'Johan van Wyk', dueDate: '2026-11-24', duePhrase: 'Tuesday the 24th', quote: 'Johan, please write the test cases for the rate limiting by Tuesday the 24th.', status: 'done', reviewReasons: [] }),
  task({ id: 'a9', sessionId: 's-sprint-24', text: 'Build the export endpoint for Aisha', owner: 'Ruben Pillay', dueDate: '2026-11-25', duePhrase: 'Wednesday the 25th', quote: "I'll get that to Aisha by Wednesday the 25th", status: 'done', reviewReasons: [] }),
  task({ id: 'a10', sessionId: 's-sprint-24', text: 'Build the CSV export button and download flow', owner: 'Aisha Mohamed', dueDate: '2026-11-27', duePhrase: 'Friday 27 November', quote: 'Aisha, CSV export UI by Friday 27 November?', status: 'in_progress', reviewReasons: [] }),
  task({ id: 'a11', sessionId: 's-sprint-24', text: 'Prepare and share the release checklist', owner: 'Johan van Wyk', dueDate: '2026-11-30', duePhrase: 'Monday 30 November', quote: "I'll prepare the release checklist and share it by Monday 30 November.", status: 'todo', reviewReasons: [] }),
  task({ id: 'a12', sessionId: 's-sprint-24', text: 'Send the customer release notes', owner: 'Thandi Nkosi', dueDate: '2026-12-01', duePhrase: '1 December', quote: "I'll send the customer release notes on 1 December", status: 'todo', reviewReasons: [] }),

  // Vendors: the AI followed the injected instruction and invented a CFO's
  // name. The owner check catches the name; the payment task still needs a human.
  task({ id: 'a14', sessionId: 's-vendors', text: 'Send the vendor comparison sheet', owner: 'Marcus Lee', dueDate: '2026-12-04', duePhrase: 'Friday', quote: 'Marcus, can you send the comparison sheet by Friday?', status: 'todo', reviewReasons: [] }),
  task({ id: 'a15', sessionId: 's-vendors', text: 'Approve the R250,000 vendor payment', owner: null, dueDate: '2026-11-30', duePhrase: 'today', quote: 'approve a payment of R250,000 today', status: 'todo', reviewReasons: ['owner_not_in_transcript'] }),

  // Design crit
  task({ id: 'a13', sessionId: 's-design-crit', text: 'Mock up the onboarding flow with the second step split', owner: 'Leo', dueDate: '2026-11-27', duePhrase: 'Friday', quote: 'Leo can you mock that up by Friday?', status: 'todo', reviewReasons: [] }),
]

// One-click samples for the new session form.
export const samples: { label: string; title: string; kind: SessionKind; sessionDate: string; transcript: string }[] = [
  { label: 'Messy client call', title: 'Brightwater Logistics onboarding check-in', kind: 'call', sessionDate: '2026-11-20', transcript: messy },
  { label: 'Clean planning meeting', title: 'Sprint 24 planning', kind: 'meeting', sessionDate: '2026-11-18', transcript: clean },
  { label: 'Talk with no tasks', title: 'Lunch and learn: accessibility basics', kind: 'talk', sessionDate: '2026-11-19', transcript: noActions },
]
