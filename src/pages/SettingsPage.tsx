import { useEffect, useState, type FormEvent } from 'react'
import { FunctionsHttpError } from '@supabase/supabase-js'
import { useNavigate } from 'react-router'
import { Dialog } from '../components/Dialog'
import { Icon } from '../components/Icon'
import { Avatar } from '../components/People'
import { sha256Hex } from '../../supabase/functions/_shared/ics.ts'
import { useMe } from '../lib/auth'
import { formatDate } from '../lib/format'
import { supabase } from '../lib/supabase'

export function SettingsPage() {
  const me = useMe()
  const [signingOut, setSigningOut] = useState(false)

  // Signing out clears the session; the route guard then shows the login screen.
  async function logOut() {
    setSigningOut(true)
    await supabase.auth.signOut()
  }

  return (
    <div className="mx-auto max-w-3xl animate-rise space-y-6">
      <h1 className="text-2xl sm:text-3xl">Settings</h1>

      <section className="card flex flex-wrap items-center gap-4 p-6" aria-label="Profile">
        <Avatar name={me.name} size="size-11 text-sm" />
        <div className="min-w-0 flex-1">
          <p className="font-semibold">{me.name}</p>
          <p className="text-ink-soft">{me.email}</p>
        </div>
        <button type="button" onClick={logOut} aria-busy={signingOut} className="btn btn-secondary"><Icon name="logout" />{signingOut ? 'Logging out…' : 'Log out'}</button>
      </section>

      <CalendarFeed />
      <DeleteAccount />
    </div>
  )
}


// A random 32-byte token, as URL-safe text (43 characters).
function newToken() {
  const bytes = crypto.getRandomValues(new Uint8Array(32))
  return btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

function CalendarFeed() {
  const me = useMe()
  const [status, setStatus] = useState<'loading' | 'none' | 'active' | 'error'>('loading')
  const [createdAt, setCreatedAt] = useState<string | null>(null)
  const [url, setUrl] = useState<string | null>(null) // only known right after creating it
  const [busy, setBusy] = useState(false)
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    supabase.from('feed_tokens').select('created_at').maybeSingle().then(({ data, error }) => {
      if (error) return setStatus('error')
      setCreatedAt(data?.created_at ?? null)
      setStatus(data ? 'active' : 'none')
    })
  }, [])

  // The token goes into the link; only its hash goes into the database.
  // A new link replaces the old one, which stops working.
  async function create() {
    setBusy(true)
    const token = newToken()
    const now = new Date().toISOString()
    const { error } = await supabase.from('feed_tokens').upsert({ user_id: me.id, token_hash: await sha256Hex(token), created_at: now })
    setBusy(false)
    if (error) return setStatus('error')
    setUrl(`${import.meta.env.VITE_SUPABASE_URL}/functions/v1/calendar-feed?token=${token}`)
    setCreatedAt(now)
    setStatus('active')
  }

  async function revoke() {
    setBusy(true)
    const { error } = await supabase.from('feed_tokens').delete().eq('user_id', me.id)
    setBusy(false)
    if (error) return setStatus('error')
    setUrl(null)
    setStatus('none')
  }

  async function copy() {
    if (!url) return
    await navigator.clipboard.writeText(url)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  return (
    <section className="card p-6" aria-labelledby="feed-heading">
      <div className="flex items-start gap-4">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-paper-deep"><Icon name="calendar" className="size-5" /></span>
        <div className="min-w-0 flex-1">
          <h2 id="feed-heading" className="text-base">Calendar feed</h2>
          <p className="mt-1 text-sm text-ink-soft">
            Subscribe to your tasks’ due dates in Google Calendar, Outlook or Apple Calendar. It updates as you edit tasks.
          </p>

          {status === 'loading' && <p className="mt-5 text-sm text-ink-faint" role="status">Checking for a feed link…</p>}
          {status === 'error' && <p className="mt-5 text-sm text-flag" role="alert">Couldn’t reach the server. Refresh and try again.</p>}

          {status === 'active' && url && (
            <div className="mt-5 space-y-3">
              <div className="flex gap-2">
                <label htmlFor="feed-url" className="sr-only">Feed address</label>
                <input id="feed-url" readOnly value={url} onFocus={(e) => e.target.select()} className="input font-mono text-xs" />
                <button type="button" onClick={copy} className="btn btn-secondary"><Icon name={copied ? 'check' : 'copy'} />{copied ? 'Copied' : 'Copy'}</button>
              </div>
              <p className="text-sm text-ink-soft">
                Treat it like a password: anyone with this address can see your due tasks. Only a hash is stored,
                so it can’t be shown again once you leave this page.
              </p>
            </div>
          )}

          {status === 'active' && !url && createdAt && (
            <p className="mt-5 text-sm text-ink-soft">
              A feed link is active, created {formatDate(createdAt)}. It can’t be shown again: replace it to get a new one.
            </p>
          )}

          {status === 'active' && (
            <div className="mt-3 flex flex-wrap gap-4">
              {!url && <button type="button" onClick={create} disabled={busy} className="btn btn-secondary"><Icon name="refresh" />Replace link</button>}
              <button type="button" onClick={revoke} disabled={busy} className="btn px-0 text-flag hover:underline">Revoke this link</button>
            </div>
          )}

          {status === 'none' && (
            <button type="button" onClick={create} disabled={busy} aria-busy={busy} className="btn btn-primary mt-5"><Icon name="plus" />{busy ? 'Creating…' : 'Create feed link'}</button>
          )}
        </div>
      </div>
    </section>
  )
}

function DeleteAccount() {
  const navigate = useNavigate()
  const [open, setOpen] = useState(false)
  const [confirm, setConfirm] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [deleting, setDeleting] = useState(false)

  async function onSubmit(event: FormEvent) {
    event.preventDefault()
    if (deleting) return
    if (confirm.trim() !== 'DELETE') return setError('Type DELETE to confirm')
    setDeleting(true)
    // The server checks the confirmation again; the form check is only for quick feedback.
    const { error } = await supabase.functions.invoke('delete-account', { method: 'POST', body: { confirm: confirm.trim() } })
    if (error) {
      setDeleting(false)
      const body = error instanceof FunctionsHttpError ? await error.context.json().catch(() => null) : null
      return setError(typeof body?.error === 'string' ? body.error : 'Couldn’t delete your account. Check your connection and try again.')
    }
    // The server has already ended every session; this clears the local copy.
    await supabase.auth.signOut({ scope: 'local' })
    navigate('/login?deleted', { replace: true })
  }

  return (
    <section className="card border-flag/25 p-6" aria-labelledby="delete-heading">
      <h2 id="delete-heading" className="text-base">Delete account</h2>
      <p className="mt-1 text-sm text-ink-soft">You’ll be signed out and won’t be able to log in again.</p>
      <button type="button" onClick={() => setOpen(true)} className="btn btn-danger mt-5"><Icon name="trash" />Delete account</button>

      <Dialog open={open} onClose={() => { setOpen(false); setConfirm(''); setError(null) }} title="Delete your account?" description="Your account is deactivated straight away. Your data is kept but nobody can sign in to it.">
        <form onSubmit={onSubmit} noValidate className="space-y-4">
          <div>
            <label htmlFor="confirm-delete" className="label">Type DELETE to confirm</label>
            <input
              id="confirm-delete"
              value={confirm}
              onChange={(e) => { setConfirm(e.target.value); setError(null) }}
              autoComplete="off"
              aria-invalid={!!error}
              aria-describedby={error ? 'confirm-delete-error' : undefined}
              className="input"
            />
            {error && <p id="confirm-delete-error" role="alert" className="mt-1.5 text-sm text-flag">{error}</p>}
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setOpen(false)} className="btn btn-ghost">Cancel</button>
            <button type="submit" aria-busy={deleting} className="btn btn-danger">{deleting ? 'Deleting…' : 'Delete my account'}</button>
          </div>
        </form>
      </Dialog>
    </section>
  )
}
