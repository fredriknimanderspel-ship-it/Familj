import { useMemo, useState } from 'react'
import { format, parseISO } from 'date-fns'
import { Cake, Pencil, Plus, Trash2, X } from 'lucide-react'
import { usePeople } from '../lib/hooks'
import { deletePerson, savePerson, type PersonInput } from '../lib/api'
import { ageOn, daysUntil, nextBirthday } from '../lib/dates'
import type { Person } from '../lib/types'

export default function Birthdays() {
  const { people, loading } = usePeople()
  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState<Person | null>(null)

  // Sort by next upcoming birthday
  const sorted = useMemo(() => {
    return [...people].sort(
      (a, b) => daysUntil(nextBirthday(a.birth_date)) - daysUntil(nextBirthday(b.birth_date)),
    )
  }, [people])

  const save = async (data: PersonInput) => {
    await savePerson(editing?.id ?? null, data)
    setModalOpen(false)
    setEditing(null)
  }

  const remove = async (id: string) => {
    if (confirm('Delete this person (and their gift lists)?')) {
      await deletePerson(id)
    }
  }

  return (
    <div>
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Birthdays</h1>
          <p className="mt-1 text-sm text-slate-500">
            Birthdays show up automatically on the calendar every year.
          </p>
        </div>
        <button
          onClick={() => {
            setEditing(null)
            setModalOpen(true)
          }}
          className="flex items-center gap-1 rounded-lg bg-brand-600 px-3 py-2 text-sm font-semibold text-white hover:bg-brand-700"
        >
          <Plus size={16} /> Add person
        </button>
      </div>

      {loading && <p className="text-sm text-slate-400">Loading…</p>}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {sorted.map((p) => {
          const next = nextBirthday(p.birth_date)
          const days = daysUntil(next)
          const age = ageOn(p.birth_date, next.getFullYear())
          return (
            <div
              key={p.id}
              className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
            >
              <div className="flex items-start justify-between">
                <div className="flex items-center gap-3">
                  <div className="flex h-11 w-11 items-center justify-center rounded-full bg-pink-100 text-pink-600">
                    <Cake size={20} />
                  </div>
                  <div>
                    <div className="font-semibold text-slate-900">{p.name}</div>
                    {p.relation && (
                      <div className="text-xs text-slate-500">{p.relation}</div>
                    )}
                  </div>
                </div>
                <div className="flex gap-1">
                  <button
                    onClick={() => {
                      setEditing(p)
                      setModalOpen(true)
                    }}
                    className="rounded-md p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
                  >
                    <Pencil size={15} />
                  </button>
                  <button
                    onClick={() => remove(p.id)}
                    className="rounded-md p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600"
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
              </div>
              <div className="mt-4 text-sm text-slate-600">
                Born {format(parseISO(p.birth_date), 'd MMMM yyyy')}
              </div>
              <div className="mt-3 flex items-center justify-between rounded-lg bg-slate-50 px-3 py-2">
                <span className="text-sm text-slate-600">
                  Turns <strong className="text-slate-900">{age}</strong> on{' '}
                  {format(next, 'd MMM')}
                </span>
                <span
                  className={`rounded-full px-2 py-0.5 text-xs font-semibold ${
                    days === 0
                      ? 'bg-pink-600 text-white'
                      : days <= 7
                        ? 'bg-pink-100 text-pink-700'
                        : 'bg-slate-200 text-slate-600'
                  }`}
                >
                  {days === 0 ? 'Today! 🎉' : `${days} days`}
                </span>
              </div>
              {p.notes && <p className="mt-3 text-xs text-slate-400">{p.notes}</p>}
            </div>
          )
        })}
        {!loading && people.length === 0 && (
          <div className="col-span-full rounded-2xl border border-dashed border-slate-300 p-10 text-center text-slate-400">
            No people yet — add your family members to start tracking birthdays.
          </div>
        )}
      </div>

      {modalOpen && (
        <PersonModal
          person={editing}
          onClose={() => {
            setModalOpen(false)
            setEditing(null)
          }}
          onSave={save}
        />
      )}
    </div>
  )
}

function PersonModal({
  person,
  onClose,
  onSave,
}: {
  person: Person | null
  onClose: () => void
  onSave: (data: PersonInput) => Promise<void>
}) {
  const [name, setName] = useState(person?.name ?? '')
  const [birthDate, setBirthDate] = useState(person?.birth_date ?? '')
  const [relation, setRelation] = useState(person?.relation ?? '')
  const [notes, setNotes] = useState(person?.notes ?? '')
  const [busy, setBusy] = useState(false)

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!name.trim() || !birthDate) return
    setBusy(true)
    await onSave({ name: name.trim(), birth_date: birthDate, relation: relation.trim(), notes: notes.trim() })
    setBusy(false)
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
            {person ? 'Edit person' : 'Add person'}
          </h2>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-600">
            <X size={20} />
          </button>
        </div>
        <form onSubmit={submit} className="flex flex-col gap-3">
          <input
            autoFocus
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Name"
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-100"
          />
          <label className="flex flex-col gap-1 text-xs font-medium text-slate-500">
            Birth date
            <input
              type="date"
              required
              value={birthDate}
              onChange={(e) => setBirthDate(e.target.value)}
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-brand-500"
            />
          </label>
          <input
            value={relation}
            onChange={(e) => setRelation(e.target.value)}
            placeholder="Relation (e.g. daughter, grandma)"
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-100"
          />
          <textarea
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Notes (gift ideas, allergies…)"
            rows={2}
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-100"
          />
          <button
            type="submit"
            disabled={busy}
            className="mt-2 rounded-lg bg-brand-600 py-2 text-sm font-semibold text-white hover:bg-brand-700 disabled:opacity-50"
          >
            {person ? 'Save changes' : 'Add person'}
          </button>
        </form>
      </div>
    </div>
  )
}
