import { useState } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import crest from '../assets/crest.png'

export default function Login() {
  // Sign-up is disabled server-side (Nhost Auth settings); users are added
  // manually in the dashboard, so this page is sign-in only.
  const { signIn, isAuthenticated } = useAuth()
  const navigate = useNavigate()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  if (isAuthenticated) return <Navigate to="/" replace />

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setBusy(true)
    setError(null)
    let res: { error: string | null; needsEmailVerification: boolean }
    try {
      res = await signIn(email, password)
    } catch (err) {
      res = { error: err instanceof Error ? err.message : String(err), needsEmailVerification: false }
    }
    setBusy(false)
    if (res.error) {
      setError(res.error)
    } else {
      navigate('/')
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
            <button
              type="submit"
              disabled={busy}
              className="btn-primary rounded-lg py-2.5 text-sm transition-transform disabled:opacity-50"
            >
              {busy ? '…' : 'Sign in'}
            </button>
          </form>
          <p className="mt-4 text-center text-sm text-cream/50">
            No account? Ask Fredrik to add you in the Nhost dashboard.
          </p>
        </div>
      </div>
    </div>
  )
}
