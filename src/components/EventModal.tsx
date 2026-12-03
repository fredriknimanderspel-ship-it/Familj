import { useEffect, useState } from 'react'
import { X } from 'lucide-react'
import { format } from 'date-fns'
import type { EventCategory, FamilyEvent, Person } from '../lib/types'
import { EVENT_CATEGORIES } from '../lib/types'
import { toLocalInputValue } from '../lib/dates'
import DateInput from './DateInput'
import { parseRecurrence, serializeRecurrence, type RecurrenceFreq, type RecurrenceRule } from '../lib/recurrence'
import type { EventInput } from '../lib/api'
import { errText } from '../lib/util'

interface Props {
  initialDate?: Date
  event?: FamilyEvent | null
  people: Person[]
  allowRecurrence?: boolean
  /** When set, saving creates an override for this single occurrence of a recurring event. */
  overrideOf?: { parent: FamilyEvent; occurrenceDate: string }
  onClose: () => void
  onSave: (data: EventInput) => Promise<void>
  onDelete?: (id: string) => Promise<void>
}

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']

export default function EventModal({
  initialDate,
  event,
  people,
  allowRecurrence = false,
  overrideOf,
  onClose,
  onSave,
  onDelete,
}: Props) {
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [start, setStart] = useState('')
  const [end, setEnd] = useState('')
  const [allDay, setAllDay] = useState(false)
  const [category, setCategory] = useState<EventCategory>('family')
  const [gift, setGift] = useState(false)
  const [memberIds, setMemberIds] = useState<string[]>([])
  const [responsible, setResponsible] = useState<string>('')
  const [recurring, setRecurring] = useState(false)
  const [freq, setFreq] = useState<RecurrenceFreq>('weekly')
  const [interval, setInterval] = useState(1)
  const [byweekday, setByweekday] = useState<number[]>([])
  const [ends, setEnds] = useState<'never' | 'count' | 'until'>('never')
  const [count, setCount] = useState(10)
  const [until, setUntil] = useState('')
  const [reminderEnabled, setReminderEnabled] = useState(true)
  const [reminderDays, setReminderDays] = useState(0)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)

  useEffect(() => {
    const src = overrideOf?.parent ?? event
    if (src) {
      setTitle(src.title)
      setDescription(src.description)
      if (overrideOf) {
        // editing a single occurrence: same time of day, but on the occurrence date
        const base = new Date(src.start)
        const [y, m, d] = overrideOf.occurrenceDate.split('-').map(Number)
        const s = new Date(y, m - 1, d, base.getHours(), base.getMinutes())
        setStart(toLocalInputValue(s))
        setEnd(src.end ? toLocalInputValue(new Date(src.end)) : '')
      } else {
        setStart(toLocalInputValue(new Date(src.start)))
        setEnd(src.end ? toLocalInputValue(new Date(src.end)) : '')
      }
      setAllDay(src.all_day)
      setCategory(src.category)
      setGift(src.gift ?? false)
      setMemberIds(src.member_ids ?? [])
      setResponsible(src.responsible ?? '')
      const rule = parseRecurrence(src.recurrence)
      setRecurring(!!rule)
      if (rule) {
        setFreq(rule.freq)
        setInterval(rule.interval)
        setByweekday(rule.byweekday ?? [new Date(src.start).getDay()])
        setEnds(rule.ends)
        setCount(rule.count ?? 10)
        setUntil(rule.until ?? '')
      }
      setReminderEnabled(src.reminder_enabled ?? true)
      setReminderDays(src.reminder_days_before ?? 0)
    } else if (initialDate) {
      const d = new Date(initialDate)
      d.setHours(18, 0, 0, 0)
      setStart(toLocalInputValue(d))
      const e = new Date(d)
      e.setHours(19, 0, 0, 0)
      setEnd(toLocalInputValue(e))
      setAllDay(false)
    }
  }, [event, initialDate, overrideOf])

  const toggleMember = (id: string) =>
    setMemberIds((m) => (m.includes(id) ? m.filter((x) => x !== id) : [...m, id]))

  const toggleWeekday = (d: number) =>
    setByweekday((w) => (w.includes(d) ? w.filter((x) => x !== d) : [...w, d].sort()))

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!title.trim() || !start) return
    setBusy(true)
    const rule: RecurrenceRule | null = recurring
      ? {
          freq,
          interval: Math.max(1, interval || 1),
          byweekday: freq === 'weekly' ? byweekday : undefined,
          ends,
          count: ends === 'count' ? count : undefined,
          until: ends === 'until' ? until : undefined,
        }
      : null
    setErr(null)
    try {
      await onSave({
        title: title.trim(),
        description: description.trim(),
        start: new Date(start).toISOString(),
        end: end ? new Date(end).toISOString() : null,
        all_day: allDay,
        category,
        gift,
        member_ids: memberIds,
        responsible: responsible || null,
        recurrence: rule && !overrideOf ? serializeRecurrence(rule) : null,
        parent_id: overrideOf?.parent.id ?? (event?.parent_id ?? null),
        occurrence_date: overrideOf?.occurrenceDate ?? null,
        reminder_enabled: reminderEnabled,
        reminder_days_before: reminderDays,
      })
      setBusy(false)
      onClose()
    } catch (e) {
      setBusy(false)
      setErr(errText(e))
    }
  }

  const inputCls =
    'rounded-lg border border-gold/40 bg-ink/60 px-3 py-2 text-sm text-cream outline-none placeholder:text-cream/40 focus:border-gold focus:ring-2 focus:ring-gold/30'

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
      onClick={onClose}
    >
      <div
        className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-gold/25 bg-panel p-6 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-center justify-between">
          <h2 className="font-display text-lg">
            {overrideOf ? `Edit occurrence ${overrideOf.occurrenceDate}` : event ? 'Edit event' : 'New event'}
          </h2>
          <button onClick={onClose} className="text-cream/40 hover:text-cream">
            <X size={20} />
          </button>
        </div>
        <form onSubmit={submit} className="flex flex-col gap-3">
          <input
            autoFocus
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Event"
            className={inputCls}
          />
          <textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Description (optional)"
            rows={2}
            className={inputCls}
          />
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="flex flex-col gap-1 text-xs font-medium text-cream/60">
              Start
              {allDay ? (
                <DateInput
                  value={start.slice(0, 10)}
                  onChange={(iso) => setStart(iso ? `${iso}T00:00` : '')}
                  required
                  className={inputCls}
                />
              ) : (
                <input
                  type="datetime-local"
                  required
                  value={start}
                  onChange={(e) => setStart(e.target.value)}
                  className={inputCls}
                />
              )}
            </label>
            <label className="flex flex-col gap-1 text-xs font-medium text-cream/60">
              End
              {allDay ? (
                <DateInput
                  value={end ? end.slice(0, 10) : ''}
                  onChange={(iso) => setEnd(iso ? `${iso}T23:59` : '')}
                  className={inputCls}
                />
              ) : (
                <input
                  type="datetime-local"
                  value={end}
                  onChange={(e) => setEnd(e.target.value)}
                  className={inputCls}
                />
              )}
            </label>
          </div>
          <label className="flex items-center gap-2 text-sm text-cream/80">
            <input
              type="checkbox"
              checked={allDay}
              onChange={(e) => setAllDay(e.target.checked)}
              className="h-4 w-4 rounded border-gold/40 bg-ink text-gold"
            />
            All-day event
          </label>

          <div className="flex flex-wrap gap-2">
            {EVENT_CATEGORIES.map((c) => (
              <button
                key={c.value}
                type="button"
                onClick={() => setCategory(c.value)}
                className={`rounded-full border px-3 py-1 text-xs font-medium ${
                  category === c.value
                    ? 'border-transparent text-white'
                    : 'border-gold/40 text-cream/70 hover:bg-gold/10'
                }`}
                style={category === c.value ? { backgroundColor: c.color } : undefined}
              >
                {c.label}
              </button>
            ))}
          </div>

          {/* Gift */}
          <label className="flex items-center gap-2 text-sm text-cream/80">
            <input
              type="checkbox"
              checked={gift}
              onChange={(e) => setGift(e.target.checked)}
              className="h-4 w-4 rounded border-gold/40 bg-ink text-gold"
            />
            🎁 Gift expected — add a reminder the Sunday before
          </label>

          {/* Push reminder */}
          <div className="flex flex-wrap items-center gap-2">
            <label className="flex items-center gap-2 text-sm text-cream/80">
              🔔 Push reminder
              <select
                value={reminderEnabled ? 'yes' : 'no'}
                onChange={(e) => setReminderEnabled(e.target.value === 'yes')}
                className={`${inputCls} w-auto`}
              >
                <option value="yes">Yes</option>
                <option value="no">No</option>
              </select>
            </label>
            {reminderEnabled && (
              <label className="flex items-center gap-2 text-sm text-cream/80">
                <select
                  value={reminderDays}
                  onChange={(e) => setReminderDays(Number(e.target.value))}
                  className={`${inputCls} w-auto`}
                >
                  <option value={0}>Same day</option>
                  {[1, 2, 3, 4, 5, 6, 7].map((d) => (
                    <option key={d} value={d}>
                      {d} day{d > 1 ? 's' : ''} before
                    </option>
                  ))}
                </select>
              </label>
            )}
          </div>

          {/* Family members (multi-select) */}
          <div>
            <div className="mb-1 text-xs font-medium text-cream/60">Family members</div>
            <div className="flex flex-wrap gap-2">
              {people.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => toggleMember(p.id)}
                  className={`rounded-full border px-3 py-1 text-xs font-medium ${
                    memberIds.includes(p.id)
                      ? 'border-gold bg-gold/20 text-gold-strong'
                      : 'border-gold/40 text-cream/70 hover:bg-gold/10'
                  }`}
                >
                  {p.name}
                </button>
              ))}
              {people.length === 0 && (
                <span className="text-xs text-cream/40">
                  Add people on the Birthdays page first.
                </span>
              )}
            </div>
          </div>

          {/* Responsible */}
          <label className="flex flex-col gap-1 text-xs font-medium text-cream/60">
            Responsible
            <select
              value={responsible}
              onChange={(e) => setResponsible(e.target.value)}
              className={inputCls}
            >
              <option value="">— none —</option>
              {(people.some((p) => p.responsible)
                ? people.filter((p) => p.responsible)
                : people
              ).map((p) => (
                <option key={p.id} value={p.name}>
                  {p.name}
                </option>
              ))}
            </select>
          </label>

          {/* Recurrence */}
          {allowRecurrence && !overrideOf && (
            <div className="rounded-xl border border-gold/25 bg-ink/50 p-3">
              <label className="flex items-center gap-2 text-sm text-cream/80">
                <input
                  type="checkbox"
                  checked={recurring}
                  onChange={(e) => setRecurring(e.target.checked)}
                  className="h-4 w-4 rounded border-gold/40 bg-ink text-gold"
                />
                Recurring event
              </label>
              {recurring && (
                <div className="mt-3 flex flex-col gap-3">
                  <div className="flex items-center gap-2">
                    <span className="text-sm text-cream/70">Every</span>
                    <input
                      type="number"
                      min={1}
                      value={interval}
                      onChange={(e) => setInterval(Number(e.target.value) || 1)}
                      className="w-16 rounded-lg border border-gold/40 bg-ink/60 px-2 py-1 text-sm text-cream outline-none"
                    />
                    <select
                      value={freq}
                      onChange={(e) => setFreq(e.target.value as RecurrenceFreq)}
                      className="rounded-lg border border-gold/40 bg-ink/60 px-2 py-1 text-sm text-cream outline-none"
                    >
                      <option value="daily">day(s)</option>
                      <option value="weekly">week(s)</option>
                      <option value="monthly">month(s)</option>
                      <option value="yearly">year(s)</option>
                    </select>
                  </div>
                  {freq === 'weekly' && (
                    <div className="flex flex-wrap gap-1.5">
                      {WEEKDAYS.map((d, i) => (
                        <button
                          key={d}
                          type="button"
                          onClick={() => toggleWeekday(i)}
                          className={`rounded-md border px-2 py-1 text-xs ${
                            byweekday.includes(i)
                              ? 'border-gold bg-gold/20 text-gold-strong'
                              : 'border-gold/30 text-cream/60 hover:bg-gold/10'
                          }`}
                        >
                          {d}
                        </button>
                      ))}
                    </div>
                  )}
                  <div className="flex items-center gap-2">
                    <span className="text-sm text-cream/70">Ends</span>
                    <select
                      value={ends}
                      onChange={(e) => setEnds(e.target.value as 'never' | 'count' | 'until')}
                      className="rounded-lg border border-gold/40 bg-ink/60 px-2 py-1 text-sm text-cream outline-none"
                    >
                      <option value="never">never</option>
                      <option value="count">after N times</option>
                      <option value="until">on date</option>
                    </select>
                    {ends === 'count' && (
                      <input
                        type="number"
                        min={1}
                        value={count}
                        onChange={(e) => setCount(Number(e.target.value) || 1)}
                        className="w-16 rounded-lg border border-gold/40 bg-ink/60 px-2 py-1 text-sm text-cream outline-none"
                      />
                    )}
                    {ends === 'until' && (
                      <DateInput
                        value={until}
                        onChange={setUntil}
                        className={inputCls}
                      />
                    )}
                  </div>
                </div>
              )}
            </div>
          )}

          {err && <p className="mt-2 text-sm text-red-400">{err}</p>}
          <div className="mt-2 flex items-center gap-2">
            <button
              type="submit"
              disabled={busy}
              className="btn-primary flex-1 rounded-lg py-2 text-sm disabled:opacity-50"
            >
              {busy ? 'Saving…' : event ? 'Save changes' : 'Add event'}
            </button>
            {event && onDelete && (
              <button
                type="button"
                onClick={async () => {
                  setBusy(true)
                  await onDelete(event.id)
                  setBusy(false)
                  onClose()
                }}
                className="rounded-lg border border-red-400/40 px-4 py-2 text-sm font-medium text-red-400 hover:bg-red-500/10"
              >
                Delete
              </button>
            )}
          </div>
          {event && (
            <p className="text-center text-xs text-cream/40">
              Created {format(new Date(event.created_at), 'd MMM yyyy HH:mm')}
            </p>
          )}
        </form>
      </div>
    </div>
  )
}
