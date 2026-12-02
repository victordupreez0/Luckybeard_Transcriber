// In-memory stand-in for the database while the screens are designed.
// Each exported function maps to one Supabase call later, so pages keep
// calling the same names when the real backend arrives.
import { useSyncExternalStore } from 'react'
import type { NewSessionInput } from '../lib/schemas'
import type { AnalysisRun, Decision, Session, Task } from '../types'
import * as seed from './data'

interface State {
  sessions: Session[]
  runs: AnalysisRun[]
  decisions: Decision[]
  tasks: Task[]
  feedToken: string | null
}

const analysed = (id: string) => seed.runs.filter((r) => r.sessionId === id).at(-1)?.status === 'succeeded'

// Sessions whose last run failed start without results. Sessions with no
// run at all are answer keys only and start hidden.
let state: State = {
  sessions: seed.sessions
    .filter((s) => seed.runs.some((r) => r.sessionId === s.id))
    .map((s) => (analysed(s.id) ? s : { ...s, summary: null })),
  runs: seed.runs,
  decisions: seed.decisions.filter((d) => analysed(d.sessionId)),
  tasks: seed.tasks.filter((t) => analysed(t.sessionId)),
  feedToken: null,
}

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
export const me = seed.me

export const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms))
const uid = () => crypto.randomUUID()
const normalise = (text: string) => text.replace(/\r\n/g, '\n').trim()

// Sessions

export async function createSession(input: NewSessionInput) {
  await wait(500)
  const session: Session = {
    id: uid(),
    ...input,
    summary: null,
    createdAt: new Date().toISOString(),
    userId: me.id,
  }
  set((s) => ({ sessions: [...s.sessions, session] }))
  void analyse(session.id) // saved first, analysed second
  return session
}

export const updateSession = (id: string, patch: Partial<Pick<Session, 'title' | 'summary'>>) =>
  set((s) => ({ sessions: s.sessions.map((x) => (x.id === id ? { ...x, ...patch } : x)) }))

// Analysis: walks through the real stages. A transcript that matches a
// sample gets that sample's hand-labelled result; anything else fails, which
// also shows the failure and Retry states.

const STEP_MS = 1600

export async function analyse(sessionId: string) {
  const session = state.sessions.find((s) => s.id === sessionId)
  if (!session) return

  const runId = uid()
  const patchRun = (patch: Partial<AnalysisRun>) =>
    set((s) => ({ runs: s.runs.map((r) => (r.id === runId ? { ...r, ...patch } : r)) }))
  set((s) => ({
    runs: [...s.runs, { id: runId, sessionId, status: 'running', stage: 'saved', model: 'free-model', error: null, startedAt: new Date().toISOString() }],
  }))

  const answer = seed.sessions.find((s) => normalise(s.transcript) === normalise(session.transcript))
  for (const stage of ['reading', 'decisions', 'items', 'checking'] as const) {
    await wait(STEP_MS)
    patchRun({ stage })
    if (stage === 'decisions' && !answer) {
      await wait(STEP_MS)
      return patchRun({ status: 'failed', error: 'No AI is connected yet, so only the sample transcripts can be analysed.' })
    }
  }
  await wait(STEP_MS)
  if (!answer) return

  set((s) => ({
    sessions: s.sessions.map((x) => (x.id === sessionId ? { ...x, summary: answer.summary } : x)),
    decisions: [
      ...s.decisions.filter((d) => d.sessionId !== sessionId),
      ...seed.decisions.filter((d) => d.sessionId === answer.id).map((d) => ({ ...d, id: uid(), sessionId })),
    ],
    tasks: [
      ...s.tasks.filter((t) => t.sessionId !== sessionId),
      ...seed.tasks.filter((t) => t.sessionId === answer.id).map((t) => ({ ...t, id: uid(), sessionId, status: 'todo' as const })),
    ],
  }))
  patchRun({ status: 'succeeded', stage: 'done' })
}

// Decisions

export const updateDecision = (id: string, patch: Partial<Pick<Decision, 'text' | 'tentative'>>) =>
  set((s) => ({ decisions: s.decisions.map((d) => (d.id === id ? { ...d, ...patch } : d)) }))

export const deleteDecision = (id: string) => set((s) => ({ decisions: s.decisions.filter((d) => d.id !== id) }))

// Tasks

export type TaskFields = Pick<Task, 'text' | 'owner' | 'dueDate' | 'status'>

export const addTask = (sessionId: string, fields: TaskFields) =>
  set((s) => ({
    tasks: [...s.tasks, { id: uid(), sessionId, ...fields, duePhrase: null, quote: null, reviewReasons: [], origin: 'manual' }],
  }))

export const updateTask = (id: string, patch: Partial<Omit<Task, 'id' | 'sessionId'>>) =>
  set((s) => ({ tasks: s.tasks.map((t) => (t.id === id ? { ...t, ...patch } : t)) }))

export const deleteTask = (id: string) => set((s) => ({ tasks: s.tasks.filter((t) => t.id !== id) }))


// Calendar feed

export function createFeed() {
  const token = uid().replaceAll('-', '')
  set(() => ({ feedToken: token }))
  return token
}

export const revokeFeed = () => set(() => ({ feedToken: null }))
