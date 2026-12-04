/**
 * AuthContext – provides the current local user (or null) to the whole
 * client app.  Wrap <App> with <AuthProvider> so every component can call
 * useAuthContext() without prop-drilling.
 *
 * On every sign-in the user's profile is upserted into SQLite so the
 * admin portal can list all registered users.
 */

import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react'
import { onAuth, signInLocally, signOutUser, upsertUser } from '@shared'
import type { User } from '@shared'

interface AuthContextValue {
  user: User | null
  loading: boolean
  login: (
    name: string,
    email: string,
    role: 'client' | 'owner',
  ) => Promise<void>
  logout: () => Promise<void>
}

const AuthContext = createContext<AuthContextValue | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    // Subscribe to local auth state; unsubscribes on unmount.
    const unsubscribe = onAuth((u) => {
      setUser(u)
      setLoading(false)
      if (u && u.role !== 'admin') {
        upsertUser(
          {
            uid: u.uid,
            displayName: u.displayName ?? '',
            email: u.email ?? '',
            photoURL: u.photoURL ?? '',
            provider: u.providerData[0]?.providerId ?? 'local',
          },
          u.role === 'owner' ? 'owner' : 'client',
        ).catch((err) => {
          console.error('Failed to sync user profile to SQLite:', err)
        })
      }
    })
    return unsubscribe
  }, [])

  async function login(name: string, email: string, role: 'client' | 'owner') {
    const signedInUser = await signInLocally(name, email, role)
    await upsertUser(
      {
        uid: signedInUser.uid,
        displayName: signedInUser.displayName ?? '',
        email: signedInUser.email ?? '',
        photoURL: signedInUser.photoURL ?? '',
        provider: signedInUser.providerData[0]?.providerId ?? 'local',
      },
      role === 'owner' ? 'owner' : 'client',
    )
    // onAuth listener above will update `user` automatically.
  }

  async function logout() {
    await signOutUser()
  }

  return (
    <AuthContext.Provider value={{ user, loading, login, logout }}>
      {children}
    </AuthContext.Provider>
  )
}

/** Consume the auth context anywhere inside <AuthProvider>. */
export function useAuthContext(): AuthContextValue {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuthContext must be used inside <AuthProvider>')
  return ctx
}
