import { Link, Outlet } from 'react-router'
import { useMe } from '../lib/auth'
import { Icon } from './Icon'
import { Logo } from './Logo'
import { Avatar } from './People'

export function AppShell() {
  const me = useMe()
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

      <main id="main" className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-12">
        <Outlet />
      </main>
    </div>
  )
}
