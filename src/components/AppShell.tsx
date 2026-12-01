import { Link, NavLink, Outlet } from 'react-router'
import { Logo } from './Logo'

const navLink = ({ isActive }: { isActive: boolean }) =>
  `pb-1 border-b-2 transition-colors ${
    isActive ? 'border-margin text-ink' : 'border-transparent text-ink-soft hover:text-ink'
  }`

export function AppShell() {
  return (
    <div className="min-h-screen">
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:bg-card focus:px-3 focus:py-2">
        Skip to content
      </a>

      <header className="border-b border-rule">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-10 gap-y-3 px-6 py-4">
          <Link to="/meetings" aria-label="Verbatim home">
            <Logo />
          </Link>

          <nav aria-label="Main" className="order-last flex w-full gap-6 text-sm sm:order-none sm:w-auto">
            <NavLink to="/meetings" className={navLink}>Meetings</NavLink>
            <NavLink to="/items" className={navLink}>Open items</NavLink>
          </nav>

          <div className="ml-auto flex items-center gap-3">
            <Link
              to="/meetings/new"
              className="rounded-full bg-ink px-4 py-2 text-sm font-medium text-paper transition-colors hover:bg-ink-soft"
            >
              New meeting
            </Link>
            <Link
              to="/settings"
              aria-label="Account settings"
              className="flex size-9 items-center justify-center rounded-full border border-rule bg-card font-serif text-sm italic hover:border-ink-faint"
            >
              V
            </Link>
          </div>
        </div>
      </header>

      <main id="main" className="mx-auto max-w-6xl px-6 py-10">
        <Outlet />
      </main>
    </div>
  )
}
