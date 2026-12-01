import { createContext, useContext, useState, type ReactNode } from 'react'
import { KeyRound, Lock } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import crest from '../assets/crest.png'

const SecretLockContext = createContext<() => void>(() => {})

/** Call from inside a gated page to re-lock the secret view. */
export const useSecretLock = () => useContext(SecretLockContext)

/**
 * Gates the Secret page behind the user's account password.
 * The password is verified against Nhost auth (same check as login)
 * via AuthContext.signIn — no password is ever stored by the app.
 * Unlock state is kept in sessionStorage only (cleared when the tab closes).
 */
export default function SecretGate({ children }: { children: ReactNode }) {
  const { user, signIn } = useAuth()
  const storageKey = `secret-unlocked-${user?.id ?? 'anon'}`
  const [unlocked, setUnlocked] = useState(
    () => sessionStorage.getItem(storageKey) === '1',
  )
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [checking, setChecking] = useState(false)

  const unlock = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!user?.email || !password) return
    setChecking(true)
    setError(null)
    // Re-verify against Nhost: same email + password as the login.
    const res = await signIn(user.email, password)
    setChecking(false)
    if (res.error) {
      setError('Wrong password. Hint: it\u2019s the same password you use to log in.')
      setPassword('')
      return
    }
    sessionStorage.setItem(storageKey, '1')
    setUnlocked(true)
  }

  const lock = () => {
    sessionStorage.removeItem(storageKey)
    setUnlocked(false)
    setPassword('')
    setError(null)
  }

  if (!unlocked) {
    return (
      <div className="flex h-full items-center justify-center">
        <form
          onSubmit={unlock}
          className="w-full max-w-sm rounded-2xl border border-gold/25 bg-panel p-8 shadow-xl"
        >
          <div className="mb-6 flex flex-col items-center text-center">
            <img
              src={crest}
              alt="Nimander crest"
              className="mb-4 h-20 w-auto rounded-lg ring-1 ring-gold/60"
            />
            <div className="mb-2 flex h-11 w-11 items-center justify-center rounded-full bg-gold/10 ring-1 ring-gold/40">
              <Lock className="text-gold-strong" size={20} />
            </div>
            <h1 className="font-display text-xl text-gold-strong">Secret list</h1>
            <p className="mt-1 text-sm text-cream/60">
              Enter your account password to view your private list.
            </p>
          </div>
          <label className="mb-1 block text-xs font-medium text-cream/60">Password</label>
          <input
            type="password"
            autoFocus
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Your login password"
            className="mb-3 w-full rounded-lg border border-gold/40 bg-ink/60 px-3 py-2 text-sm text-cream outline-none focus:border-gold"
          />
          {error && <p className="mb-3 text-sm text-red-400">{error}</p>}
          <button
            type="submit"
            disabled={checking || !password}
            className="flex w-full items-center justify-center gap-2 rounded-lg btn-primary py-2 text-sm"
          >
            <KeyRound size={16} />
            {checking ? 'Checking…' : 'Unlock'}
          </button>
        </form>
      </div>
    )
  }

  return (
    <SecretLockContext.Provider value={lock}>{children}</SecretLockContext.Provider>
  )
}
