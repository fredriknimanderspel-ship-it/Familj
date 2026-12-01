import { useEffect, useState } from 'react'
import { X } from 'lucide-react'
import { format } from 'date-fns'
import type { EventCategory, FamilyEvent } from '../lib/types'
import { EVENT_CATEGORIES } from '../lib/types'
import { toLocalInputValue } from '../lib/dates'

interface Props {
  initialDate?: Date
  event?: FamilyEvent | null
  onClose: () => void
  onSave: (data: {
    title: string
    description: string
    start: string
    end: string | null
    all_day: boolean
    category: EventCategory
  }) => Promise<void>
  onDelete?: (id: string) => Promise<void>
}

export default function EventModal({ initialDate, event, onClose, onSave, onDelete }: Props) {
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [start, setStart] = useState('')
  const [end, setEnd] = useState('')
  const [allDay, setAllDay] = useState(false)
  const [category, setCategory] = useState<EventCategory>('family')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (event) {
      setTitle(event.title)
      setDescription(event.description)
      setStart(toLocalInputValue(new Date(event.start)))
      setEnd(event.end ? toLocalInputValue(new Date(event.end)) : '')
      setAllDay(event.all_day)
      setCategory(event.category)
    } else if (initialDate) {
      const d = new Date(initialDate)
      d.setHours(18, 0, 0, 0)
      setStart(toLocalInputValue(d))
      const e = new Date(d)
      e.setHours(19, 0, 0, 0)
      setEnd(toLocalInputValue(e))
      setAllDay(false)
    }
  }, [event, initialDate])

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!title.trim() || !start) return
    setBusy(true)
    await onSave({
      title: title.trim(),
      description: description.trim(),
      start: new Date(start).toISOString(),
      end: end ? new Date(end).toISOString() : null,
      all_day: allDay,
      category,
    })
    setBusy(false)
    onClose()
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-semibold text-slate-900">
            {event ? 'Edit event' : 'New event'}
          </h2>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-600">
            <X size={20} />
          </button>
        </div>
        <form onSubmit={submit} className="flex flex-col gap-3">
          <input
            autoFocus
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Title"
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-100"
          />
          <textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Description (optional)"
            rows={2}
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-100"
          />
          <div className="grid grid-cols-2 gap-3">
            <label className="flex flex-col gap-1 text-xs font-medium text-slate-500">
              Start
              <input
                type={allDay ? 'date' : 'datetime-local'}
                required
                value={allDay ? start.slice(0, 10) : start}
                onChange={(e) =>
                  setStart(allDay ? `${e.target.value}T00:00` : e.target.value)
                }
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-brand-500"
              />
            </label>
            <label className="flex flex-col gap-1 text-xs font-medium text-slate-500">
              End
              <input
                type={allDay ? 'date' : 'datetime-local'}
                value={end ? (allDay ? end.slice(0, 10) : end) : ''}
                onChange={(e) =>
                  setEnd(e.target.value ? (allDay ? `${e.target.value}T23:59` : e.target.value) : '')
                }
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-brand-500"
              />
            </label>
          </div>
          <label className="flex items-center gap-2 text-sm text-slate-600">
            <input
              type="checkbox"
              checked={allDay}
              onChange={(e) => setAllDay(e.target.checked)}
              className="h-4 w-4 rounded border-slate-300 text-brand-600"
            />
            All-day event
          </label>
          <div className="flex flex-wrap gap-2">
            {EVENT_CATEGORIES.map((c) => (
              <button
                key={c.value}
                type="button"
                onClick={() => setCategory(c.value)}
                className={`rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
                  category === c.value
                    ? 'border-transparent text-white'
                    : 'border-slate-300 text-slate-600 hover:bg-slate-50'
                }`}
                style={category === c.value ? { backgroundColor: c.color } : undefined}
              >
                {c.label}
              </button>
            ))}
          </div>
          <div className="mt-2 flex items-center gap-2">
            <button
              type="submit"
              disabled={busy}
              className="flex-1 rounded-lg bg-brand-600 py-2 text-sm font-semibold text-white hover:bg-brand-700 disabled:opacity-50"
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
                className="rounded-lg border border-red-200 px-4 py-2 text-sm font-medium text-red-600 hover:bg-red-50"
              >
                Delete
              </button>
            )}
          </div>
          {event && (
            <p className="text-center text-xs text-slate-400">
              Created {format(new Date(event.created_at), 'd MMM yyyy HH:mm')}
            </p>
          )}
        </form>
      </div>
    </div>
  )
}
