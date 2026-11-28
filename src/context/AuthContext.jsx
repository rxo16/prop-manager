import { createContext, useContext, useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'

const AuthContext = createContext({})
const signedOut = { user: null, role: null, loading: false, roleError: false }

export function AuthProvider({ children }) {
  const [auth, setAuth] = useState({ ...signedOut, loading: true })

  useEffect(() => {
    let currentUserId
    let activeLookup
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      const user = session?.user ?? null
      const sameUser = (user?.id ?? null) === currentUserId
      if (sameUser && (!user || event !== 'TOKEN_REFRESHED')) {
        setAuth(previous => ({ ...previous, user }))
        return
      }

      currentUserId = user?.id ?? null
      if (activeLookup) {
        clearTimeout(activeLookup.timer)
        activeLookup.controller.abort()
        activeLookup = undefined
      }
      if (!user) {
        setAuth(signedOut)
        return
      }

      if (sameUser) {
        setAuth(previous => ({ ...previous, user }))
      } else {
        setAuth({ ...signedOut, user, loading: true })
      }
      const controller = new AbortController()
      // Run the database request after the auth callback releases its session lock.
      const timer = setTimeout(async () => {
        try {
          const { data, error } = await supabase.from('properties')
            .select('id')
            .eq('owner_id', user.id)
            .limit(1)
            .abortSignal(controller.signal)
          if (error) throw error
          if (!controller.signal.aborted) {
            setAuth(previous => ({
              ...previous,
              role: data.length > 0 ? 'landlord' : 'tenant',
              loading: false,
              roleError: false,
            }))
          }
        } catch {
          if (!controller.signal.aborted) {
            setAuth(previous => ({ ...previous, role: null, roleError: true, loading: false }))
          }
        }
      }, 0)
      activeLookup = { timer, controller }
    })

    return () => {
      subscription.unsubscribe()
      if (activeLookup) {
        clearTimeout(activeLookup.timer)
        activeLookup.controller.abort()
      }
    }
  }, [])

  async function signIn(email, password) {
    return await supabase.auth.signInWithPassword({ email, password })
  }

  async function signOut() {
    return await supabase.auth.signOut()
  }

  async function resetPassword(email) {
    return await supabase.auth.resetPasswordForEmail(email)
  }

  return (
    <AuthContext.Provider value={{ ...auth, signIn, signOut, resetPassword }}>
      {children}
    </AuthContext.Provider>
  )
}

export const useAuth = () => useContext(AuthContext)
