import { NavLink, Outlet, useNavigate } from 'react-router-dom'
import {
  CalendarClock,
  CalendarDays,
  Cake,
  Gift,
  Home,
  Lock,
  LogOut,
  ShoppingCart,
} from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import crest from '../assets/crest.png'

const NAV = [
  { to: '/', label: 'Dashboard', icon: Home },
  { to: '/calendar', label: 'Calendar', icon: CalendarDays },
  { to: '/events', label: 'Events', icon: CalendarClock },
  { to: '/birthdays', label: 'Birthdays', icon: Cake },
  { to: '/gifts', label: 'Gifts', icon: Gift },
  { to: '/shopping', label: 'Shopping', icon: ShoppingCart },
  { to: '/secret', label: 'Secret', icon: Lock },
]

export default function Layout() {
  const { user, signOut } = useAuth()
  const navigate = useNavigate()

  const handleSignOut = async () => {
    await signOut()
    navigate('/login')
  }

  return (
    <div className="flex min-h-full">
      {/* Sidebar */}
      <aside className="flex w-56 shrink-0 flex-col border-r border-gold/25 bg-panel p-4">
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

      {/* Main */}
      <main className="min-w-0 flex-1 p-6 lg:p-8">
        <Outlet />
      </main>
    </div>
  )
}
