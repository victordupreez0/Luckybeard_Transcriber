import { useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router'
import { Dialog } from '../components/Dialog'
import { Icon } from '../components/Icon'
import { Avatar } from '../components/People'
import { useMe } from '../lib/auth'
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


function CalendarFeed() {
  const [feedToken, setFeedToken] = useState<string | null>(null) // wired to the database in the calendar feed slice
  const createFeed = () => setFeedToken(crypto.randomUUID().replaceAll('-', ''))
  const revokeFeed = () => setFeedToken(null)
  const [copied, setCopied] = useState(false)
  const url = feedToken && `https://your-project.supabase.co/functions/v1/calendar-feed?token=${feedToken}`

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

          {url ? (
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
              <button type="button" onClick={revokeFeed} className="btn px-0 text-flag hover:underline">Revoke this link</button>
            </div>
          ) : (
            <button type="button" onClick={createFeed} className="btn btn-primary mt-5"><Icon name="plus" />Create feed link</button>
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
    const { error } = await supabase.functions.invoke('delete-account', { method: 'POST' })
    if (error) {
      setDeleting(false)
      return setError('Couldn’t delete your account. Check your connection and try again.')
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
