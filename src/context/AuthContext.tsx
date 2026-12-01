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
  resumeSession: () => Promise<boolean>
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
    let res = await signInEmailPassword(email, password)
    if (res.error) {
      const msg = errorMessage(res.error)
      if (/already/i.test(msg)) {
        // A session already exists (client- or server-side). Two recoveries:
        // 1) if the stored refresh token is still valid, just resume it
        try {
          const refreshed = await nhost.auth.refreshSession()
          if (!refreshed.error && refreshed.session) {
            return { error: null, needsEmailVerification: false }
          }
        } catch {
          /* try the next recovery */
        }
        // 2) clear the stale session, then sign in fresh (password is verified)
        try {
          await nhost.auth.signOut()
        } catch {
          /* ignore — local state may still clear */
        }
        res = await signInEmailPassword(email, password)
        if (!res.error) return { error: null, needsEmailVerification: false }
        return {
          error: errorMessage(res.error),
          needsEmailVerification: !!res.needsEmailVerification,
        }
      }
      return { error: msg, needsEmailVerification: !!res.needsEmailVerification }
    }
    return { error: null, needsEmailVerification: !!res.needsEmailVerification }
  }

  /** Resume an existing valid session without a password (login page recovery). */
  const resumeSession = async (): Promise<boolean> => {
    try {
      const refreshed = await nhost.auth.refreshSession()
      return !refreshed.error && !!refreshed.session
    } catch {
      return false
    }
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
      value={{
        user,
        isAuthenticated,
        loading: isLoading && !stuck,
        signIn,
        signUp,
        signOut,
        resumeSession,
      }}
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
