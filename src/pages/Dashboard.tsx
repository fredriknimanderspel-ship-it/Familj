import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import { format, isSameDay, parseISO } from 'date-fns'
import { Cake, CalendarDays, Gift } from 'lucide-react'
import { useEvents, useGifts, usePeople } from '../lib/hooks'
import { EVENT_CATEGORIES } from '../lib/types'
import { ageOn, christmasYear, daysUntil, daysUntilChristmas, fmtTime, nextBirthday } from '../lib/dates'

export default function Dashboard() {
  const { events } = useEvents()
  const { people } = usePeople()
  const year = christmasYear()
  const { gifts } = useGifts(year)

  const upcomingEvents = useMemo(() => {
    const now = new Date()
    return events
      .filter((e) => parseISO(e.start) >= new Date(now.setHours(0, 0, 0, 0)))
      .slice(0, 6)
  }, [events])

  const upcomingBirthdays = useMemo(() => {
    return [...people]
      .map((p) => {
        const next = nextBirthday(p.birth_date)
        return { person: p, date: next, days: daysUntil(next), age: ageOn(p.birth_date, next.getFullYear()) }
      })
      .sort((a, b) => a.days - b.days)
      .slice(0, 5)
  }, [people])

  const xmasDays = daysUntilChristmas()
  const wrapped = gifts.filter((g) => g.status === 'wrapped').length
  const total = gifts.length

  return (
    <div>
      <h1 className="mb-1 text-2xl font-bold text-slate-900">Dashboard</h1>
      <p className="mb-8 text-sm text-slate-500">
        {format(new Date(), 'EEEE d MMMM yyyy')}
      </p>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Upcoming events */}
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-lg font-semibold text-slate-900">
              <CalendarDays size={20} className="text-brand-600" /> Upcoming events
            </h2>
            <Link to="/calendar" className="text-sm font-medium text-brand-600 hover:underline">
              Calendar →
            </Link>
          </div>
          <div className="flex flex-col gap-2">
            {upcomingEvents.length === 0 && (
              <p className="text-sm text-slate-400">No upcoming events.</p>
            )}
            {upcomingEvents.map((e) => {
              const cat = EVENT_CATEGORIES.find((c) => c.value === e.category)
              const s = parseISO(e.start)
              return (
                <div key={e.id} className="flex items-center gap-3 rounded-lg bg-slate-50 px-3 py-2">
                  <span
                    className="h-8 w-1.5 rounded-full"
                    style={{ backgroundColor: cat?.color ?? '#64748b' }}
                  />
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm font-medium text-slate-800">{e.title}</div>
                    <div className="text-xs text-slate-500">
                      {format(s, 'EEE d MMM')}
                      {!e.all_day && ` · ${fmtTime(e.start)}`}
                    </div>
                  </div>
                  {isSameDay(s, new Date()) && (
                    <span className="rounded-full bg-brand-100 px-2 py-0.5 text-xs font-semibold text-brand-700">
                      Today
                    </span>
                  )}
                </div>
              )
            })}
          </div>
        </section>

        {/* Upcoming birthdays */}
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-lg font-semibold text-slate-900">
              <Cake size={20} className="text-pink-500" /> Upcoming birthdays
            </h2>
            <Link to="/birthdays" className="text-sm font-medium text-brand-600 hover:underline">
              Birthdays →
            </Link>
          </div>
          <div className="flex flex-col gap-2">
            {upcomingBirthdays.length === 0 && (
              <p className="text-sm text-slate-400">Add people on the Birthdays page.</p>
            )}
            {upcomingBirthdays.map(({ person, date, days, age }) => (
              <div key={person.id} className="flex items-center gap-3 rounded-lg bg-slate-50 px-3 py-2">
                <div className="flex h-9 w-9 items-center justify-center rounded-full bg-pink-100 text-sm font-bold text-pink-600">
                  {age}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="truncate text-sm font-medium text-slate-800">{person.name}</div>
                  <div className="text-xs text-slate-500">{format(date, 'd MMMM')}</div>
                </div>
                <span
                  className={`rounded-full px-2 py-0.5 text-xs font-semibold ${
                    days === 0
                      ? 'bg-pink-600 text-white'
                      : days <= 7
                        ? 'bg-pink-100 text-pink-700'
                        : 'bg-slate-200 text-slate-600'
                  }`}
                >
                  {days === 0 ? 'Today! 🎉' : `${days}d`}
                </span>
              </div>
            ))}
          </div>
        </section>

        {/* Christmas summary */}
        <section className="rounded-2xl border border-red-100 bg-gradient-to-br from-red-50 to-white p-5 shadow-sm lg:col-span-2">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-lg font-semibold text-slate-900">
              <Gift size={20} className="text-xmas-500" /> Christmas {year}
            </h2>
            <Link to="/gifts" className="text-sm font-medium text-xmas-600 hover:underline">
              Gift planner →
            </Link>
          </div>
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="rounded-xl bg-white/80 p-4 text-center">
              <div className="text-2xl font-bold text-xmas-600">{xmasDays}</div>
              <div className="text-xs font-medium uppercase tracking-wide text-slate-400">
                days to Christmas Eve
              </div>
            </div>
            <div className="rounded-xl bg-white/80 p-4 text-center">
              <div className="text-2xl font-bold text-slate-900">
                {wrapped}/{total}
              </div>
              <div className="text-xs font-medium uppercase tracking-wide text-slate-400">
                gifts wrapped
              </div>
            </div>
            <div className="rounded-xl bg-white/80 p-4 text-center">
              <div className="text-2xl font-bold text-slate-900">
                {total === 0 ? '—' : `${Math.round((wrapped / total) * 100)}%`}
              </div>
              <div className="text-xs font-medium uppercase tracking-wide text-slate-400">
                ready
              </div>
            </div>
          </div>
        </section>
      </div>
    </div>
  )
}
