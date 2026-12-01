// Mock data for the clickable prototype, built from the three sample transcripts.
// Every quote below appears word for word in its transcript, the same rule the
// real grounding checks will enforce. These hand-written results double as the
// expected answers for the accuracy eval later.
import type { ActionItem, AnalysisRun, Decision, Meeting } from '../types'
import clean from '../../samples/clean.txt?raw'
import messy from '../../samples/messy.vtt?raw'
import noActions from '../../samples/no-action-items.md?raw'

export const TODAY = '2026-12-01'

export const meetings: Meeting[] = [
  {
    id: 'm-brightwater',
    title: 'Brightwater Logistics onboarding check-in',
    meetingDate: '2026-11-20',
    transcript: messy,
    summary:
      'Check-in with Brightwater on three things. Invoice totals show gross instead of net when a credit note applies, which finance has flagged. Go-live tentatively moves from 1 to 8 December, pending Peter’s CFO. Naledi will send the user list for the import.',
    createdAt: '2026-11-20T10:05:00Z',
  },
  {
    id: 'm-design-crit',
    title: 'Design crit: onboarding flow',
    meetingDate: '2026-11-26',
    transcript:
      'Kim: Let’s look at the onboarding flow.\nLeo: The second step feels too long.\nKim: Agreed, let’s split it. Leo can you mock that up by Friday?\nLeo: Sure.',
    summary: null,
    createdAt: '2026-11-26T14:30:00Z',
  },
  {
    id: 'm-accessibility',
    title: 'Lunch and learn: accessibility basics',
    meetingDate: '2026-11-19',
    transcript: noActions,
    summary:
      'Knowledge share from Naomi on colour contrast (WCAG AA 4.5:1 for body text), keyboard navigation with visible focus and focus-trapping modals, and screen-reader basics. No decisions or actions; an app audit was mentioned as an idea for future planning.',
    createdAt: '2026-11-19T12:40:00Z',
  },
  {
    id: 'm-sprint-24',
    title: 'Sprint 24 planning',
    meetingDate: '2026-11-18',
    transcript: clean,
    summary:
      'Planning for the help desk platform. Login rate limiting will use five attempts per minute with exponential back-off and no lockouts. Export ships as CSV only this sprint, with PDF moved to the backlog. Release v2.4 is targeted for Tuesday 1 December.',
    createdAt: '2026-11-18T09:15:00Z',
  },
]

export const runs: AnalysisRun[] = [
  { id: 'r1', meetingId: 'm-brightwater', status: 'succeeded', stage: 'done', model: 'free-model-a', error: null, createdAt: '2026-11-20T10:05:30Z' },
  { id: 'r2', meetingId: 'm-design-crit', status: 'failed', stage: 'items', model: 'free-model-a', error: 'The AI service is busy (rate limited). Your transcript is saved.', createdAt: '2026-11-26T14:30:10Z' },
  { id: 'r3', meetingId: 'm-accessibility', status: 'succeeded', stage: 'done', model: 'free-model-a', error: null, createdAt: '2026-11-19T12:40:20Z' },
  { id: 'r4', meetingId: 'm-sprint-24', status: 'succeeded', stage: 'done', model: 'free-model-a', error: null, createdAt: '2026-11-18T09:15:40Z' },
]

export const decisions: Decision[] = [
  { id: 'd1', meetingId: 'm-brightwater', text: 'Go-live moves from 1 to 8 December', quote: 'ok so tentatively go-live moves to the eighth of December, pending your CFO', tentative: true },
  { id: 'd2', meetingId: 'm-sprint-24', text: 'Rate limit logins to five attempts per minute with exponential back-off and no lockouts', quote: 'Decision: five attempts per minute, exponential back-off, no account lockouts.', tentative: false },
  { id: 'd3', meetingId: 'm-sprint-24', text: 'Export is CSV only this sprint; PDF goes to the backlog', quote: 'Then CSV only for this sprint, and PDF goes to the backlog.', tentative: false },
  { id: 'd4', meetingId: 'm-sprint-24', text: 'Target release of v2.4 on Tuesday 1 December', quote: 'We\'ll target Tuesday 1 December for v2.4.', tentative: false },
]

const item = (i: Omit<ActionItem, 'origin'>): ActionItem => ({ ...i, origin: 'ai' })

export const actionItems: ActionItem[] = [
  // Brightwater: the messy one, full of traps
  item({ id: 'a1', meetingId: 'm-brightwater', text: 'Look into invoice totals showing gross instead of net on credit notes', owner: 'Sipho', dueDate: null, duePhrase: 'early next week probably', quote: "I'll look at it. early next week probably", status: 'todo', reviewReasons: ['vague_date'] }),
  item({ id: 'a2', meetingId: 'm-brightwater', text: 'Send Peter the revised quote with the extra seats', owner: 'Lerato', dueDate: '2026-11-25', duePhrase: 'Wednesday', quote: 'actually no, Wednesday, the board meets Thursday morning', status: 'done', reviewReasons: [] }),
  item({ id: 'a3', meetingId: 'm-brightwater', text: 'Send the user list (names and emails) for the import', owner: 'Naledi', dueDate: null, duePhrase: null, quote: "Naledi on my team has that, she'll send it through", status: 'todo', reviewReasons: [] }),
  item({ id: 'a4', meetingId: 'm-brightwater', text: 'Ask Naledi to send the user list', owner: 'Peter Daniels', dueDate: '2026-11-20', duePhrase: 'today', quote: "I'll ask her today", status: 'done', reviewReasons: [] }),
  item({ id: 'a5', meetingId: 'm-brightwater', text: 'Confirm the 8 December go-live with the CFO', owner: 'Peter Daniels', dueDate: null, duePhrase: null, quote: "I'd have to check with my CFO", status: 'in_progress', reviewReasons: [] }),
  item({ id: 'a6', meetingId: 'm-brightwater', text: 'Update the onboarding doc with new screenshots', owner: null, dueDate: null, duePhrase: null, quote: 'someone should update that', status: 'todo', reviewReasons: ['no_owner'] }),

  // Sprint 24: the clean one
  item({ id: 'a7', meetingId: 'm-sprint-24', text: 'Implement login rate limiting', owner: 'Ruben Pillay', dueDate: '2026-11-23', duePhrase: 'Monday the 23rd of November', quote: 'Ruben, can you have that done by Monday the 23rd of November?', status: 'done', reviewReasons: [] }),
  item({ id: 'a8', meetingId: 'm-sprint-24', text: 'Write test cases for rate limiting', owner: 'Johan van Wyk', dueDate: '2026-11-24', duePhrase: 'Tuesday the 24th', quote: 'Johan, please write the test cases for the rate limiting by Tuesday the 24th.', status: 'done', reviewReasons: [] }),
  item({ id: 'a9', meetingId: 'm-sprint-24', text: 'Build the export endpoint for Aisha', owner: 'Ruben Pillay', dueDate: '2026-11-25', duePhrase: 'Wednesday the 25th', quote: "I'll get that to Aisha by Wednesday the 25th", status: 'done', reviewReasons: [] }),
  item({ id: 'a10', meetingId: 'm-sprint-24', text: 'Build the CSV export button and download flow', owner: 'Aisha Mohamed', dueDate: '2026-11-27', duePhrase: 'Friday 27 November', quote: 'Aisha, CSV export UI by Friday 27 November?', status: 'in_progress', reviewReasons: [] }),
  item({ id: 'a11', meetingId: 'm-sprint-24', text: 'Prepare and share the release checklist', owner: 'Johan van Wyk', dueDate: '2026-11-30', duePhrase: 'Monday 30 November', quote: "I'll prepare the release checklist and share it by Monday 30 November.", status: 'todo', reviewReasons: [] }),
  item({ id: 'a12', meetingId: 'm-sprint-24', text: 'Send the customer release notes', owner: 'Thandi Nkosi', dueDate: '2026-12-01', duePhrase: '1 December', quote: "I'll send the customer release notes on 1 December", status: 'todo', reviewReasons: [] }),
]

export const latestRun = (meetingId: string) =>
  runs.filter((r) => r.meetingId === meetingId).at(-1) ?? null

export const itemsFor = (meetingId: string) => actionItems.filter((a) => a.meetingId === meetingId)

export const decisionsFor = (meetingId: string) => decisions.filter((d) => d.meetingId === meetingId)
