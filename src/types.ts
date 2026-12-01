// Shared shapes for the whole app. The prototype fills these with mock data;
// later slices fill them from Supabase, so the screens don't change.
// (DB columns will be snake_case; they get mapped to these camelCase types.)

export type RunStatus = 'pending' | 'running' | 'succeeded' | 'failed'

// Real stages of an analysis run, shown as progress instead of streaming.
export type RunStage = 'saved' | 'reading' | 'decisions' | 'items' | 'checking' | 'done'

export type ItemStatus = 'todo' | 'in_progress' | 'done'

// Why an item needs a human to look at it. Set by code checks, not by the AI.
export type ReviewReason =
  | 'no_owner'
  | 'owner_not_in_transcript'
  | 'vague_date'
  | 'quote_not_found'

export interface Meeting {
  id: string
  title: string
  meetingDate: string // ISO date, e.g. "2026-11-20"
  transcript: string
  summary: string | null // null until an analysis has succeeded
  createdAt: string
}

export interface AnalysisRun {
  id: string
  meetingId: string
  status: RunStatus
  stage: RunStage
  model: string
  error: string | null
  createdAt: string
}

export interface Decision {
  id: string
  meetingId: string
  text: string
  quote: string
  tentative: boolean
}

export interface ActionItem {
  id: string
  meetingId: string
  text: string
  owner: string | null
  dueDate: string | null // resolved by code from duePhrase + meeting date
  duePhrase: string | null // the words actually said, e.g. "Wednesday"
  quote: string | null // null only for items a user added by hand
  status: ItemStatus
  reviewReasons: ReviewReason[] // empty = nothing to review
  origin: 'ai' | 'manual'
}
