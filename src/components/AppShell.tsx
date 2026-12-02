import { Link, Outlet } from 'react-router'
import { useMe } from '../lib/auth'
import { dismissNotice, load, useStore } from '../lib/store'
import { Icon, Spinner } from './Icon'
import { Logo } from './Logo'
import { Avatar } from './People'

export function AppShell() {
  const me = useMe()
  const { status, notice } = useStore()

  return (
    <div className="min-h-screen">
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:top-4 focus:left-4 focus:z-50 focus:rounded-lg focus:bg-card focus:px-3 focus:py-2">
        Skip to content
      </a>

      <header className="sticky top-0 z-20 border-b border-rule/70 bg-paper/75 backdrop-blur-xl">
        <div className="mx-auto flex max-w-6xl items-center gap-3 px-4 py-3 sm:px-6">
          <Link to="/" aria-label="Verbatim home" className="rounded-lg">
            <Logo />
          </Link>
          <span className="flex-1" />
          <Link to="/sessions/new" className="btn btn-primary">
            <Icon name="plus" />
            New session
          </Link>
          <Link to="/settings" aria-label="Account settings" className="rounded-full transition hover:ring-4 hover:ring-paper-deep">
            <Avatar name={me.name} size="size-9" />
          </Link>
        </div>
      </header>

      {notice && (
        <div role="alert" className="mx-auto mt-4 flex max-w-6xl items-start gap-3 px-4 sm:px-6">
          <p className="flex flex-1 items-center gap-2 rounded-xl border border-flag/30 bg-card px-4 py-3 text-sm text-flag shadow-sm">
            <Icon name="alert" className="size-4 shrink-0" />
            <span className="flex-1">{notice}</span>
            <button type="button" onClick={dismissNotice} aria-label="Dismiss" className="btn-icon -my-1 text-ink-soft"><Icon name="x" /></button>
          </p>
        </div>
      )}

      <main id="main" className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-12">
        {status === 'ready' ? <Outlet /> : status === 'error' ? <LoadError /> : (
          <p role="status" className="flex items-center justify-center gap-2.5 py-24 text-ink-soft">
            <Spinner className="size-4" />Loading your sessions…
          </p>
        )}
      </main>
    </div>
  )
}

function LoadError() {
  return (
    <section role="alert" className="card mx-auto max-w-xl px-8 py-14 text-center">
      <span className="mx-auto flex size-12 items-center justify-center rounded-full bg-flag/10 text-flag"><Icon name="alert" className="size-5" /></span>
      <h1 className="mt-4 text-xl">Couldn’t load your sessions</h1>
      <p className="mt-2 text-ink-soft">Check your connection and try again. Nothing you saved has been lost.</p>
      <button type="button" onClick={() => void load()} className="btn btn-primary mt-6"><Icon name="refresh" />Try again</button>
    </section>
  )
}
