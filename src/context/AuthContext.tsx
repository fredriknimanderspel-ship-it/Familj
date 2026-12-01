import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import {
  useAuthenticationStatus,
  useSignInEmailPassword,
  useSignUpEmailPassword,
  useSignOut,
  useUserData,
} from '@nhost/react'
import { nhost } from '../lib/nhost'

interface AuthResult {
  error: string | null
  needsEmailVerification: boolean
}

interface AuthState {
  user: { id: string; email?: string | null } | null
  isAuthenticated: boolean
  loading: boolean
  signIn: (email: string, password: string) => Promise<AuthResult>
  signUp: (email: string, password: string) => Promise<AuthResult>
  signOut: () => Promise<void>
}

const AuthContext = createContext<AuthState | undefined>(undefined)

function errorMessage(e: unknown): string {
  if (e && typeof e === 'object' && 'message' in e) {
    const m = (e as { message: unknown }).message
    return typeof m === 'string' ? m : JSON.stringify(m)
  }
  return String(e)
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const { isAuthenticated, isLoading } = useAuthenticationStatus()
  // If the backend is unreachable, the auth client can stay "loading" forever.
  // After a timeout we treat it as signed out so the UI never hangs on Loading…
  const [stuck, setStuck] = useState(false)
  useEffect(() => {
    if (!isLoading) {
      setStuck(false)
      return
    }
    const t = setTimeout(async () => {
      setStuck(true)
      // Last resort: a valid session may exist even though init hung —
      // try to restore it from the stored refresh token.
      try {
        await nhost.auth.refreshSession()
      } catch {
        /* ignore — stays signed out */
      }
    }, 6000)
    return () => clearTimeout(t)
  }, [isLoading])
  const userData = useUserData()
  const { signInEmailPassword } = useSignInEmailPassword()
  const { signUpEmailPassword } = useSignUpEmailPassword()
  const { signOut: nhostSignOut } = useSignOut()

  const signIn = async (email: string, password: string): Promise<AuthResult> => {
    const res = await signInEmailPassword(email, password)
    if (res.error) {
      const msg = errorMessage(res.error)
      // "already signed in": a valid session exists (e.g. init timed out but
      // the refresh token is still good) — restore it instead of erroring.
      if (/already/i.test(msg)) {
        try {
          const refreshed = await nhost.auth.refreshSession()
          if (!refreshed.error && refreshed.session) {
            return { error: null, needsEmailVerification: false }
          }
        } catch {
          /* fall through to the original error */
        }
      }
      return { error: msg, needsEmailVerification: !!res.needsEmailVerification }
    }
    return { error: null, needsEmailVerification: !!res.needsEmailVerification }
  }

  const signUp = async (email: string, password: string): Promise<AuthResult> => {
    const res = await signUpEmailPassword(email, password)
    return {
      error: res.error ? errorMessage(res.error) : null,
      needsEmailVerification: !!res.needsEmailVerification,
    }
  }

  const signOut = async () => {
    await nhostSignOut()
  }

  const user = userData ? { id: userData.id, email: userData.email } : null

  return (
    <AuthContext.Provider
      value={{ user, isAuthenticated, loading: isLoading && !stuck, signIn, signUp, signOut }}
    >
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider')
  return ctx
}
