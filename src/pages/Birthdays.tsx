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
          <h1 className="text-2xl font-bold text-cream">Birthdays</h1>
          <p className="mt-1 text-sm text-cream/60">
            Birthdays show up automatically on the calendar every year.
          </p>
        </div>
        <button
          onClick={() => {
            setEditing(null)
            setModalOpen(true)
          }}
          className="flex items-center gap-1 rounded-lg btn-primary px-3 py-2 text-sm font-semibold"
        >
          <Plus size={16} /> Add person
        </button>
      </div>

      {loading && <p className="text-sm text-cream/50">Loading…</p>}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {sorted.map((p) => {
          const next = nextBirthday(p.birth_date)
          const days = daysUntil(next)
          const age = ageOn(p.birth_date, next.getFullYear())
          return (
            <div
              key={p.id}
              className="rounded-2xl border border-gold/25 bg-panel p-5 shadow-sm"
            >
              <div className="flex items-start justify-between">
                <div className="flex items-center gap-3">
                  <div className="flex h-11 w-11 items-center justify-center rounded-full bg-pink-100 text-pink-600">
                    <Cake size={20} />
                  </div>
                  <div>
                    <div className="font-semibold text-cream">{p.name}</div>
                    {p.relation && (
                      <div className="text-xs text-cream/60">{p.relation}</div>
                    )}
                  </div>
                </div>
                <div className="flex gap-1">
                  <button
                    onClick={() => {
                      setEditing(p)
                      setModalOpen(true)
                    }}
                    className="rounded-md p-1.5 text-cream/50 hover:bg-panel2 hover:text-cream/70"
                  >
                    <Pencil size={15} />
                  </button>
                  <button
                    onClick={() => remove(p.id)}
                    className="rounded-md p-1.5 text-cream/50 hover:bg-red-50 hover:text-red-600"
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
              </div>
              <div className="mt-4 text-sm text-cream/70">
                Born {format(parseISO(p.birth_date), 'd MMMM yyyy')}
              </div>
              <div className="mt-3 flex items-center justify-between rounded-lg bg-ink px-3 py-2">
                <span className="text-sm text-cream/70">
                  Turns <strong className="text-cream">{age}</strong> on{' '}
                  {format(next, 'd MMM')}
                </span>
                <span
                  className={`rounded-full px-2 py-0.5 text-xs font-semibold ${
                    days === 0
                      ? 'bg-pink-600 text-white'
                      : days <= 7
                        ? 'bg-pink-100 text-pink-700'
                        : 'bg-panel2 text-cream/70'
                  }`}
                >
                  {days === 0 ? 'Today! 🎉' : `${days} days`}
                </span>
              </div>
              {p.notes && <p className="mt-3 text-xs text-cream/50">{p.notes}</p>}
            </div>
          )
        })}
        {!loading && people.length === 0 && (
          <div className="col-span-full rounded-2xl border border-dashed border-gold/40 p-10 text-center text-cream/50">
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
        className="w-full max-w-md rounded-2xl bg-panel p-6 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-semibold text-cream">
            {person ? 'Edit person' : 'Add person'}
          </h2>
          <button onClick={onClose} className="text-cream/50 hover:text-cream/70">
            <X size={20} />
          </button>
        </div>
        <form onSubmit={submit} className="flex flex-col gap-3">
          <input
            autoFocus
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Name"
            className="rounded-lg border border-gold/40 px-3 py-2 text-sm outline-none focus:border-gold focus:ring-2 focus:ring-gold/30"
          />
          <label className="flex flex-col gap-1 text-xs font-medium text-cream/60">
            Birth date
            <input
              type="date"
              required
              value={birthDate}
              onChange={(e) => setBirthDate(e.target.value)}
              className="rounded-lg border border-gold/40 px-3 py-2 text-sm outline-none focus:border-gold"
            />
          </label>
          <input
            value={relation}
            onChange={(e) => setRelation(e.target.value)}
            placeholder="Relation (e.g. daughter, grandma)"
            className="rounded-lg border border-gold/40 px-3 py-2 text-sm outline-none focus:border-gold focus:ring-2 focus:ring-gold/30"
          />
          <textarea
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Notes (gift ideas, allergies…)"
            rows={2}
            className="rounded-lg border border-gold/40 px-3 py-2 text-sm outline-none focus:border-gold focus:ring-2 focus:ring-gold/30"
          />
          <button
            type="submit"
            disabled={busy}
            className="mt-2 rounded-lg btn-primary py-2 text-sm font-semibold disabled:opacity-50"
          >
            {person ? 'Save changes' : 'Add person'}
          </button>
        </form>
      </div>
    </div>
  )
}
