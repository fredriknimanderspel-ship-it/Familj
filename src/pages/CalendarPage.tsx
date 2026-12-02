import { useMemo, useState } from 'react'
import { addDays, endOfMonth, format, isSameDay, parseISO, startOfMonth } from 'date-fns'
import { ChevronLeft, ChevronRight, Plus } from 'lucide-react'
import { useEvents, usePeople } from '../lib/hooks'
import { EVENT_CATEGORIES, type FamilyEvent } from '../lib/types'
import { WEEKDAYS, fmtDay, getMonthGrid, isInMonth, isToday, nextBirthday } from '../lib/dates'
import { addGiftReminder, deleteEvent, saveEvent, type EventInput } from '../lib/api'
import { generateOccurrences, parseRecurrence } from '../lib/recurrence'
import { colorForName } from '../lib/util'
import { swedishHolidays } from '../lib/swedishHolidays'
import EventModal from '../components/EventModal'

interface DisplayEvent {
  key: string
  id: string
  title: string
  description: string
  start: string
  all_day: boolean
  category: FamilyEvent['category']
  gift: boolean
  memberNames: string[]
  responsible: string | null
  color: string
  isOverride?: boolean
}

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

  const memberName = (id: string) => people.find((p) => p.id === id)?.name ?? '?'

  // Expand events for the visible month: one-offs + overrides + recurring occurrences
  const displayEvents = useMemo<DisplayEvent[]>(() => {
    const windowFrom = addDays(startOfMonth(cursor), -7)
    const windowTo = addDays(endOfMonth(cursor), 7)
    const overrides = new Map<string, string[]>()
    for (const e of events) {
      if (e.parent_id && e.occurrence_date) {
        const list = overrides.get(e.parent_id) ?? []
        list.push(e.occurrence_date)
        overrides.set(e.parent_id, list)
      }
    }
    const out: DisplayEvent[] = []
    for (const e of events) {
      const base = {
        id: e.id,
        title: e.title,
        description: e.description,
        all_day: e.all_day,
        category: e.category,
        gift: e.gift ?? false,
        memberNames: (e.member_ids ?? []).map(memberName),
        responsible: e.responsible ?? null,
        color: colorForName(e.responsible) ?? EVENT_CATEGORIES.find((c) => c.value === e.category)?.color ?? '#64748b',
      }
      if (e.parent_id) {
        // single-occurrence override: a normal row on its date
        out.push({ ...base, key: e.id, start: e.start, isOverride: true })
        continue
      }
      const rule = parseRecurrence(e.recurrence)
      if (rule) {
        for (const occ of generateOccurrences(
          e.start,
          e.end,
          e.all_day,
          rule,
          windowFrom,
          windowTo,
          overrides.get(e.id) ?? [],
        )) {
          out.push({ ...base, key: `${e.id}@${occ.date}`, start: occ.start })
        }
      } else {
        out.push({ ...base, key: e.id, start: e.start })
      }
    }
    return out
  }, [events, people, cursor])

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

  // Swedish national holidays for the visible month (grid can spill into
  // adjacent months/years, so compute a little extra)
  const holidays = useMemo(() => {
    const all = [year - 1, year, year + 1].flatMap((y) => swedishHolidays(y))
    const byDate = new Map<string, (typeof all)[number][]>()
    for (const h of all) {
      const list = byDate.get(h.date) ?? []
      list.push(h)
      byDate.set(h.date, list)
    }
    return byDate
  }, [year])

  const eventsForDay = (d: Date) => displayEvents.filter((e) => isSameDay(parseISO(e.start), d))
  const birthdaysForDay = (d: Date) => birthdayEvents.filter((b) => isSameDay(b.date, d))
  const holidaysForDay = (d: Date) => holidays.get(format(d, 'yyyy-MM-dd')) ?? []

  const handleSave = async (data: EventInput) => {
    await saveEvent(editing?.id ?? null, data)
    // gift reminder on the Sunday before (only for new one-off events with gift=yes)
    if (!editing && data.gift && !data.recurrence) {
      await addGiftReminder(data.title, data.start)
    }
  }

  const tooltip = (e: DisplayEvent) =>
    [
      e.title,
      e.description,
      e.memberNames.length ? `👥 ${e.memberNames.join(', ')}` : '',
      e.responsible ? `🎯 ${e.responsible}` : '',
      e.gift ? '🎁 gift expected' : '',
    ]
      .filter(Boolean)
      .join('\n')

  return (
    <div>
      <div className="mb-6 flex items-center justify-between">
        <h1 className="font-display text-2xl">{format(cursor, 'MMMM yyyy')}</h1>
        <div className="flex items-center gap-2">
          <button
            onClick={() => setCursor(new Date(year, month - 1, 1))}
            className="rounded-lg border border-gold/40 p-2 text-cream/70 hover:bg-gold/10"
          >
            <ChevronLeft size={18} />
          </button>
          <button
            onClick={() => setCursor(new Date(new Date().getFullYear(), new Date().getMonth(), 1))}
            className="rounded-lg border border-gold/40 px-3 py-2 text-sm font-medium text-cream/70 hover:bg-gold/10"
          >
            Today
          </button>
          <button
            onClick={() => setCursor(new Date(year, month + 1, 1))}
            className="rounded-lg border border-gold/40 p-2 text-cream/70 hover:bg-gold/10"
          >
            <ChevronRight size={18} />
          </button>
          <button
            onClick={() => setModalDate(new Date())}
            className="btn-primary ml-2 flex items-center gap-1 rounded-lg px-3 py-2 text-sm"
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
              className="px-1 py-2 text-center text-[10px] font-semibold uppercase tracking-wide text-gold/80 sm:px-3 sm:text-xs"
            >
              {d}
            </div>
          ))}
        </div>
        {weeks.map((week, wi) => (
          <div key={wi} className="grid grid-cols-7 border-b border-gold/10 last:border-b-0">
            {week.map((d) => {
              const dayEvents = eventsForDay(d)
              const dayBirthdays = birthdaysForDay(d)
              const dayHolidays = holidaysForDay(d)
              const isRedDay = dayHolidays.some((h) => h.redDay)
              const inMonth = isInMonth(d, year, month)
              return (
                <div
                  key={d.toISOString()}
                  onClick={() => setModalDate(d)}
                  className={`min-h-16 cursor-pointer border-r border-gold/10 p-1 last:border-r-0 hover:bg-gold/10 sm:min-h-28 sm:p-2 ${
                    inMonth ? 'bg-panel' : 'bg-ink/60'
                  }`}
                >
                  <div
                    className={`mb-1 inline-flex h-6 w-6 items-center justify-center rounded-full text-xs sm:h-7 sm:w-7 sm:text-sm ${
                      isToday(d)
                        ? 'btn-primary font-bold'
                        : isRedDay
                          ? 'font-bold text-red-400 ring-1 ring-red-400/50'
                          : inMonth
                            ? 'font-medium text-cream'
                            : 'text-cream/40'
                    }`}
                  >
                    {fmtDay(d)}
                  </div>
                  <div className="flex flex-col gap-1">
                    {dayHolidays.map((h) => (
                      <div
                        key={h.date + h.name}
                        title={`${h.name}${h.redDay ? ' — röd dag (ledig)' : ''}`}
                        className={`truncate rounded-md px-1 py-0.5 text-[10px] font-medium sm:px-1.5 sm:text-xs ${
                          h.redDay
                            ? 'bg-red-500/20 text-red-300 ring-1 ring-red-500/40'
                            : 'bg-sky-500/15 text-sky-200 ring-1 ring-sky-500/30'
                        }`}
                      >
                        🇸🇪 {h.name}
                      </div>
                    ))}
                    {dayBirthdays.map((b) => (
                      <div
                        key={b.person.id}
                        className="truncate rounded-md bg-gold/20 px-1.5 py-0.5 text-xs font-medium text-gold-strong"
                        title={`${b.person.name}'s birthday`}
                      >
                        🎂 {b.person.name}
                      </div>
                    ))}
                    {dayEvents.slice(0, 3).map((e) => (
                      <button
                        key={e.key}
                        onClick={(ev) => {
                          ev.stopPropagation()
                          const original = events.find((x) => x.id === e.id)
                          if (original) setEditing(original)
                        }}
                        className="truncate rounded-md px-1 py-0.5 text-left text-[10px] font-medium text-white sm:px-1.5 sm:text-xs"
                        style={{ backgroundColor: e.color }}
                        title={tooltip(e)}
                      >
                        {e.title}
                      </button>
                    ))}
                    {dayEvents.length > 3 && (
                      <span className="px-1 text-xs text-cream/40">+{dayEvents.length - 3} more</span>
                    )}
                  </div>
                </div>
              )
            })}
          </div>
        ))}
      </div>

      {/* Legend */}
      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-cream/60">
        <span className="inline-flex items-center gap-1.5">
          <span className="inline-block h-2.5 w-2.5 rounded-full bg-red-500/60 ring-1 ring-red-500/60" />
          🇸🇪 röd dag (Swedish holiday, day off)
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="inline-block h-2.5 w-2.5 rounded-full bg-sky-500/50 ring-1 ring-sky-500/50" />
          🇸🇪 helgdag/firande
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="inline-block h-2.5 w-2.5 rounded-full bg-gold/50" />
          🎂 födelsedag
        </span>
      </div>

      {loading && <p className="mt-4 text-sm text-cream/50">Loading events…</p>}

      {(modalDate || editing) && (
        <EventModal
          initialDate={modalDate ?? undefined}
          event={editing}
          people={people}
          allowRecurrence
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
