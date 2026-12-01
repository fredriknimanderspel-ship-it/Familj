import { useMemo, useState } from 'react'
import { addMonths, format, isSameDay, parseISO } from 'date-fns'
import { ChevronLeft, ChevronRight, Plus } from 'lucide-react'
import { useEvents, usePeople } from '../lib/hooks'
import { EVENT_CATEGORIES, type FamilyEvent } from '../lib/types'
import { WEEKDAYS, fmtDay, getMonthGrid, isInMonth, isToday, nextBirthday } from '../lib/dates'
import { deleteEvent, saveEvent, type EventInput } from '../lib/api'
import EventModal from '../components/EventModal'

export default function CalendarPage() {
  const { events, loading } = useEvents()
  const { people } = usePeople()
  const [cursor, setCursor] = useState(() => {
    const n = new Date()
    return new Date(n.getFullYear(), n.getMonth(), 1)
  })
  const [modalDate, setModalDate] = useState<Date | null>(null)
  const [editing, setEditing] = useState<FamilyEvent | null>(null)

  const year = cursor.getFullYear()
  const month = cursor.getMonth()
  const weeks = useMemo(() => getMonthGrid(year, month), [year, month])

  // Birthday pseudo-events for the visible month
  const birthdayEvents = useMemo(() => {
    return people.flatMap((p) => {
      const next = nextBirthday(p.birth_date)
      if (next.getFullYear() === year && next.getMonth() === month) {
        return [{ person: p, date: next }]
      }
      return []
    })
  }, [people, year, month])

  const eventsForDay = (d: Date) =>
    events.filter((e) => {
      const s = parseISO(e.start)
      if (e.all_day) return isSameDay(s, d)
      return isSameDay(s, d)
    })

  const birthdaysForDay = (d: Date) => birthdayEvents.filter((b) => isSameDay(b.date, d))

  const handleSave = async (data: EventInput) => {
    await saveEvent(editing?.id ?? null, data)
  }

  return (
    <div>
      <div className="mb-6 flex items-center justify-between">
        <h1 className="text-2xl font-bold text-cream">
          {format(cursor, 'MMMM yyyy')}
        </h1>
        <div className="flex items-center gap-2">
          <button
            onClick={() => setCursor(addMonths(cursor, -1))}
            className="rounded-lg border border-gold/40 p-2 text-cream/70 hover:bg-panel2"
          >
            <ChevronLeft size={18} />
          </button>
          <button
            onClick={() => setCursor(new Date(new Date().getFullYear(), new Date().getMonth(), 1))}
            className="rounded-lg border border-gold/40 px-3 py-2 text-sm font-medium text-cream/70 hover:bg-panel2"
          >
            Today
          </button>
          <button
            onClick={() => setCursor(addMonths(cursor, 1))}
            className="rounded-lg border border-gold/40 p-2 text-cream/70 hover:bg-panel2"
          >
            <ChevronRight size={18} />
          </button>
          <button
            onClick={() => setModalDate(new Date())}
            className="ml-2 flex items-center gap-1 rounded-lg btn-primary px-3 py-2 text-sm font-semibold"
          >
            <Plus size={16} /> Event
          </button>
        </div>
      </div>

      <div className="overflow-hidden rounded-2xl border border-gold/25 bg-panel">
        <div className="grid grid-cols-7 border-b border-gold/25 bg-ink">
          {WEEKDAYS.map((d) => (
            <div
              key={d}
              className="px-3 py-2 text-center text-xs font-semibold uppercase tracking-wide text-cream/60"
            >
              {d}
            </div>
          ))}
        </div>
        {weeks.map((week, wi) => (
          <div key={wi} className="grid grid-cols-7 border-b border-gold/15 last:border-b-0">
            {week.map((d) => {
              const dayEvents = eventsForDay(d)
              const dayBirthdays = birthdaysForDay(d)
              const inMonth = isInMonth(d, year, month)
              return (
                <div
                  key={d.toISOString()}
                  onClick={() => setModalDate(d)}
                  className={`min-h-28 cursor-pointer border-r border-gold/15 p-2 last:border-r-0 hover:bg-gold/10 ${
                    inMonth ? 'bg-panel' : 'bg-ink/60'
                  }`}
                >
                  <div
                    className={`mb-1 inline-flex h-7 w-7 items-center justify-center rounded-full text-sm ${
                      isToday(d)
                        ? 'btn-primary font-bold'
                        : inMonth
                          ? 'font-medium text-cream/80'
                          : 'text-cream/50'
                    }`}
                  >
                    {fmtDay(d)}
                  </div>
                  <div className="flex flex-col gap-1">
                    {dayBirthdays.map((b) => (
                      <div
                        key={b.person.id}
                        className="truncate rounded-md bg-pink-100 px-1.5 py-0.5 text-xs font-medium text-pink-700"
                        title={`${b.person.name}'s birthday`}
                      >
                        🎂 {b.person.name}
                      </div>
                    ))}
                    {dayEvents.slice(0, 3).map((e) => {
                      const cat = EVENT_CATEGORIES.find((c) => c.value === e.category)
                      return (
                        <button
                          key={e.id}
                          onClick={(ev) => {
                            ev.stopPropagation()
                            setEditing(e)
                          }}
                          className="truncate rounded-md px-1.5 py-0.5 text-left text-xs font-medium text-white"
                          style={{ backgroundColor: cat?.color ?? '#64748b' }}
                          title={e.title}
                        >
                          {e.title}
                        </button>
                      )
                    })}
                    {dayEvents.length > 3 && (
                      <span className="px-1 text-xs text-cream/50">
                        +{dayEvents.length - 3} more
                      </span>
                    )}
                  </div>
                </div>
              )
            })}
          </div>
        ))}
      </div>

      {loading && <p className="mt-4 text-sm text-cream/50">Loading events…</p>}

      {(modalDate || editing) && (
        <EventModal
          initialDate={modalDate ?? undefined}
          event={editing}
          onClose={() => {
            setModalDate(null)
            setEditing(null)
          }}
          onSave={handleSave}
          onDelete={async (id) => {
            await deleteEvent(id)
          }}
        />
      )}
    </div>
  )
}
