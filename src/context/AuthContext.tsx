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

/** Remove the Nhost session keys from localStorage (stale-token recovery). */
function clearLocalSession() {
  for (const k of ['nhostRefreshToken', 'nhostRefreshTokenId', 'nhostRefreshTokenExpiresAt']) {
    try {
      localStorage.removeItem(k)
    } catch {
      /* ignore */
    }
  }
}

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
        const r = await nhost.auth.refreshSession()
        if (r.error) throw r.error
      } catch {
        // Stale/invalid token (e.g. issued by the old backend) — wipe the
        // stored session so signing in starts clean instead of erroring.
        clearLocalSession()
        try {
          await nhost.auth.signOut()
        } catch {
          /* ignore */
        }
      }
    }, 6000)
    return () => clearTimeout(t)
  }, [isLoading])
  const userData = useUserData()
  const { signInEmailPassword } = useSignInEmailPassword()
  const { signUpEmailPassword } = useSignUpEmailPassword()
  const { signOut: nhostSignOut } = useSignOut()

  // The Nhost SDK *rejects* (not resolves-with-error) on auth failures, with
  // a value shaped like { session: null, error: {...} } — normalize both.
  const toAuthResult = (e: unknown): AuthResult => {
    const err = (e && typeof e === 'object' && 'error' in e ? (e as { error: unknown }).error : e) ?? e
    return { error: errorMessage(err), needsEmailVerification: false }
  }

  const signIn = async (email: string, password: string): Promise<AuthResult> => {
    // Always clear any stale session first, so a leftover login can never
    // trigger "already signed in" — we just sign in fresh with the new
    // credentials (which are verified against the server as usual).
    try {
      await nhost.auth.signOut()
    } catch {
      /* ignore — even if the server is unreachable, local state clears */
    }
    clearLocalSession()
    try {
      const res = await signInEmailPassword(email, password)
      return {
        error: res.error ? errorMessage(res.error) : null,
        needsEmailVerification: !!res.needsEmailVerification,
      }
    } catch (e) {
      return toAuthResult(e)
    }
  }

  const signUp = async (email: string, password: string): Promise<AuthResult> => {
    try {
      const res = await signUpEmailPassword(email, password)
      return {
        error: res.error ? errorMessage(res.error) : null,
        needsEmailVerification: !!res.needsEmailVerification,
      }
    } catch (e) {
      return toAuthResult(e)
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
