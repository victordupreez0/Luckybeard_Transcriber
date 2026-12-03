// POST /delete-account
//
// Soft-deletes the caller's account: their data is kept, but they can never
// sign in or read it again. Needs the secret (service role) key to ban a
// user, which is why this runs here and not in the browser.
import { createClient } from '@supabase/supabase-js'
import { z } from 'zod'
import { corsHeaders, json } from '../_shared/http.ts'

const BAN_FOREVER = '876000h' // 100 years: Supabase bans for a duration

// The same confirmation the settings form asks for, checked here too, so a
// stray or scripted request can't delete an account without it.
const bodySchema = z.object({ confirm: z.literal('DELETE') })

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })
  if (req.method !== 'POST') return json({ error: 'Use POST' }, 405)

  // Who is asking: taken from their token, never from the request body.
  const jwt = req.headers.get('Authorization')?.replace(/^Bearer /, '') ?? ''
  const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!)
  const { data: { user } } = await admin.auth.getUser(jwt)
  if (!user) return json({ error: 'Log in again.' }, 401)

  const body = bodySchema.safeParse(await req.json().catch(() => null))
  if (!body.success) return json({ error: 'Type DELETE to confirm.' }, 400)

  // 1. Mark the profile deleted. RLS cuts off data access from this moment,
  //    even for tokens that haven't expired yet.
  const { error: markError } = await admin.from('profiles').update({ deleted_at: new Date().toISOString() }).eq('id', user.id).is('deleted_at', null)
  if (markError) return json({ error: 'Couldn’t delete the account. Try again.' }, 500)

  // 2. Ban the auth user so the password no longer signs in.
  const { error: banError } = await admin.auth.admin.updateUserById(user.id, { ban_duration: BAN_FOREVER })
  if (banError) {
    console.error('[delete-account] ban failed:', banError)
    return json({ error: 'Couldn’t finish deleting the account. Try again.' }, 500) // safe to repeat
  }

  // 3. End every session on every device.
  await admin.auth.admin.signOut(jwt, 'global')
  return json({ deleted: true })
})
