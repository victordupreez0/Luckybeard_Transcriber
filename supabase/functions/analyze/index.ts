// POST /analyze { session_id }
//
// Starts an analysis of a saved session and answers straight away with the
// run id. The work carries on in the background; the browser follows the
// run's stage in the database. The transcript was saved before this was
// called, so whatever happens here, it can't be lost.
import { createClient } from '@supabase/supabase-js'
import { z } from 'zod'
import { AiError, DEFAULT_MODELS, analyseTranscript } from '../_shared/ai.ts'
import { corsHeaders, json } from '../_shared/http.ts'

declare const EdgeRuntime: { waitUntil(promise: Promise<unknown>): void }

const STALE_AFTER_MS = 3 * 60_000 // a run still "running" after this was cut off
const bodySchema = z.object({ session_id: z.uuid() })

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })
  if (req.method !== 'POST') return json({ error: 'Use POST' }, 405)

  // A client that acts as the signed-in user, with their own token. Every
  // query below goes through RLS, so this function can only ever load the
  // caller's own transcript: no other user's data can reach the AI.
  const supabase = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_ANON_KEY')!, {
    global: { headers: { Authorization: req.headers.get('Authorization') ?? '' } },
  })
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return json({ error: 'Log in again.' }, 401)

  const body = bodySchema.safeParse(await req.json().catch(() => null))
  if (!body.success) return json({ error: 'session_id must be a uuid.' }, 400)
  const sessionId = body.data.session_id

  const { data: session } = await supabase.from('sessions').select('transcript, session_date').eq('id', sessionId).maybeSingle()
  if (!session) return json({ error: 'Session not found.' }, 404) // also what another user's id looks like

  const { count } = await supabase.from('analysis_runs').select('id', { count: 'exact', head: true }).eq('session_id', sessionId).eq('status', 'succeeded')
  if (count) return json({ error: 'This session has already been analysed.' }, 409)

  // A run cut off mid-way (function timeout, deploy) would block retries forever.
  await supabase
    .from('analysis_runs')
    .update({ status: 'failed', error: 'The analysis was cut off before it finished.', finished_at: new Date().toISOString() })
    .eq('session_id', sessionId)
    .eq('status', 'running')
    .lt('started_at', new Date(Date.now() - STALE_AFTER_MS).toISOString())

  const models = Deno.env.get('OPENROUTER_MODELS')?.split(',').map((m) => m.trim()).filter(Boolean) ?? DEFAULT_MODELS
  const { data: run, error } = await supabase
    .from('analysis_runs')
    .insert({ session_id: sessionId, stage: 'reading', model: models.join(', ').slice(0, 200) })
    .select('id')
    .single()
  // The unique index allows one running analysis per session: a double click lands here.
  if (error?.code === '23505') return json({ error: 'This session is already being analysed.' }, 409)
  if (error) return json({ error: 'Couldn’t start the analysis.' }, 500)

  const setRun = (patch: Record<string, unknown>) => supabase.from('analysis_runs').update(patch).eq('id', run.id)

  async function work() {
    try {
      const apiKey = Deno.env.get('OPENROUTER_API_KEY')
      if (!apiKey) throw new AiError('config', 'OPENROUTER_API_KEY is not set')

      const result = await analyseTranscript(
        { transcript: session!.transcript, sessionDate: session!.session_date },
        { apiKey, models, onStage: (stage) => setRun({ stage }) },
      )
      await setRun({ model: result.models.join(', ').slice(0, 200) })

      // Summary, decisions, tasks and the run's success, all or nothing.
      const { error } = await supabase.rpc('save_analysis', {
        p_run_id: run!.id,
        p_summary: result.summary,
        p_decisions: result.decisions,
        p_tasks: result.tasks,
      })
      if (error) throw new Error(`save_analysis: ${error.message}`)
    } catch (error) {
      console.error(`[analyze] run ${run!.id} failed:`, error)
      const message = error instanceof AiError ? error.userMessage : 'Something went wrong while saving the results.'
      await setRun({ status: 'failed', error: message, finished_at: new Date().toISOString() })
    }
  }

  EdgeRuntime.waitUntil(work())
  return json({ run_id: run.id }, 202)
})
