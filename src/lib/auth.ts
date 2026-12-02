import { useSyncExternalStore } from 'react'
import type { Session } from '@supabase/supabase-js'
import { supabase } from './supabase'

// The signed-in session, kept in one place. undefined = still checking.
let session: Session | null | undefined
const listeners = new Set<() => void>()

// Fires once straight away with the stored session, then on every sign in or out.
supabase.auth.onAuthStateChange((_event, next) => {
  session = next
  listeners.forEach((l) => l())
})

const subscribe = (listener: () => void) => {
  listeners.add(listener)
  return () => { listeners.delete(listener) }
}

export const useSession = () => useSyncExternalStore(subscribe, () => session)

export interface Me { id: string; name: string; email: string }

export function useMe(): Me {
  const s = useSession()
  if (!s) throw new Error('useMe() is only for signed-in screens')
  const email = s.user.email ?? ''
  return { id: s.user.id, email, name: (s.user.user_metadata.display_name as string | undefined) || email }
}

// Supabase's error messages, reworded for people.
export function authErrorMessage(error: { message: string; code?: string }) {
  const m = error.message.toLowerCase()
  if (m.includes('invalid login credentials')) return 'That email and password don’t match an account.'
  if (m.includes('banned')) return 'This account has been deleted.'
  if (m.includes('email not confirmed')) return 'Confirm your email first, using the link we sent you.'
  if (m.includes('already registered')) return 'An account with this email already exists. Log in instead.'
  if (m.includes('rate limit')) return 'Too many attempts. Wait a minute and try again.'
  if (m.includes('password')) return error.message // Supabase's own password rules
  return 'Something went wrong. Check your connection and try again.'
}
