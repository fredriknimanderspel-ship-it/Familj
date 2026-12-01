import { useState } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import crest from '../assets/crest.png'

export default function Login() {
  const { signIn, signUp, isAuthenticated } = useAuth()
  const navigate = useNavigate()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [mode, setMode] = useState<'in' | 'up'>('in')
  const [error, setError] = useState<string | null>(null)
  const [info, setInfo] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  if (isAuthenticated) return <Navigate to="/" replace />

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
      <div className="w-full max-w-sm rounded-2xl border border-gold/25 bg-panel p-8 shadow-sm">
        <div className="mb-6 text-center">
          <img
            src={crest}
            alt="Nimander crest"
            className="mx-auto h-24 w-auto rounded-xl shadow-lg ring-2 ring-gold/70"
          />
          <h1 className="font-display mt-3 text-3xl tracking-widest text-gold-strong">
            NIMANDER
          </h1>
          <p className="mt-1 text-sm text-cream/60">
            Your shared family calendar, birthdays & gift planning
          </p>
        </div>
        <form onSubmit={submit} className="flex flex-col gap-3">
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="Email"
            className="rounded-lg border border-gold/40 px-3 py-2 text-sm outline-none focus:border-gold focus:ring-2 focus:ring-gold/30"
          />
          <input
            type="password"
            required
            minLength={6}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Password (min 6 chars)"
            className="rounded-lg border border-gold/40 px-3 py-2 text-sm outline-none focus:border-gold focus:ring-2 focus:ring-gold/30"
          />
          {error && <p className="text-sm text-red-600">{error}</p>}
          {info && <p className="text-sm text-green-600">{info}</p>}
          <button
            type="submit"
            disabled={busy}
            className="rounded-lg btn-primary py-2 text-sm font-semibold transition-colors disabled:opacity-50"
          >
            {busy ? '…' : mode === 'in' ? 'Sign in' : 'Create account'}
          </button>
        </form>
        <p className="mt-4 text-center text-sm text-cream/60">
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
  )
}
