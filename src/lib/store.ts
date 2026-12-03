// The signed-in user's data, loaded from Supabase and kept in one place.
//
// Pages read it with useStore() and change it with the functions below.
// Edits show at once and are undone, with a notice, if the database refuses
// them. Every query runs as the user, so RLS decides what comes back.
import { useSyncExternalStore } from 'react'
import { FunctionsHttpError } from '@supabase/supabase-js'
import type { AnalysisRun, Decision, ReviewReason, RunStage, RunStatus, Session, SessionKind, Task, TaskStatus } from '../types'
import type { NewSessionInput } from './schemas'
import { supabase } from './supabase'

interface State {
  status: 'idle' | 'loading' | 'ready' | 'error'
  userId: string | null
  sessions: Session[]
  runs: AnalysisRun[]
  decisions: Decision[]
  tasks: Task[]
  notice: string | null // the last thing that went wrong, shown until dismissed
}

const signedOut: Omit<State, 'userId'> = { status: 'idle', sessions: [], runs: [], decisions: [], tasks: [], notice: null }
let state: State = { ...signedOut, userId: null }

const listeners = new Set<() => void>()
const subscribe = (listener: () => void) => {
  listeners.add(listener)
  return () => { listeners.delete(listener) }
}
function set(change: (s: State) => Partial<State>) {
  state = { ...state, ...change(state) }
  listeners.forEach((l) => l())
}

export const useStore = () => useSyncExternalStore(subscribe, () => state)
export const dismissNotice = () => set(() => ({ notice: null }))
const notify = (notice: string) => set(() => ({ notice }))

// A new user (or none) means a fresh, empty store. Supabase advises against
// calling it from inside this callback, hence the setTimeout.
supabase.auth.onAuthStateChange((_event, session) => {
  const userId = session?.user.id ?? null
  if (userId === state.userId) return
  state = { ...signedOut, userId }
  listeners.forEach((l) => l())
  if (userId) setTimeout(() => void load(), 0)
})

// Rows as Postgres returns them (snake_case), mapped to the app's types.

interface SessionRow { id: string; user_id: string; title: string; kind: SessionKind; session_date: string; transcript: string; summary: string | null; created_at: string }
interface RunRow { id: string; session_id: string; status: RunStatus; stage: RunStage; model: string | null; error: string | null; started_at: string }
interface DecisionRow { id: string; session_id: string; text: string; quote: string; tentative: boolean }
interface TaskRow { id: string; session_id: string; text: string; owner: string | null; due_date: string | null; due_phrase: string | null; quote: string | null; status: TaskStatus; review_reasons: ReviewReason[]; origin: 'ai' | 'manual' }

const toSession = (r: SessionRow): Session => ({
  id: r.id, userId: r.user_id, title: r.title, kind: r.kind, sessionDate: r.session_date,
  transcript: r.transcript, summary: r.summary, createdAt: r.created_at,
})

// The server marks a cut-off run as failed on the next attempt; until then,
// the browser treats a run that has been "running" this long as stopped.
const STALE_AFTER_MS = 3 * 60_000
const toRun = (r: RunRow): AnalysisRun => {
  const stale = r.status === 'running' && Date.now() - Date.parse(r.started_at) > STALE_AFTER_MS
  return {
    id: r.id, sessionId: r.session_id, stage: r.stage, model: r.model ?? '', startedAt: r.started_at,
    status: stale ? 'failed' : r.status,
    error: stale ? 'The analysis didn’t finish.' : r.error,
  }
}

const toDecision = (r: DecisionRow): Decision => ({ id: r.id, sessionId: r.session_id, text: r.text, quote: r.quote, tentative: r.tentative })

const toTask = (r: TaskRow): Task => ({
  id: r.id, sessionId: r.session_id, text: r.text, owner: r.owner, dueDate: r.due_date, duePhrase: r.due_phrase,
  quote: r.quote, status: r.status, reviewReasons: r.review_reasons, origin: r.origin,
})

// Loading

// ponytail: loads all of a user's rows, transcripts included. Fine for
// dozens of sessions; paginate the list and fetch transcripts per page beyond that.
export async function load() {
  const userId = state.userId
  set(() => ({ status: 'loading' }))
  const [sessions, runs, decisions, tasks] = await Promise.all([
    supabase.from('sessions').select('*'),
    supabase.from('analysis_runs').select('*').order('started_at'),
    supabase.from('decisions').select('*').order('created_at'),
    supabase.from('tasks').select('*').order('created_at'),
  ])
  if (state.userId !== userId) return // signed out or switched user meanwhile

  const error = sessions.error ?? runs.error ?? decisions.error ?? tasks.error
  if (error) {
    console.error('[store] load failed:', error) // the database's own reason, for debugging
    return set(() => ({ status: 'error' }))
  }
  set(() => ({
    status: 'ready',
    sessions: (sessions.data as SessionRow[]).map(toSession),
    runs: (runs.data as RunRow[]).map(toRun),
    decisions: (decisions.data as DecisionRow[]).map(toDecision),
    tasks: (tasks.data as TaskRow[]).map(toTask),
  }))
  state.runs.filter((r) => r.status === 'running').forEach((r) => void watch(r.id))
}

// After an analysis finishes: fetch the summary, decisions and tasks it saved.
async function reloadSession(sessionId: string) {
  const [session, decisions, tasks] = await Promise.all([
    supabase.from('sessions').select('*').eq('id', sessionId).single(),
    supabase.from('decisions').select('*').eq('session_id', sessionId).order('created_at'),
    supabase.from('tasks').select('*').eq('session_id', sessionId).order('created_at'),
  ])
  if (session.error || decisions.error || tasks.error) return notify('The analysis finished, but the results didn’t load. Refresh the page.')
  set((s) => ({
    sessions: s.sessions.map((x) => (x.id === sessionId ? toSession(session.data as SessionRow) : x)),
    decisions: [...s.decisions.filter((d) => d.sessionId !== sessionId), ...(decisions.data as DecisionRow[]).map(toDecision)],
    tasks: [...s.tasks.filter((t) => t.sessionId !== sessionId), ...(tasks.data as TaskRow[]).map(toTask)],
  }))
}

// Sessions

export async function createSession(input: NewSessionInput) {
  const { data, error } = await supabase
    .from('sessions')
    .insert({ title: input.title, kind: input.kind, session_date: input.sessionDate, transcript: input.transcript })
    .select()
    .single()
  if (error) throw new Error('Couldn’t save the session. Check your connection and try again.')
  const session = toSession(data as SessionRow)
  set((s) => ({ sessions: [session, ...s.sessions] }))
  void analyse(session.id) // saved first, analysed second
  return session
}

export const updateSession = (id: string, patch: Partial<Pick<Session, 'title' | 'summary'>>) =>
  optimistic(
    (s) => ({ sessions: s.sessions.map((x) => (x.id === id ? { ...x, ...patch } : x)) }),
    () => supabase.from('sessions').update(patch).eq('id', id),
    'Couldn’t save the summary.',
  )

// Analysis

const starting = new Set<string>()

export async function analyse(sessionId: string) {
  const busy = state.runs.some((r) => r.sessionId === sessionId && r.status === 'running')
  if (busy || starting.has(sessionId)) return // no double start
  starting.add(sessionId)

  // Show progress at once; the real run replaces this when the server answers.
  const placeholder: AnalysisRun = {
    id: `starting-${sessionId}`, sessionId, status: 'running', stage: 'saved', model: '', error: null, startedAt: new Date().toISOString(),
  }
  set((s) => ({ runs: [...s.runs, placeholder] }))

  const { data, error } = await supabase.functions.invoke<{ run_id: string }>('analyze', { body: { session_id: sessionId } })
  starting.delete(sessionId)
  set((s) => ({ runs: s.runs.filter((r) => r.id !== placeholder.id) }))

  if (error || !data) return notify(await functionErrorMessage(error))
  set((s) => ({ runs: [...s.runs, { ...placeholder, id: data.run_id, stage: 'reading' }] }))
  void watch(data.run_id)
}

async function functionErrorMessage(error: unknown) {
  if (error instanceof FunctionsHttpError) {
    const body = await error.context.json().catch(() => null)
    if (typeof body?.error === 'string') return body.error
  }
  return 'Couldn’t start the analysis. Check your connection and try again. Your transcript is saved.'
}

// Follows a run's stage until it finishes.
// ponytail: polls every 1.5 s; Supabase Realtime would push instead.
const watching = new Set<string>()

async function watch(runId: string) {
  if (watching.has(runId)) return
  watching.add(runId)
  try {
    for (;;) {
      await new Promise((resolve) => setTimeout(resolve, 1500))
      if (!state.runs.some((r) => r.id === runId)) return // signed out
      const { data, error } = await supabase.from('analysis_runs').select('*').eq('id', runId).maybeSingle()
      if (error) continue // a network blip: try again next tick
      if (!data) return
      const run = toRun(data as RunRow)
      set((s) => ({ runs: s.runs.map((r) => (r.id === runId ? run : r)) }))
      if (run.status === 'succeeded') return void (await reloadSession(run.sessionId))
      if (run.status !== 'running') return
    }
  } finally {
    watching.delete(runId)
  }
}

// Decisions

export const updateDecision = (id: string, patch: Partial<Pick<Decision, 'text' | 'tentative'>>) =>
  optimistic(
    (s) => ({ decisions: s.decisions.map((d) => (d.id === id ? { ...d, ...patch } : d)) }),
    () => supabase.from('decisions').update(patch).eq('id', id),
    'Couldn’t save the decision.',
  )

export const deleteDecision = (id: string) =>
  optimistic(
    (s) => ({ decisions: s.decisions.filter((d) => d.id !== id) }),
    () => supabase.from('decisions').delete().eq('id', id),
    'Couldn’t delete the decision.',
  )

// Tasks

export type TaskFields = Pick<Task, 'text' | 'owner' | 'dueDate' | 'status'>

export function addTask(sessionId: string, fields: TaskFields) {
  const task: Task = { id: crypto.randomUUID(), sessionId, ...fields, duePhrase: null, quote: null, reviewReasons: [], origin: 'manual' }
  return optimistic(
    (s) => ({ tasks: [...s.tasks, task] }),
    () => supabase.from('tasks').insert({ id: task.id, session_id: sessionId, text: task.text, owner: task.owner, due_date: task.dueDate, status: task.status }),
    'Couldn’t add the task.',
  )
}

export function updateTask(id: string, patch: Partial<Pick<Task, 'text' | 'owner' | 'dueDate' | 'status' | 'reviewReasons'>>) {
  const row = {
    ...('text' in patch && { text: patch.text }),
    ...('owner' in patch && { owner: patch.owner }),
    ...('dueDate' in patch && { due_date: patch.dueDate }),
    ...('status' in patch && { status: patch.status }),
    ...('reviewReasons' in patch && { review_reasons: patch.reviewReasons }),
  }
  return optimistic(
    (s) => ({ tasks: s.tasks.map((t) => (t.id === id ? { ...t, ...patch } : t)) }),
    () => supabase.from('tasks').update(row).eq('id', id),
    'Couldn’t save the task.',
  )
}

export const deleteTask = (id: string) =>
  optimistic(
    (s) => ({ tasks: s.tasks.filter((t) => t.id !== id) }),
    () => supabase.from('tasks').delete().eq('id', id),
    'Couldn’t delete the task.',
  )

// Shows a change straight away, then undoes it if the database says no.
// ponytail: the undo restores the lists as they were, which also drops any
// other edit made in that half second; per-row undo if that ever matters.
async function optimistic(change: (s: State) => Partial<State>, request: () => PromiseLike<{ error: unknown }>, failure: string) {
  const before = state
  set(change)
  const { error } = await request()
  if (error) set(() => ({ sessions: before.sessions, decisions: before.decisions, tasks: before.tasks, notice: `${failure} Your change was undone.` }))
}
