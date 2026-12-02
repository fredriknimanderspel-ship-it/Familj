import { useMemo, useState } from 'react'
import {
  addDays,
  endOfMonth,
  format,
  isSameDay,
  parseISO,
  startOfDay,
  startOfMonth,
  startOfWeek,
} from 'date-fns'
import { ChevronLeft, ChevronRight, Plus } from 'lucide-react'
import { useEvents, usePeople } from '../lib/hooks'
import { EVENT_CATEGORIES, type FamilyEvent } from '../lib/types'
import { WEEKDAYS, fmtDay, fmtTime, getMonthGrid, isInMonth, isToday, nextBirthday, splitName } from '../lib/dates'
import { addGiftReminder, deleteEvent, saveEvent, type EventInput } from '../lib/api'
import { generateOccurrences, parseRecurrence } from '../lib/recurrence'
import { colorForName } from '../lib/util'
import { swedishHolidays } from '../lib/swedishHolidays'
import { swedishNamedays, namedayMatches } from '../lib/swedishNamedays'
import { notify } from '../lib/push'
import { useAuth } from '../context/AuthContext'
import EventModal from '../components/EventModal'

interface DisplayEvent {
  key: string
  id: string
  title: string
  description: string
  start: string
  end: string | null
  all_day: boolean
  category: FamilyEvent['category']
  gift: boolean
  memberNames: string[]
  responsible: string | null
  color: string
  isOverride?: boolean
}

type View = 'month' | 'week'

// Week view time grid: 06:00–23:00
const WEEK_HOURS = Array.from({ length: 18 }, (_, i) => i + 6)
const HOUR_PX = 44
const DAY_START_MIN = 6 * 60
const DAY_END_MIN = 24 * 60

export default function CalendarPage() {
  const { events, loading } = useEvents()
  const { people } = usePeople()
  const { user } = useAuth()
  const [view, setView] = useState<View>('month')
  const [cursor, setCursor] = useState(() => {
    const n = new Date()
    return new Date(n.getFullYear(), n.getMonth(), 1)
  })
  const [modalDate, setModalDate] = useState<Date | null>(null)
  const [editing, setEditing] = useState<FamilyEvent | null>(null)

  const year = cursor.getFullYear()
  const month = cursor.getMonth()
  const weekStart = useMemo(() => startOfWeek(cursor, { weekStartsOn: 1 }), [cursor])
  const weekDays = useMemo(() => Array.from({ length: 7 }, (_, i) => addDays(weekStart, i)), [weekStart])
  const weeks = useMemo(() => getMonthGrid(year, month), [year, month])

  // Expansion window depends on the active view
  const [windowFrom, windowTo] = useMemo(() => {
    if (view === 'week') return [addDays(weekStart, -7), addDays(weekStart, 13)]
    return [addDays(startOfMonth(cursor), -7), addDays(endOfMonth(cursor), 7)]
  }, [view, weekStart, cursor])

  const memberName = (id: string) => people.find((p) => p.id === id)?.name ?? '?'

  // Expand events for the visible window: one-offs + overrides + recurring occurrences
  const displayEvents = useMemo<DisplayEvent[]>(() => {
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
        end: e.end ?? null,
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
          out.push({ ...base, end: occ.end, key: `${e.id}@${occ.date}`, start: occ.start })
        }
      } else {
        out.push({ ...base, key: e.id, start: e.start })
      }
    }
    return out
  }, [events, people, windowFrom, windowTo])

  // Birthday pseudo-events inside the visible window
  const birthdayEvents = useMemo(() => {
    return people.flatMap((p) => {
      const next = nextBirthday(p.birth_date)
      if (next >= startOfDay(windowFrom) && next <= windowTo) {
        return [{ person: p, date: next }]
      }
      return []
    })
  }, [people, windowFrom, windowTo])

  // Swedish national holidays (grid can spill across months/years, so compute extra)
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

  /** Effective last covered day of an event (an end exactly at midnight ends the day before). */
  const endDayOf = (e: DisplayEvent) => {
    if (!e.end) return startOfDay(parseISO(e.start))
    const en = parseISO(e.end)
    if (en.getHours() === 0 && en.getMinutes() === 0) return startOfDay(addDays(en, -1))
    return startOfDay(en)
  }
  /** Does this event cover this calendar day at all (multi-day events cover every day in between)? */
  const coversDay = (e: DisplayEvent, d: Date) => {
    const dd = startOfDay(d)
    return startOfDay(parseISO(e.start)) <= dd && dd <= endDayOf(e)
  }
  /** True when the event spans more than one calendar day. */
  const spansDays = (e: DisplayEvent) => endDayOf(e) > startOfDay(parseISO(e.start))

  // Month view: every event covering the day (multi-day events appear on each date)
  // Swedish namedays matching a first name of anyone in People
  const namedays = useMemo(() => {
    const all = [year - 1, year, year + 1].flatMap((y) => swedishNamedays(y))
    return new Map(all.map((n) => [n.date, n.names]))
  }, [year])
  const namedaysForDay = (d: Date) => {
    const names = namedays.get(format(d, 'yyyy-MM-dd')) ?? []
    return people
      .filter((p) => namedayMatches(splitName(p.name).first, names))
      .map((p) => ({ person: p, names }))
  }

  const eventsForDay = (d: Date) => displayEvents.filter((e) => coversDay(e, d))
  // Week view: all-day / multi-day events go in the top strip, single-day timed ones in the grid
  const allDayEventsForDay = (d: Date) =>
    displayEvents.filter((e) => coversDay(e, d) && (e.all_day || spansDays(e)))
  const timedEventsForDay = (d: Date) =>
    displayEvents.filter(
      (e) => coversDay(e, d) && !e.all_day && !spansDays(e) && isSameDay(parseISO(e.start), d),
    )
  const birthdaysForDay = (d: Date) => birthdayEvents.filter((b) => isSameDay(b.date, d))
  const holidaysForDay = (d: Date) => holidays.get(format(d, 'yyyy-MM-dd')) ?? []

  const step = (dir: 1 | -1) => {
    if (view === 'week') setCursor((c) => addDays(c, dir * 7))
    else setCursor(new Date(year, month + dir, 1))
  }

  const handleSave = async (data: EventInput) => {
    await saveEvent(editing?.id ?? null, data)
    // gift reminder on the Sunday before (only for new one-off events with gift=yes)
    if (!editing && data.gift && !data.recurrence) {
      await addGiftReminder(data.title, data.start)
    }
    void notify(editing ? 'Event updated' : 'New event', `${data.title} · ${format(parseISO(data.start), 'd MMM HH:mm')}`, user?.id)
  }

  const tooltip = (e: DisplayEvent) =>
    [
      e.title,
      !e.all_day
        ? `${format(parseISO(e.start), 'd MMM HH:mm')}${e.end ? ` – ${format(parseISO(e.end), spansDays(e) ? 'd MMM HH:mm' : 'HH:mm')}` : ''}`
        : '',
      e.description,
      e.memberNames.length ? `👥 ${e.memberNames.join(', ')}` : '',
      e.responsible ? `🎯 ${e.responsible}` : '',
      e.gift ? '🎁 gift expected' : '',
    ]
      .filter(Boolean)
      .join('\n')

  const openEditor = (e: DisplayEvent) => {
    const original = events.find((x) => x.id === e.id)
    if (original) setEditing(original)
  }

  const title =
    view === 'month'
      ? format(cursor, 'MMMM yyyy')
      : `${format(weekStart, 'd MMM')} – ${format(addDays(weekStart, 6), 'd MMM yyyy')}`

  return (
    <div>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-2">
        <h1 className="font-display text-2xl">{title}</h1>
        <div className="flex flex-wrap items-center gap-2">
          {/* view toggle */}
          <div className="flex rounded-lg border border-gold/40 p-0.5">
            {(['month', 'week'] as const).map((v) => (
              <button
                key={v}
                onClick={() => setView(v)}
                className={`rounded-md px-3 py-1.5 text-sm capitalize ${
                  view === v ? 'btn-primary' : 'text-cream/60 hover:text-cream'
                }`}
              >
                {v}
              </button>
            ))}
          </div>
          <button
            onClick={() => step(-1)}
            className="rounded-lg border border-gold/40 p-2 text-cream/70 hover:bg-gold/10"
          >
            <ChevronLeft size={18} />
          </button>
          <button
            onClick={() => setCursor(new Date())}
            className="rounded-lg border border-gold/40 px-3 py-2 text-sm font-medium text-cream/70 hover:bg-gold/10"
          >
            Today
          </button>
          <button
            onClick={() => step(1)}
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

      {view === 'month' && (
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
                const dayNamedays = namedaysForDay(d)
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
                      {dayNamedays.map((n) => (
                        <div
                          key={n.person.id}
                          className="truncate rounded-md bg-violet-500/20 px-1.5 py-0.5 text-xs font-medium text-violet-200 ring-1 ring-violet-500/40"
                          title={`Namnsdag: ${n.names.join(', ')}`}
                        >
                          🎉 {splitName(n.person.name).first} - Nameday
                        </div>
                      ))}
                      {dayEvents.slice(0, 3).map((e) => (
                        <button
                          key={e.key}
                          onClick={(ev) => {
                            ev.stopPropagation()
                            openEditor(e)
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
      )}

      {view === 'week' && (
        <div className="overflow-hidden rounded-2xl border border-gold/25 bg-panel">
          {/* day headers */}
          <div className="grid min-w-[640px] grid-cols-[44px_repeat(7,minmax(0,1fr))] border-b border-gold/25 bg-ink">
            <div />
            {weekDays.map((d, i) => {
              const dayHolidays = holidaysForDay(d)
              const isRedDay = dayHolidays.some((h) => h.redDay)
              return (
                <div key={d.toISOString()} className="border-l border-gold/10 px-1 py-2 text-center">
                  <div className="text-[10px] font-semibold uppercase tracking-wide text-gold/80">
                    {WEEKDAYS[i]}
                  </div>
                  <div
                    className={`mx-auto mt-0.5 inline-flex h-6 w-6 items-center justify-center rounded-full text-xs sm:h-7 sm:w-7 sm:text-sm ${
                      isToday(d)
                        ? 'btn-primary font-bold'
                        : isRedDay
                          ? 'font-bold text-red-400 ring-1 ring-red-400/50'
                          : 'font-medium text-cream'
                    }`}
                  >
                    {fmtDay(d)}
                  </div>
                </div>
              )
            })}
          </div>
          {/* all-day strip */}
          <div className="grid min-w-[640px] grid-cols-[44px_repeat(7,minmax(0,1fr))] border-b border-gold/25 bg-ink/60">
            <div className="px-1 py-1 text-right text-[9px] text-cream/40">all-day</div>
            {weekDays.map((d) => (
              <div
                key={d.toISOString()}
                onClick={() => setModalDate(d)}
                className="flex min-h-10 cursor-pointer flex-col gap-0.5 border-l border-gold/10 p-0.5"
              >
                {holidaysForDay(d).map((h) => (
                  <div
                    key={h.date + h.name}
                    title={`${h.name}${h.redDay ? ' — röd dag (ledig)' : ''}`}
                    className={`truncate rounded px-1 py-0.5 text-[10px] font-medium ${
                      h.redDay
                        ? 'bg-red-500/20 text-red-300 ring-1 ring-red-500/40'
                        : 'bg-sky-500/15 text-sky-200 ring-1 ring-sky-500/30'
                    }`}
                  >
                    🇸🇪 {h.name}
                  </div>
                ))}
                {birthdaysForDay(d).map((b) => (
                  <div
                    key={b.person.id}
                    className="truncate rounded bg-gold/20 px-1 py-0.5 text-[10px] font-medium text-gold-strong"
                    title={`${b.person.name}'s birthday`}
                  >
                    🎂 {b.person.name}
                  </div>
                ))}
                {namedaysForDay(d).map((n) => (
                  <div
                    key={n.person.id}
                    className="truncate rounded bg-violet-500/20 px-1 py-0.5 text-[10px] font-medium text-violet-200 ring-1 ring-violet-500/40"
                    title={`Namnsdag: ${n.names.join(', ')}`}
                  >
                    🎉 {splitName(n.person.name).first} - Nameday
                  </div>
                ))}
                {allDayEventsForDay(d).map((e) => (
                  <button
                    key={e.key}
                    onClick={(ev) => {
                      ev.stopPropagation()
                      openEditor(e)
                    }}
                    className="truncate rounded px-1 py-0.5 text-left text-[10px] font-medium text-white"
                    style={{ backgroundColor: e.color }}
                    title={tooltip(e)}
                  >
                    {e.title}
                  </button>
                ))}
              </div>
            ))}
          </div>
          {/* time grid */}
          <div className="max-h-[70vh] overflow-auto">
            <div className="grid min-w-[640px] grid-cols-[44px_repeat(7,minmax(0,1fr))]">
              {/* hour gutter */}
              <div>
                {WEEK_HOURS.map((h) => (
                  <div
                    key={h}
                    className="border-t border-gold/5 pr-1 text-right text-[9px] leading-none text-cream/40"
                    style={{ height: HOUR_PX }}
                  >
                    {String(h).padStart(2, '0')}:00
                  </div>
                ))}
              </div>
              {/* day columns with absolutely positioned events */}
              {weekDays.map((d) => (
                <div
                  key={d.toISOString()}
                  className="relative border-l border-gold/10"
                  style={{ height: WEEK_HOURS.length * HOUR_PX }}
                  onClick={() => setModalDate(d)}
                >
                  {WEEK_HOURS.map((h) => (
                    <div key={h} className="border-t border-gold/5" style={{ height: HOUR_PX }} />
                  ))}
                  {timedEventsForDay(d).map((e) => {
                    const s = parseISO(e.start)
                    const startMin = s.getHours() * 60 + s.getMinutes()
                    const endMin = e.end
                      ? (() => {
                          const en = parseISO(e.end)
                          return en.getHours() * 60 + en.getMinutes()
                        })()
                      : startMin + 60
                    const cStart = Math.max(startMin, DAY_START_MIN)
                    const cEnd = Math.min(Math.max(endMin, cStart + 30), DAY_END_MIN)
                    const top = ((cStart - DAY_START_MIN) / (DAY_END_MIN - DAY_START_MIN)) * 100
                    const height = Math.max(
                      ((cEnd - cStart) / (DAY_END_MIN - DAY_START_MIN)) * 100,
                      3,
                    )
                    return (
                      <button
                        key={e.key}
                        onClick={(ev) => {
                          ev.stopPropagation()
                          openEditor(e)
                        }}
                        className="absolute left-0.5 right-0.5 z-10 overflow-hidden rounded-md px-1 py-0.5 text-left text-[10px] font-medium leading-tight text-white shadow-sm"
                        style={{
                          top: `${top}%`,
                          height: `${height}%`,
                          backgroundColor: e.color,
                        }}
                        title={tooltip(e)}
                      >
                        <span className="block truncate font-semibold">
                          {fmtTime(e.start)} {e.title}
                        </span>
                      </button>
                    )
                  })}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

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
        <span className="inline-flex items-center gap-1.5">
          <span className="inline-block h-2.5 w-2.5 rounded-full bg-violet-500/50 ring-1 ring-violet-500/50" />
          🎉 namnsdag (person from People)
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
