import { useEffect, useState } from 'react'
import { NavLink, Outlet, useNavigate } from 'react-router-dom'
import {
  CalendarClock,
  CalendarDays,
  Cake,
  ChefHat,
  Gift,
  Home,
  ListTodo,
  Lock,
  LogOut,
  ShoppingCart,
} from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { onQueryError } from '../lib/useLiveQuery'
import crest from '../assets/crest.png'

const NAV = [
  { to: '/', label: 'Dashboard', icon: Home },
  { to: '/calendar', label: 'Calendar', icon: CalendarDays },
  { to: '/events', label: 'Events', icon: CalendarClock },
  { to: '/birthdays', label: 'Birthdays', icon: Cake },
  { to: '/gifts', label: 'Gifts', icon: Gift },
  { to: '/shopping', label: 'Shopping', icon: ShoppingCart },
  { to: '/recipes', label: 'Recipes', icon: ChefHat },
  { to: '/todos', label: 'To-do', icon: ListTodo },
  { to: '/secret', label: 'Secret', icon: Lock },
]

export default function Layout() {
  const { user, signOut } = useAuth()
  const navigate = useNavigate()
  // Latest GraphQL query error from any live query — shown as a banner
  // instead of silently rendering empty lists.
  const [queryErr, setQueryErr] = useState<string | null>(null)
  const [errDismissed, setErrDismissed] = useState(false)
  useEffect(() => onQueryError((m) => {
    if (m) setErrDismissed(false)
    setQueryErr(m)
  }), [])

  const handleSignOut = async () => {
    await signOut()
    navigate('/login')
  }

  return (
    <div className="flex min-h-full flex-col md:flex-row">
      {/* Sidebar (desktop) */}
      <aside className="hidden w-56 shrink-0 flex-col border-r border-gold/25 bg-panel p-4 md:flex">
        <div className="mb-8 flex items-center gap-3 px-2">
          <img
            src={crest}
            alt="Nimander crest"
            className="h-11 w-auto rounded-md ring-1 ring-gold/60"
          />
          <span className="font-display text-xl tracking-widest text-gold-strong">
            NIMANDER
          </span>
        </div>
        <nav className="flex flex-col gap-1">
          {NAV.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              end={to === '/'}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                  isActive
                    ? 'bg-gold/10 text-gold-strong'
                    : 'text-cream/70 hover:bg-panel2'
                }`
              }
            >
              <Icon size={18} />
              {label}
            </NavLink>
          ))}
        </nav>
        <div className="mt-auto border-t border-gold/15 pt-4">
          <div className="mb-2 truncate px-2 text-xs text-cream/60">{user?.email}</div>
          <button
            onClick={handleSignOut}
            className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium text-cream/70 hover:bg-panel2"
          >
            <LogOut size={18} />
            Sign out
          </button>
        </div>
      </aside>

      {/* Mobile top bar */}
      <header className="flex items-center gap-2 border-b border-gold/25 bg-panel px-4 py-2.5 md:hidden">
        <img
          src={crest}
          alt="Nimander crest"
          className="h-8 w-auto rounded ring-1 ring-gold/60"
        />
        <span className="font-display text-lg tracking-widest text-gold-strong">NIMANDER</span>
      </header>

      {/* Main */}
      <main className="min-w-0 flex-1 p-4 pb-24 sm:p-6 md:p-8 md:pb-8">
        <Outlet />
      </main>

      {/* Bottom tab bar (mobile) */}
      <nav className="fixed inset-x-0 bottom-0 z-40 flex border-t border-gold/25 bg-panel/95 backdrop-blur md:hidden">
        {NAV.map(({ to, label, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            end={to === '/'}
            className={({ isActive }) =>
              `flex min-w-0 flex-1 flex-col items-center gap-0.5 px-1 py-2 text-[10px] font-medium ${
                isActive ? 'text-gold-strong' : 'text-cream/60'
              }`
            }
          >
            <Icon size={19} className="shrink-0" />
            <span className="truncate">{label}</span>
          </NavLink>
        ))}
        <button
          onClick={handleSignOut}
          className="flex min-w-0 flex-1 flex-col items-center gap-0.5 px-1 py-2 text-[10px] font-medium text-cream/60"
        >
          <LogOut size={19} className="shrink-0" />
          <span className="truncate">Out</span>
        </button>
      </nav>

      {/* Global GraphQL error banner */}
      {queryErr && !errDismissed && (
        <div className="fixed bottom-20 right-3 z-50 max-w-md rounded-xl border border-red-400/50 bg-red-950/95 p-3 text-sm text-red-200 shadow-xl md:bottom-4 md:right-4">
          <div className="flex items-start gap-2">
            <span className="min-w-0 flex-1">⚠ {queryErr}</span>
            <button
              onClick={() => setErrDismissed(true)}
              className="shrink-0 rounded px-1 text-red-200/70 hover:bg-red-400/20"
              title="Dismiss"
            >
              ✕
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
