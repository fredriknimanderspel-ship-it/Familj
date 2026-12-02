import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { AuthProvider, useAuth } from './context/AuthContext'
import Layout from './components/Layout'
import Login from './pages/Login'
import Dashboard from './pages/Dashboard'
import CalendarPage from './pages/CalendarPage'
import EventsPage from './pages/Events'
import Birthdays from './pages/Birthdays'
import Gifts from './pages/Gifts'
import ShoppingPage from './pages/Shopping'
import RecipesPage from './pages/Recipes'
import TodosPage from './pages/Todos'
import SecretPage from './pages/Secret'
import SecretGate from './components/SecretGate'

function RequireAuth({ children }: { children: React.ReactNode }) {
  const { isAuthenticated, loading } = useAuth()
  if (loading) {
    return (
      <div className="flex h-full items-center justify-center text-cream/60">
        Loading…
      </div>
    )
  }
  if (!isAuthenticated) return <Navigate to="/login" replace />
  return <>{children}</>
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route
            element={
              <RequireAuth>
                <Layout />
              </RequireAuth>
            }
          >
            <Route path="/" element={<Dashboard />} />
            <Route path="/calendar" element={<CalendarPage />} />
            <Route path="/events" element={<EventsPage />} />
            <Route path="/birthdays" element={<Birthdays />} />
            <Route path="/gifts" element={<Gifts />} />
            <Route path="/shopping" element={<ShoppingPage />} />
            <Route path="/recipes" element={<RecipesPage />} />
            <Route path="/todos" element={<TodosPage />} />
            <Route
              path="/secret"
              element={
                <SecretGate>
                  <SecretPage />
                </SecretGate>
              }
            />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  )
}
