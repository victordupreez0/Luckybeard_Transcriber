// Shared shapes for the whole app. The prototype fills these with mock data;
// later slices fill them from Supabase, so the screens don't change.
// (DB columns will be snake_case; they get mapped to these camelCase types.)

export type RunStatus = 'pending' | 'running' | 'succeeded' | 'failed'

// Real stages of an analysis run, shown as progress instead of streaming.
export type RunStage = 'saved' | 'reading' | 'decisions' | 'items' | 'checking' | 'done'

export type TaskStatus = 'todo' | 'in_progress' | 'done'

// What kind of conversation a session was. A tag only: every kind goes
// through the same analysis.
export type SessionKind = 'meeting' | 'call' | 'interview' | 'talk' | 'other'

// Why a task needs a human to look at it. Set by code checks, not by the AI.
export type ReviewReason =
  | 'no_owner'
  | 'owner_not_in_transcript'
  | 'vague_date'
  | 'quote_not_found'

// A user of the app. Task owners are plain names from the transcript and
// don't have to be users.
export interface User {
  id: string
  name: string
  email: string
}

export interface Session {
  id: string
  title: string
  kind: SessionKind
  sessionDate: string // ISO date, e.g. "2026-11-20"
  transcript: string
  summary: string | null // null until an analysis has succeeded
  createdAt: string
  userId: string // the only person who can see it
}

export interface AnalysisRun {
  id: string
  sessionId: string
  status: RunStatus
  stage: RunStage
  model: string
  error: string | null
  startedAt: string
}

export interface Decision {
  id: string
  sessionId: string
  text: string
  quote: string
  tentative: boolean
}

export interface Task {
  id: string
  sessionId: string
  text: string
  owner: string | null
  dueDate: string | null // resolved by code from duePhrase + session date
  duePhrase: string | null // the words actually said, e.g. "Wednesday"
  quote: string | null // null only for tasks a user added by hand
  status: TaskStatus
  reviewReasons: ReviewReason[] // empty = nothing to review
  origin: 'ai' | 'manual'
}
