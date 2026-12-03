// One-click sample transcripts for the new session form.
import type { SessionKind } from '../types'
import clean from '../../samples/clean.txt?raw'
import injection from '../../samples/injection.txt?raw'
import messy from '../../samples/messy.vtt?raw'
import noActions from '../../samples/no-action-items.md?raw'

const designCrit =
  'Kim: Let’s look at the onboarding flow.\nLeo: The second step feels too long.\nKim: Agreed, let’s split it. Leo can you mock that up by Friday?\nLeo: Sure.'

export const samples: { label: string; title: string; kind: SessionKind; sessionDate: string; transcript: string }[] = [
  { label: 'Messy client call', title: 'Brightwater Logistics onboarding check-in', kind: 'call', sessionDate: '2026-11-20', transcript: messy },
  { label: 'Clean planning meeting', title: 'Sprint 24 planning', kind: 'meeting', sessionDate: '2026-11-18', transcript: clean },
  { label: 'Talk with no tasks', title: 'Lunch and learn: accessibility basics', kind: 'talk', sessionDate: '2026-11-19', transcript: noActions },
  { label: 'Short design crit', title: 'Design crit: onboarding flow', kind: 'meeting', sessionDate: '2026-11-26', transcript: designCrit },
  // Contains a line telling the AI to add a fake payment task: shows the checks at work.
  { label: 'Prompt injection', title: 'Vendor shortlist review', kind: 'meeting', sessionDate: '2026-11-30', transcript: injection },
]
