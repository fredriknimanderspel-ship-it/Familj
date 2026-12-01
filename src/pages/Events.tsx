import { useMemo, useState } from 'react'
import { addDays, format, parseISO } from 'date-fns'
import { CalendarClock, ChevronDown, ChevronRight, Flag, Plus, Repeat, Trash2, Pencil } from 'lucide-react'
import { useEvents, usePeople } from '../lib/hooks'
import {
  addGiftReminder,
  addHolidaysToCalendar,
  createOccurrenceOverride,
  deleteEvent,
  saveEvent,
  type EventInput,
} from '../lib/api'
import { EVENT_CATEGORIES, type FamilyEvent } from '../lib/types'
import { generateOccurrences, parseRecurrence } from '../lib/recurrence'
import { upcomingHolidays, type Holiday } from '../lib/swedishHolidays'
import { colorForName } from '../lib/util'
import EventModal from '../components/EventModal'

type Tab = 'events' | 'recurring' | 'holidays'
type ModalState =
  | { kind: 'oneoff'; event?: FamilyEvent | null }
  | { kind: 'recurring'; event?: FamilyEvent | null }
  | { kind: 'override'; parent: FamilyEvent; occurrenceDate: string }
  | null

export default function EventsPage() {
  const { events, loading } = useEvents()
  const { people } = usePeople()
  const [tab, setTab] = useState<Tab>('events')
  const [modal, setModal] = useState<ModalState>(null)
  const [expanded, setExpanded] = useState<string | null>(null)
  const [holidayMsg, setHolidayMsg] = useState<string | null>(null)

  const memberName = (id: string) => people.find((p) => p.id === id)?.name ?? '?'

  const oneOffs = useMemo(
    () => events.filter((e) => !e.recurrence && !e.parent_id).sort((a, b) => a.start.localeCompare(b.start)),
    [events],
  )
  const recurring = useMemo(
    () => events.filter((e) => !!e.recurrence).sort((a, b) => a.start.localeCompare(b.start)),
    [events],
  )
  const overridesOf = (parentId: string) =>
    events.filter((e) => e.parent_id === parentId && e.occurrence_date).map((e) => e.occurrence_date as string)

  const holidays: Holiday[] = useMemo(() => upcomingHolidays(3), [])

  const handleSave = async (data: EventInput) => {
    if (modal?.kind === 'override') {
      await createOccurrenceOverride(modal.parent.id, modal.occurrenceDate, data)
    } else {
      await saveEvent(modal?.event?.id ?? null, data)
      if (!modal?.event && data.gift && !data.recurrence) {
        await addGiftReminder(data.title, data.start)
      }
    }
  }

  const handleDelete = async (id: string) => {
    if (confirm('Delete this event?')) await deleteEvent(id)
  }

  const addHolidays = async () => {
    setHolidayMsg(null)
    const res = await addHolidaysToCalendar(holidays, events)
    setHolidayMsg(`Added ${res.length} holidays to the calendar (${holidays.length - res.length} already there).`)
  }

  const chipColor = (e: FamilyEvent) =>
    colorForName(e.responsible) ?? EVENT_CATEGORIES.find((c) => c.value === e.category)?.color ?? '#64748b'

  const occurrenceList = (e: FamilyEvent) => {
    const rule = parseRecurrence(e.recurrence)
    if (!rule) return []
    const now = new Date()
    return generateOccurrences(e.start, e.end, e.all_day, rule, now, addDays(now, 365), overridesOf(e.id))
  }

  return (
    <div>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-display text-2xl">Events</h1>
        <div className="flex gap-2">
          {(
            [
              ['events', 'Events'],
              ['recurring', 'Recurring'],
              ['holidays', 'National holidays'],
            ] as [Tab, string][]
          ).map(([t, label]) => (
            <button
              key={t}
              onClick={() => setTab(t)}
              className={`rounded-lg border px-3 py-2 text-sm font-medium ${
                tab === t
                  ? 'border-gold bg-gold/15 text-gold-strong'
                  : 'border-gold/30 text-cream/70 hover:bg-gold/10'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* ── One-off events ─────────────────────────────── */}
      {tab === 'events' && (
        <div>
          <div className="mb-4">
            <button
              onClick={() => setModal({ kind: 'oneoff' })}
              className="btn-primary flex items-center gap-1 rounded-lg px-3 py-2 text-sm"
            >
              <Plus size={16} /> Add event
            </button>
          </div>
          <EventList
            events={oneOffs}
            people={people}
            loading={loading}
            onEdit={(e) => setModal({ kind: 'oneoff', event: e })}
            onDelete={handleDelete}
            chipColor={chipColor}
            memberName={memberName}
            emptyText="No one-off events yet — dinners, outings, parties…"
          />
        </div>
      )}

      {/* ── Recurring events ───────────────────────────── */}
      {tab === 'recurring' && (
        <div>
          <div className="mb-4">
            <button
              onClick={() => setModal({ kind: 'recurring' })}
              className="btn-primary flex items-center gap-1 rounded-lg px-3 py-2 text-sm"
            >
              <Plus size={16} /> Add recurring event
            </button>
          </div>
          {loading && <p className="text-sm text-cream/50">Loading…</p>}
          <div className="flex flex-col gap-3">
            {recurring.map((e) => {
              const rule = parseRecurrence(e.recurrence)
              const isOpen = expanded === e.id
              const occ = isOpen ? occurrenceList(e) : []
              return (
                <div key={e.id} className="rounded-2xl border border-gold/25 bg-panel p-4">
                  <div className="flex flex-wrap items-center gap-3">
                    <button
                      onClick={() => setExpanded(isOpen ? null : e.id)}
                      className="text-cream/50 hover:text-gold"
                    >
                      {isOpen ? <ChevronDown size={18} /> : <ChevronRight size={18} />}
                    </button>
                    <span
                      className="h-8 w-1.5 rounded-full"
                      style={{ backgroundColor: chipColor(e) }}
                    />
                    <div className="min-w-0 flex-1">
                      <div className="truncate font-medium text-cream">
                        <Repeat size={14} className="mr-1 inline text-gold" />
                        {e.title}
                      </div>
                      <div className="text-xs text-cream/60">
                        {rule ? `${rule.freq} ×${rule.interval}` : ''}
                        {e.all_day ? ' · all day' : ` · ${format(parseISO(e.start), 'HH:mm')}`}
                        {e.responsible ? ` · 🎯 ${e.responsible}` : ''}
                        {(e.member_ids ?? []).length
                          ? ` · 👥 ${e.member_ids.map(memberName).join(', ')}`
                          : ''}
                      </div>
                    </div>
                    <button
                      onClick={() => setModal({ kind: 'recurring', event: e })}
                      className="rounded-md p-1.5 text-cream/40 hover:bg-gold/10 hover:text-gold"
                    >
                      <Pencil size={15} />
                    </button>
                    <button
                      onClick={() => handleDelete(e.id)}
                      className="rounded-md p-1.5 text-cream/40 hover:bg-red-500/10 hover:text-red-400"
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                  {isOpen && (
                    <div className="mt-3 border-t border-gold/10 pt-3">
                      <div className="mb-2 text-xs font-semibold uppercase tracking-wide text-gold/80">
                        Next 365 days ({occ.length} occurrences)
                      </div>
                      <div className="flex flex-col gap-1.5">
                        {occ.map((o) => (
                          <div
                            key={o.date}
                            className="flex items-center gap-3 rounded-lg bg-ink/60 px-3 py-1.5 text-sm"
                          >
                            <span className="w-24 font-medium text-cream">
                              {format(parseISO(o.date + 'T12:00:00'), 'EEE d MMM yyyy')}
                            </span>
                            {!e.all_day && (
                              <span className="text-cream/60">{format(parseISO(o.start), 'HH:mm')}</span>
                            )}
                            <span className="flex-1" />
                            <button
                              onClick={() =>
                                setModal({ kind: 'override', parent: e, occurrenceDate: o.date })
                              }
                              className="rounded-md border border-gold/40 px-2 py-0.5 text-xs text-gold hover:bg-gold/10"
                            >
                              Edit this occurrence
                            </button>
                          </div>
                        ))}
                        {occ.length === 0 && (
                          <p className="text-sm text-cream/40">No occurrences in the next 365 days.</p>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              )
            })}
            {!loading && recurring.length === 0 && (
              <p className="rounded-xl border border-dashed border-gold/30 p-8 text-center text-cream/40">
                No recurring events yet — weekly dinners, training, etc.
              </p>
            )}
          </div>
        </div>
      )}

      {/* ── Swedish national holidays ──────────────────── */}
      {tab === 'holidays' && (
        <div>
          <div className="mb-4 flex items-center gap-3">
            <button onClick={addHolidays} className="btn-primary rounded-lg px-3 py-2 text-sm">
              Add next 3 years to calendar
            </button>
            {holidayMsg && <span className="text-sm text-green-400">{holidayMsg}</span>}
          </div>
          <div className="overflow-hidden rounded-2xl border border-gold/25 bg-panel">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-gold/25 bg-ink/60 text-xs uppercase tracking-wide text-gold/80">
                  <th className="px-4 py-3 font-semibold">Date</th>
                  <th className="px-4 py-3 font-semibold">Holiday</th>
                  <th className="px-4 py-3 font-semibold">Red day</th>
                </tr>
              </thead>
              <tbody>
                {holidays.map((h) => (
                  <tr key={h.date + h.name} className="border-b border-gold/10 last:border-b-0 hover:bg-gold/5">
                    <td className="px-4 py-2.5 font-medium text-cream">
                      {format(parseISO(h.date + 'T12:00:00'), 'EEE d MMM yyyy')}
                    </td>
                    <td className="px-4 py-2.5 text-cream/80">
                      <Flag size={13} className="mr-1 inline text-gold" />
                      {h.name}
                    </td>
                    <td className="px-4 py-2.5">
                      {h.redDay ? (
                        <span className="rounded-full bg-red-500/20 px-2 py-0.5 text-xs font-semibold text-red-400">
                          🔴 Röd dag
                        </span>
                      ) : (
                        <span className="text-xs text-cream/40">—</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-2 text-xs text-cream/40">
            Easter-based days (påsk, fettisdag, pingst…) are computed per year. Red days are also
            added to the calendar in red when you click the button above.
          </p>
        </div>
      )}

      {/* ── Modal ──────────────────────────────────────── */}
      {modal && (
        <EventModal
          event={modal.kind === 'override' ? null : modal.event ?? null}
          people={people}
          allowRecurrence={modal.kind === 'recurring'}
          overrideOf={
            modal.kind === 'override'
              ? { parent: modal.parent, occurrenceDate: modal.occurrenceDate }
              : undefined
          }
          onClose={() => setModal(null)}
          onSave={handleSave}
          onDelete={
            modal.kind !== 'override' && modal.event
              ? async (id) => {
                  await deleteEvent(id)
                }
              : undefined
          }
        />
      )}
    </div>
  )
}

function EventList({
  events,
  loading,
  onEdit,
  onDelete,
  chipColor,
  memberName,
  emptyText,
}: {
  events: FamilyEvent[]
  people: import('../lib/types').Person[]
  loading: boolean
  onEdit: (e: FamilyEvent) => void
  onDelete: (id: string) => void
  chipColor: (e: FamilyEvent) => string
  memberName: (id: string) => string
  emptyText: string
}) {
  if (loading) return <p className="text-sm text-cream/50">Loading…</p>
  if (events.length === 0)
    return (
      <p className="rounded-xl border border-dashed border-gold/30 p-8 text-center text-cream/40">
        {emptyText}
      </p>
    )
  return (
    <div className="flex flex-col gap-3">
      {events.map((e) => (
        <div key={e.id} className="flex flex-wrap items-center gap-3 rounded-2xl border border-gold/25 bg-panel p-4">
          <span className="h-8 w-1.5 rounded-full" style={{ backgroundColor: chipColor(e) }} />
          <div className="min-w-0 flex-1">
            <div className="truncate font-medium text-cream">
              <CalendarClock size={14} className="mr-1 inline text-gold" />
              {e.title}
              {e.gift && <span className="ml-2" title="Gift expected — reminder added the Sunday before">🎁</span>}
            </div>
            <div className="text-xs text-cream/60">
              {format(parseISO(e.start), 'EEE d MMM yyyy')}
              {!e.all_day && ` · ${format(parseISO(e.start), 'HH:mm')}`}
              {e.description && ` · ${e.description}`}
            </div>
            <div className="mt-1 flex flex-wrap gap-1.5 text-xs">
              {(e.member_ids ?? []).map((id) => (
                <span key={id} className="rounded-full bg-gold/15 px-2 py-0.5 text-gold-strong">
                  👤 {memberName(id)}
                </span>
              ))}
              {e.responsible && (
                <span
                  className="rounded-full px-2 py-0.5 font-medium text-white"
                  style={{ backgroundColor: colorForName(e.responsible) ?? '#64748b' }}
                >
                  🎯 {e.responsible}
                </span>
              )}
            </div>
          </div>
          <button
            onClick={() => onEdit(e)}
            className="rounded-md p-1.5 text-cream/40 hover:bg-gold/10 hover:text-gold"
          >
            <Pencil size={15} />
          </button>
          <button
            onClick={() => onDelete(e.id)}
            className="rounded-md p-1.5 text-cream/40 hover:bg-red-500/10 hover:text-red-400"
          >
            <Trash2 size={15} />
          </button>
        </div>
      ))}
    </div>
  )
}
