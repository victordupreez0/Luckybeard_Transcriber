import { Navigate, Route, Routes } from 'react-router'
import { AppShell } from './components/AppShell'
import { MeetingDetailPage } from './pages/MeetingDetailPage'
import { MeetingsPage } from './pages/MeetingsPage'
import { NewMeetingPage } from './pages/NewMeetingPage'

// Prototype stage: screens not built yet render a placeholder.
function Placeholder({ title }: { title: string }) {
  return (
    <section>
      <h1 className="text-4xl">{title}</h1>
      <p className="mt-2 text-ink-soft">This screen is next.</p>
    </section>
  )
}

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<Placeholder title="Log in" />} />
      <Route path="/register" element={<Placeholder title="Create account" />} />

      <Route element={<AppShell />}>
        <Route path="/meetings" element={<MeetingsPage />} />
        <Route path="/meetings/new" element={<NewMeetingPage />} />
        <Route path="/meetings/:id" element={<MeetingDetailPage />} />
        <Route path="/items" element={<Placeholder title="Open items" />} />
        <Route path="/settings" element={<Placeholder title="Settings" />} />
      </Route>

      <Route path="*" element={<Navigate to="/meetings" replace />} />
    </Routes>
  )
}
