import { Navigate, Outlet, useLocation } from 'react-router'
import { useSession } from '../lib/auth'
import { Spinner } from './Icon'

// Signed-out visitors only get the login and register screens.
// This is for the UI: the data itself is protected by RLS in the database.
export function RequireAuth() {
  const session = useSession()
  const location = useLocation()
  if (session === undefined) return <FullPageSpinner />
  if (!session) return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />
  return <Outlet />
}

// Login and register send signed-in users back into the app.
export function GuestOnly() {
  const session = useSession()
  if (session === undefined) return <FullPageSpinner />
  return session ? <Navigate to="/" replace /> : <Outlet />
}

export function FullPageSpinner() {
  return (
    <div className="flex min-h-screen items-center justify-center text-ink-soft" role="status">
      <Spinner className="size-5" />
      <span className="sr-only">Loading</span>
    </div>
  )
}
