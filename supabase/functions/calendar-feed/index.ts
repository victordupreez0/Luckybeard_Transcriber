// GET /calendar-feed?token=…
//
// The live calendar feed. Google, Outlook and Apple Calendar fetch this URL
// every few hours with no Supabase login, so the secret token in the URL is
// the credential (like a private iCal link). JWT checking is switched off for
// this function in config.
import { createClient } from '@supabase/supabase-js'
import { buildCalendar, sha256Hex, type FeedTask } from '../_shared/ics.ts'

const TOKEN = /^[A-Za-z0-9_-]{43}$/ // 32 random bytes, base64url

Deno.serve(async (req) => {
  if (req.method !== 'GET') return new Response('Use GET', { status: 405 })

  const token = new URL(req.url).searchParams.get('token') ?? ''
  // Same answer for a malformed, unknown or revoked token: nothing to probe.
  const notFound = new Response('Feed not found', { status: 404 })
  if (!TOKEN.test(token)) return notFound

  // No user is signed in here, so this uses the secret key and filters by
  // the user the token belongs to, explicitly, in every query below.
  const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!)

  const { data: feed } = await admin.from('feed_tokens').select('user_id').eq('token_hash', await sha256Hex(token)).maybeSingle()
  if (!feed) return notFound

  const { data: profile } = await admin.from('profiles').select('deleted_at').eq('id', feed.user_id).single()
  if (!profile || profile.deleted_at) return notFound

  const { data: tasks, error } = await admin
    .from('tasks')
    .select('id, text, owner, due_date, session_id')
    .eq('user_id', feed.user_id)
    .neq('status', 'done')
    .not('due_date', 'is', null)
  if (error) return new Response('Feed unavailable', { status: 500 })

  const sessionIds = [...new Set(tasks.map((t) => t.session_id))]
  const { data: sessions } = await admin.from('sessions').select('id, title').eq('user_id', feed.user_id).in('id', sessionIds)
  const titles = new Map((sessions ?? []).map((s) => [s.id, s.title]))

  const events: FeedTask[] = tasks.map((t) => ({
    id: t.id, text: t.text, owner: t.owner, dueDate: t.due_date, sessionTitle: titles.get(t.session_id) ?? 'a session',
  }))

  return new Response(buildCalendar(events), {
    headers: { 'Content-Type': 'text/calendar; charset=utf-8', 'Cache-Control': 'private, max-age=300' },
  })
})
