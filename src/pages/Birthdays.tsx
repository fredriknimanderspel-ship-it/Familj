import { useMemo, useState } from 'react'
import { format } from 'date-fns'
import { Cake, Pencil, Plus, Search, Trash2, X } from 'lucide-react'
import { usePeople } from '../lib/hooks'
import { deletePerson, savePerson, type PersonInput } from '../lib/api'
import {
  ageOn,
  chineseAnimal,
  currentAge,
  daysUntil,
  fmtBirthDate,
  nextBirthday,
  splitName,
  starsign,
} from '../lib/dates'
import DateInput from '../components/DateInput'
import type { Person } from '../lib/types'

export default function Birthdays() {
  const { people, loading } = usePeople()
  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState<Person | null>(null)
  const [query, setQuery] = useState('')

  // Search across name, starsign and chinese animal
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return people
    return people.filter((p) => {
      const ss = starsign(p.birth_date)
      const an = chineseAnimal(p.birth_date)
      return (
        p.name.toLowerCase().includes(q) ||
        (p.relation ?? '').toLowerCase().includes(q) ||
        ss.name.toLowerCase().includes(q) ||
        an.name.toLowerCase().includes(q)
      )
    })
  }, [people, query])

  // Responsible people pinned to top, then by next upcoming birthday
  const sorted = useMemo(() => {
    return [...filtered].sort(
      (a, b) =>
        Number(b.responsible) - Number(a.responsible) ||
        daysUntil(nextBirthday(a.birth_date)) - daysUntil(nextBirthday(b.birth_date)),
    )
  }, [filtered])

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
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl">Birthdays</h1>
          <p className="mt-1 text-sm text-cream/60">
            Birthdays show up automatically on the calendar every year.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <div className="relative w-full sm:w-auto">
            <Search
              size={16}
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-cream/40"
            />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search name, sign, animal…"
              className="w-full rounded-lg border border-gold/40 bg-ink/60 py-2 pl-9 pr-3 text-sm text-cream outline-none placeholder:text-cream/40 focus:border-gold focus:ring-2 focus:ring-gold/30 sm:w-64"
            />
          </div>
          <button
            onClick={() => {
              setEditing(null)
              setModalOpen(true)
            }}
            className="btn-primary flex items-center gap-1 rounded-lg px-3 py-2 text-sm"
          >
            <Plus size={16} /> Add person
          </button>
        </div>
      </div>

      {loading && <p className="text-sm text-cream/50">Loading…</p>}

      {/* Searchable list */}
      <div className="overflow-x-auto rounded-2xl border border-gold/25 bg-panel shadow-sm">
        <table className="w-full text-left text-sm">
          <thead>
            <tr className="border-b border-gold/25 bg-ink/60 text-xs uppercase tracking-wide text-gold/80">
              <th className="px-4 py-3 font-semibold">Name</th>
              <th className="px-4 py-3 font-semibold">Birth date</th>
              <th className="px-4 py-3 font-semibold">Age</th>
              <th className="px-4 py-3 font-semibold">Starsign</th>
              <th className="px-4 py-3 font-semibold">Chinese year</th>
              <th className="px-4 py-3 font-semibold">Next birthday</th>
              <th className="px-4 py-3" />
            </tr>
          </thead>
          <tbody>
            {sorted.map((p) => {
              const next = nextBirthday(p.birth_date)
              const days = daysUntil(next)
              const age = ageOn(p.birth_date, next.getFullYear())
              const ss = starsign(p.birth_date)
              const an = chineseAnimal(p.birth_date)
              const { first, sur } = splitName(p.name)
              return (
                <tr key={p.id} className="border-b border-gold/10 last:border-b-0 hover:bg-gold/5">
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2.5">
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gold/15 text-gold">
                        <Cake size={16} />
                      </div>
                      <div>
                        <div className="font-medium text-cream">
                          {first} {sur && <span className="text-gold-strong">{sur}</span>}
                          {p.responsible && (
                            <span
                              className="ml-1.5 rounded-full bg-gold/15 px-1.5 py-0.5 align-middle text-[10px] font-semibold text-gold-strong ring-1 ring-gold/40"
                              title="Selectable as responsible — pinned to top"
                            >
                              🎯
                            </span>
                          )}
                        </div>
                        {p.relation && (
                          <div className="text-xs text-cream/50">{p.relation}</div>
                        )}
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3 text-cream/80">{fmtBirthDate(p.birth_date)}</td>
                  <td className="px-4 py-3 font-semibold text-cream">{currentAge(p.birth_date)}</td>
                  <td className="px-4 py-3 text-cream/80">
                    <span className="mr-1">{ss.emoji}</span>
                    {ss.name}
                  </td>
                  <td className="px-4 py-3 text-cream/80">
                    <span className="mr-1">{an.emoji}</span>
                    {an.name}
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`rounded-full px-2 py-0.5 text-xs font-semibold ${
                        days === 0
                          ? 'bg-gold text-ink'
                          : days <= 7
                            ? 'bg-gold/20 text-gold-strong'
                            : 'bg-ink text-cream/60'
                      }`}
                    >
                      {days === 0 ? 'Today! 🎉' : `${format(next, 'd MMM')} · ${days}d`}
                    </span>
                    <span className="ml-2 text-xs text-cream/50">turns {age}</span>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex justify-end gap-1">
                      <button
                        onClick={() => {
                          setEditing(p)
                          setModalOpen(true)
                        }}
                        className="rounded-md p-1.5 text-cream/40 hover:bg-gold/10 hover:text-gold"
                        title="Edit"
                      >
                        <Pencil size={15} />
                      </button>
                      <button
                        onClick={() => remove(p.id)}
                        className="rounded-md p-1.5 text-cream/40 hover:bg-red-500/10 hover:text-red-400"
                        title="Delete"
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                  </td>
                </tr>
              )
            })}
            {!loading && sorted.length === 0 && (
              <tr>
                <td colSpan={7} className="px-4 py-10 text-center text-cream/40">
                  {query
                    ? `No one matches "${query}".`
                    : 'No people yet — add your family members to start tracking birthdays.'}
                </td>
              </tr>
            )}
          </tbody>
        </table>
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
  const [responsible, setResponsible] = useState(person?.responsible ?? false)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setErr(null)
    if (!name.trim()) {
      setErr('Enter a name first.')
      return
    }
    if (!birthDate) {
      setErr('Enter a valid birth date as YYYYMMDD — e.g. 19900515 for 15 May 1990.')
      return
    }
    setBusy(true)
    try {
      await onSave({
        name: name.trim(),
        birth_date: birthDate,
        relation: relation.trim(),
        notes: notes.trim(),
        responsible,
      })
      setBusy(false)
    } catch (e2) {
      setBusy(false)
      setErr(e2 instanceof Error ? e2.message : String(e2))
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-2xl border border-gold/25 bg-panel p-6 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-center justify-between">
          <h2 className="font-display text-lg">{person ? 'Edit person' : 'Add person'}</h2>
          <button onClick={onClose} className="text-cream/40 hover:text-cream">
            <X size={20} />
          </button>
        </div>
        <form onSubmit={submit} className="flex flex-col gap-3">
          <input
            autoFocus
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="First Surname"
            className="rounded-lg border border-gold/40 bg-ink/60 px-3 py-2 text-sm text-cream outline-none placeholder:text-cream/40 focus:border-gold focus:ring-2 focus:ring-gold/30"
          />
          <label className="flex flex-col gap-1 text-xs font-medium text-cream/60">
            Birth date (YYYYMMDD)
            <DateInput
              value={birthDate}
              onChange={setBirthDate}
              required
              className="rounded-lg border border-gold/40 bg-ink/60 px-3 py-2 text-sm text-cream outline-none focus:border-gold focus:ring-2 focus:ring-gold/30"
            />
          </label>
          <input
            value={relation}
            onChange={(e) => setRelation(e.target.value)}
            placeholder="Relation (e.g. daughter, grandma)"
            className="rounded-lg border border-gold/40 bg-ink/60 px-3 py-2 text-sm text-cream outline-none placeholder:text-cream/40 focus:border-gold focus:ring-2 focus:ring-gold/30"
          />
          <textarea
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Notes (gift ideas, allergies…)"
            rows={2}
            className="rounded-lg border border-gold/40 bg-ink/60 px-3 py-2 text-sm text-cream outline-none placeholder:text-cream/40 focus:border-gold focus:ring-2 focus:ring-gold/30"
          />
          <label className="flex items-center gap-2 text-sm text-cream/80">
            <input
              type="checkbox"
              checked={responsible}
              onChange={(e) => setResponsible(e.target.checked)}
              className="h-4 w-4 rounded border-gold/40 bg-ink accent-gold"
            />
            Selectable as <span className="font-semibold text-gold-strong">responsible</span>
            <span className="text-xs text-cream/50">(pinned to top of this list)</span>
          </label>
          {err && <p className="text-sm text-red-400">{err}</p>}
          <button
            type="submit"
            disabled={busy}
            className="btn-primary mt-2 rounded-lg py-2 text-sm disabled:opacity-50"
          >
            {person ? 'Save changes' : 'Add person'}
          </button>
        </form>
      </div>
    </div>
  )
}
