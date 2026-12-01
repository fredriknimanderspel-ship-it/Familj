import { useState } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import crest from '../assets/crest.png'

export default function Login() {
  const { signIn, signUp, isAuthenticated, resumeSession } = useAuth()
  const navigate = useNavigate()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [mode, setMode] = useState<'in' | 'up'>('in')
  const [error, setError] = useState<string | null>(null)
  const [info, setInfo] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  if (isAuthenticated) return <Navigate to="/" replace />

  const alreadySignedIn = !!error && /already/i.test(error)

  const continueSignedIn = async () => {
    setBusy(true)
    const ok = await resumeSession()
    setBusy(false)
    if (ok) navigate('/')
    else setError('Could not restore the existing session — try signing in again.')
  }

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setBusy(true)
    setError(null)
    setInfo(null)
    const fn = mode === 'in' ? signIn : signUp
    const res = await fn(email, password)
    setBusy(false)
    if (res.error) {
      setError(res.error)
    } else if (res.needsEmailVerification) {
      setInfo('Account created — check your inbox to verify your email, then sign in.')
    } else if (mode === 'in') {
      navigate('/')
    } else {
      setInfo('Account created — you can sign in now.')
      setMode('in')
    }
  }

  return (
    <div className="flex min-h-full items-center justify-center bg-gradient-to-br from-ink to-panel p-6">
      <div className="w-full max-w-sm overflow-hidden rounded-2xl border border-gold/25 bg-panel shadow-xl">
        {/* Big crest banner filling the top of the login box */}
        <img
          src={crest}
          alt="Nimander crest"
          className="h-64 w-full object-cover object-[center_30%]"
        />
        <div className="p-6">
          <form onSubmit={submit} className="flex flex-col gap-3">
            <input
              type="email"
              required
              autoFocus
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Email"
              className="rounded-lg border border-gold/40 bg-ink/60 px-3 py-2.5 text-sm text-cream outline-none placeholder:text-cream/40 focus:border-gold focus:ring-2 focus:ring-gold/30"
            />
            <input
              type="password"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Password (min 6 chars)"
              className="rounded-lg border border-gold/40 bg-ink/60 px-3 py-2.5 text-sm text-cream outline-none placeholder:text-cream/40 focus:border-gold focus:ring-2 focus:ring-gold/30"
            />
            {error && <p className="text-sm text-red-400">{error}</p>}
            {info && <p className="text-sm text-green-400">{info}</p>}
            <button
              type="submit"
              disabled={busy}
              className="btn-primary rounded-lg py-2.5 text-sm transition-transform disabled:opacity-50"
            >
              {busy ? '…' : mode === 'in' ? 'Sign in' : 'Create account'}
            </button>
            {alreadySignedIn && (
              <button
                type="button"
                onClick={continueSignedIn}
                disabled={busy}
                className="rounded-lg border border-gold/50 py-2 text-sm font-medium text-gold-strong hover:bg-gold/10 disabled:opacity-50"
              >
                You're already signed in — continue →
              </button>
            )}
          </form>
          <p className="mt-4 text-center text-sm text-cream/50">
            {mode === 'in' ? "Don't have an account? " : 'Already have an account? '}
            <button
              onClick={() => {
                setMode(mode === 'in' ? 'up' : 'in')
                setError(null)
                setInfo(null)
              }}
              className="font-medium text-gold hover:underline"
            >
              {mode === 'in' ? 'Sign up' : 'Sign in'}
            </button>
          </p>
        </div>
      </div>
    </div>
  )
}
