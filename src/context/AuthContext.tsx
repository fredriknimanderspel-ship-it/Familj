import { createContext, useContext, type ReactNode } from 'react'
import {
  useAuthenticationStatus,
  useSignInEmailPassword,
  useSignUpEmailPassword,
  useSignOut,
  useUserData,
} from '@nhost/react'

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
  const userData = useUserData()
  const { signInEmailPassword } = useSignInEmailPassword()
  const { signUpEmailPassword } = useSignUpEmailPassword()
  const { signOut: nhostSignOut } = useSignOut()

  const signIn = async (email: string, password: string): Promise<AuthResult> => {
    const res = await signInEmailPassword(email, password)
    return {
      error: res.error ? errorMessage(res.error) : null,
      needsEmailVerification: !!res.needsEmailVerification,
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
    <AuthContext.Provider value={{ user, isAuthenticated, loading: isLoading, signIn, signUp, signOut }}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider')
  return ctx
}
