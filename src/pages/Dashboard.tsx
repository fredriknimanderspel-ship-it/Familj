import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { format, isSameDay, parseISO } from 'date-fns'
import { Bell, Cake, CalendarDays, Gift } from 'lucide-react'
import { useEvents, useGifts, useMyPushSubscriptions, usePeople } from '../lib/hooks'
import { EVENT_CATEGORIES } from '../lib/types'
import { ageOn, christmasYear, daysUntil, daysUntilChristmas, fmtTime, nextBirthday } from '../lib/dates'
import { pushSupported, subscribePush, unsubscribePush } from '../lib/push'
import { errText } from '../lib/util'

export default function Dashboard() {
  const { events } = useEvents()
  const { people } = usePeople()
  const { subs } = useMyPushSubscriptions()
  const [pushBusy, setPushBusy] = useState(false)
  const [pushMsg, setPushMsg] = useState<string | null>(null)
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

  const pushEnabled = subs.length > 0
  const enablePush = async () => {
    setPushMsg(null)
    setPushBusy(true)
    try {
      await subscribePush()
    } catch (e) {
      setPushMsg(errText(e))
    } finally {
      setPushBusy(false)
    }
  }
  const disablePush = async () => {
    setPushMsg(null)
    setPushBusy(true)
    try {
      for (const s of subs) await unsubscribePush(s.endpoint)
    } catch (e) {
      setPushMsg(errText(e))
    } finally {
      setPushBusy(false)
    }
  }

  return (
    <div>
      <h1 className="mb-1 text-2xl font-bold text-cream">Dashboard</h1>
      <p className="mb-8 text-sm text-cream/60">
        {format(new Date(), 'EEEE d MMMM yyyy')}
      </p>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Upcoming events */}
        <section className="rounded-2xl border border-gold/25 bg-panel p-5 shadow-sm">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-lg font-semibold text-cream">
              <CalendarDays size={20} className="text-gold" /> Upcoming events
            </h2>
            <Link to="/calendar" className="text-sm font-medium text-gold hover:underline">
              Calendar →
            </Link>
          </div>
          <div className="flex flex-col gap-2">
            {upcomingEvents.length === 0 && (
              <p className="text-sm text-cream/50">No upcoming events.</p>
            )}
            {upcomingEvents.map((e) => {
              const cat = EVENT_CATEGORIES.find((c) => c.value === e.category)
              const s = parseISO(e.start)
              return (
                <div key={e.id} className="flex items-center gap-3 rounded-lg bg-ink px-3 py-2">
                  <span
                    className="h-8 w-1.5 rounded-full"
                    style={{ backgroundColor: cat?.color ?? '#64748b' }}
                  />
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm font-medium text-cream">{e.title}</div>
                    <div className="text-xs text-cream/60">
                      {format(s, 'EEE d MMM')}
                      {!e.all_day && ` · ${fmtTime(e.start)}`}
                    </div>
                  </div>
                  {isSameDay(s, new Date()) && (
                    <span className="rounded-full bg-gold/20 px-2 py-0.5 text-xs font-semibold text-gold-strong">
                      Today
                    </span>
                  )}
                </div>
              )
            })}
          </div>
        </section>

        {/* Upcoming birthdays */}
        <section className="rounded-2xl border border-gold/25 bg-panel p-5 shadow-sm">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-lg font-semibold text-cream">
              <Cake size={20} className="text-pink-500" /> Upcoming birthdays
            </h2>
            <Link to="/birthdays" className="text-sm font-medium text-gold hover:underline">
              Birthdays →
            </Link>
          </div>
          <div className="flex flex-col gap-2">
            {upcomingBirthdays.length === 0 && (
              <p className="text-sm text-cream/50">Add people on the Birthdays page.</p>
            )}
            {upcomingBirthdays.map(({ person, date, days, age }) => (
              <div key={person.id} className="flex items-center gap-3 rounded-lg bg-ink px-3 py-2">
                <div className="flex h-9 w-9 items-center justify-center rounded-full bg-pink-100 text-sm font-bold text-pink-600">
                  {age}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="truncate text-sm font-medium text-cream">{person.name}</div>
                  <div className="text-xs text-cream/60">{format(date, 'd MMMM')}</div>
                </div>
                <span
                  className={`rounded-full px-2 py-0.5 text-xs font-semibold ${
                    days === 0
                      ? 'bg-pink-600 text-white'
                      : days <= 7
                        ? 'bg-pink-100 text-pink-700'
                        : 'bg-panel2 text-cream/70'
                  }`}
                >
                  {days === 0 ? 'Today! 🎉' : `${days}d`}
                </span>
              </div>
            ))}
          </div>
        </section>

        {/* Christmas summary */}
        <section className="rounded-2xl border border-red-100 bg-gradient-to-br from-panel2 to-panel p-5 shadow-sm lg:col-span-2">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-lg font-semibold text-cream">
              <Gift size={20} className="text-xmas-500" /> Christmas {year}
            </h2>
            <Link to="/gifts" className="text-sm font-medium text-xmas-600 hover:underline">
              Gift planner →
            </Link>
          </div>
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="rounded-xl bg-panel/80 p-4 text-center">
              <div className="text-2xl font-bold text-xmas-600">{xmasDays}</div>
              <div className="text-xs font-medium uppercase tracking-wide text-cream/50">
                days to Christmas Eve
              </div>
            </div>
            <div className="rounded-xl bg-panel/80 p-4 text-center">
              <div className="text-2xl font-bold text-cream">
                {wrapped}/{total}
              </div>
              <div className="text-xs font-medium uppercase tracking-wide text-cream/50">
                gifts wrapped
              </div>
            </div>
            <div className="rounded-xl bg-panel/80 p-4 text-center">
              <div className="text-2xl font-bold text-cream">
                {total === 0 ? '—' : `${Math.round((wrapped / total) * 100)}%`}
              </div>
              <div className="text-xs font-medium uppercase tracking-wide text-cream/50">
                ready
              </div>
            </div>
          </div>
        </section>

        {/* Push notifications */}
        <section className="rounded-2xl border border-gold/25 bg-panel p-5 shadow-sm lg:col-span-2">
          <h2 className="mb-2 flex items-center gap-2 text-lg font-semibold text-cream">
            <Bell size={20} className="text-gold" /> Push notifications
          </h2>
          <p className="mb-3 text-sm text-cream/60">
            Get a notification on this device when the other person adds an event, gift, shopping item,
            to-do or recipe. On iPhone: first add nimander.se to your home screen (Safari → Share → Add to
            Home Screen, iOS 16.4+), then enable below.
          </p>
          {pushMsg && (
            <p className="mb-2 rounded-lg border border-red-400/50 bg-red-500/10 px-3 py-1.5 text-sm text-red-300">
              {pushMsg}
            </p>
          )}
          {!pushSupported() && (
            <p className="mb-2 text-sm text-amber-300">
              This browser does not support web push. On iPhone, install the site to your home screen first.
            </p>
          )}
          <button
            disabled={pushBusy || !pushSupported()}
            onClick={pushEnabled ? disablePush : enablePush}
            className={`rounded-lg px-4 py-2 text-sm font-semibold disabled:opacity-50 ${
              pushEnabled
                ? 'border border-gold/40 text-cream/80 hover:bg-panel2'
                : 'btn-primary'
            }`}
          >
            {pushBusy
              ? 'Working…'
              : pushEnabled
                ? `Enabled on this device (${subs.length}) — tap to disable`
                : 'Enable notifications on this device'}
          </button>
        </section>
      </div>
    </div>
  )
}
