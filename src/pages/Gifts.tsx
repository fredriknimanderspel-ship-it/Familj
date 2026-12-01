import { useMemo, useState } from 'react'
import {
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Gift as GiftIcon,
  Plus,
  Trash2,
  X,
} from 'lucide-react'
import { useGifts, usePeople } from '../lib/hooks'
import {
  addGift as apiAddGift,
  deleteGift as apiDeleteGift,
  setGiftBudget,
  updateGiftStatus,
  type GiftInput,
} from '../lib/api'
import { christmasYear, daysUntilChristmas } from '../lib/dates'
import { GIFT_STATUSES, type Gift, type GiftStatus } from '../lib/types'

const STATUS_STYLES: Record<GiftStatus, string> = {
  idea: 'bg-slate-100 text-slate-600',
  ordered: 'bg-sky-100 text-sky-700',
  bought: 'bg-amber-100 text-amber-700',
  wrapped: 'bg-green-100 text-green-700',
}

export default function Gifts() {
  const [year, setYear] = useState(christmasYear())
  const { people } = usePeople()
  const { gifts, budgets, loading } = useGifts(year)
  const [addingFor, setAddingFor] = useState<string | 'other' | null>(null)

  const days = daysUntilChristmas()

  const budgetFor = (personId: string) =>
    budgets.find((b) => b.person_id === personId)?.amount ?? 0

  const giftsFor = (personId: string | null) =>
    gifts.filter((g) => (personId === null ? g.person_id === null : g.person_id === personId))

  const spentFor = (personId: string | null) =>
    giftsFor(personId).reduce((sum, g) => sum + Number(g.price || 0), 0)

  const totalSpent = gifts.reduce((sum, g) => sum + Number(g.price || 0), 0)
  const totalBudget = budgets.reduce((sum, b) => sum + Number(b.amount || 0), 0)
  const wrappedCount = gifts.filter((g) => g.status === 'wrapped').length

  const setBudget = async (personId: string, amount: number) => {
    const existing = budgets.find((b) => b.person_id === personId)
    await setGiftBudget(personId, year, amount, existing?.id ?? null)
  }

  const handleUpdateStatus = async (gift: Gift, status: GiftStatus) => {
    await updateGiftStatus(gift.id, status)
  }

  const handleDeleteGift = async (id: string) => {
    await apiDeleteGift(id)
  }

  const handleAddGift = async (personId: string | null, data: GiftInput) => {
    await apiAddGift(personId, year, data)
    setAddingFor(null)
  }

  const peopleSorted = useMemo(
    () => [...people].sort((a, b) => a.name.localeCompare(b.name)),
    [people],
  )

  return (
    <div>
      {/* Header */}
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-bold text-slate-900">
            <GiftIcon className="text-xmas-500" size={26} /> Christmas gifts {year}
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            {days === 0
              ? '🎄 It\'s Christmas Eve — Merry Christmas!'
              : `${days} day${days === 1 ? '' : 's'} until Christmas Eve`}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => setYear(year - 1)}
            className="rounded-lg border border-slate-300 p-2 text-slate-600 hover:bg-white"
          >
            <ChevronLeft size={18} />
          </button>
          <span className="min-w-16 text-center font-semibold text-slate-900">{year}</span>
          <button
            onClick={() => setYear(year + 1)}
            className="rounded-lg border border-slate-300 p-2 text-slate-600 hover:bg-white"
          >
            <ChevronRight size={18} />
          </button>
        </div>
      </div>

      {/* Summary */}
      <div className="mb-8 grid gap-4 sm:grid-cols-3">
        <SummaryCard label="Total budget" value={`${totalBudget.toFixed(0)} NOK`} />
        <SummaryCard label="Planned spending" value={`${totalSpent.toFixed(0)} NOK`} />
        <SummaryCard label="Gifts wrapped" value={`${wrappedCount} / ${gifts.length}`} />
      </div>

      {loading && <p className="text-sm text-slate-400">Loading gifts…</p>}

      {/* Per-person cards */}
      <div className="grid gap-6 lg:grid-cols-2">
        {peopleSorted.map((p) => {
          const list = giftsFor(p.id)
          const spent = spentFor(p.id)
          const budget = budgetFor(p.id)
          const pct = budget > 0 ? Math.min(100, (spent / budget) * 100) : 0
          return (
            <div key={p.id} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="mb-3 flex items-center justify-between">
                <div>
                  <h2 className="text-lg font-semibold text-slate-900">{p.name}</h2>
                  {p.relation && <p className="text-xs text-slate-500">{p.relation}</p>}
                </div>
                <label className="flex items-center gap-1 text-xs font-medium text-slate-500">
                  Budget
                  <input
                    type="number"
                    min={0}
                    defaultValue={budget || ''}
                    placeholder="0"
                    onBlur={(e) => {
                      const v = Number(e.target.value || 0)
                      if (v !== budget) setBudget(p.id, v)
                    }}
                    className="w-20 rounded-lg border border-slate-300 px-2 py-1 text-right text-sm outline-none focus:border-brand-500"
                  />
                  <span>NOK</span>
                </label>
              </div>

              {budget > 0 && (
                <div className="mb-3">
                  <div className="h-2 overflow-hidden rounded-full bg-slate-100">
                    <div
                      className={`h-full rounded-full ${pct >= 100 ? 'bg-xmas-500' : 'bg-brand-500'}`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                  <p className="mt-1 text-xs text-slate-500">
                    {spent.toFixed(0)} of {budget.toFixed(0)} NOK planned
                  </p>
                </div>
              )}

              <div className="flex flex-col gap-2">
                {list.map((g) => (
                  <div
                    key={g.id}
                    className="flex items-center gap-2 rounded-lg border border-slate-100 bg-slate-50 px-3 py-2"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="truncate text-sm font-medium text-slate-800">
                          {g.title}
                        </span>
                        {g.link && (
                          <a
                            href={g.link}
                            target="_blank"
                            rel="noreferrer"
                            className="shrink-0 text-slate-400 hover:text-brand-600"
                            title={g.link}
                          >
                            <ExternalLink size={13} />
                          </a>
                        )}
                      </div>
                      <div className="text-xs text-slate-500">
                        {Number(g.price || 0) > 0 && `${g.price} ${g.currency}`}
                        {g.notes && ` · ${g.notes}`}
                      </div>
                    </div>
                    <select
                      value={g.status}
                      onChange={(e) => handleUpdateStatus(g, e.target.value as GiftStatus)}
                      className={`rounded-full px-2 py-1 text-xs font-semibold ${STATUS_STYLES[g.status]}`}
                    >
                      {GIFT_STATUSES.map((s) => (
                        <option key={s.value} value={s.value}>
                          {s.label}
                        </option>
                      ))}
                    </select>
                    <button
                      onClick={() => handleDeleteGift(g.id)}
                      className="rounded-md p-1 text-slate-400 hover:bg-red-50 hover:text-red-600"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                ))}
              </div>

              {addingFor === p.id ? (
                <GiftForm
                  onCancel={() => setAddingFor(null)}
                  onSave={(d) => handleAddGift(p.id, d)}
                />
              ) : (
                <button
                  onClick={() => setAddingFor(p.id)}
                  className="mt-3 flex w-full items-center justify-center gap-1 rounded-lg border border-dashed border-slate-300 py-2 text-sm font-medium text-slate-500 hover:border-brand-400 hover:text-brand-600"
                >
                  <Plus size={15} /> Add gift
                </button>
              )}
            </div>
          )
        })}

        {/* Unassigned gifts */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="mb-3 text-lg font-semibold text-slate-900">Other / unassigned</h2>
          <div className="flex flex-col gap-2">
            {giftsFor(null).map((g) => (
              <div
                key={g.id}
                className="flex items-center gap-2 rounded-lg border border-slate-100 bg-slate-50 px-3 py-2"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="truncate text-sm font-medium text-slate-800">{g.title}</span>
                    {g.link && (
                      <a href={g.link} target="_blank" rel="noreferrer" className="text-slate-400 hover:text-brand-600">
                        <ExternalLink size={13} />
                      </a>
                    )}
                  </div>
                  <div className="text-xs text-slate-500">
                    {Number(g.price || 0) > 0 && `${g.price} ${g.currency}`}
                  </div>
                </div>
                <select
                  value={g.status}
                  onChange={(e) => handleUpdateStatus(g, e.target.value as GiftStatus)}
                  className={`rounded-full px-2 py-1 text-xs font-semibold ${STATUS_STYLES[g.status]}`}
                >
                  {GIFT_STATUSES.map((s) => (
                    <option key={s.value} value={s.value}>
                      {s.label}
                    </option>
                  ))}
                </select>
                <button
                  onClick={() => handleDeleteGift(g.id)}
                  className="rounded-md p-1 text-slate-400 hover:bg-red-50 hover:text-red-600"
                >
                  <Trash2 size={14} />
                </button>
              </div>
            ))}
          </div>
          {addingFor === 'other' ? (
            <GiftForm onCancel={() => setAddingFor(null)} onSave={(d) => handleAddGift(null, d)} />
          ) : (
            <button
              onClick={() => setAddingFor('other')}
              className="mt-3 flex w-full items-center justify-center gap-1 rounded-lg border border-dashed border-slate-300 py-2 text-sm font-medium text-slate-500 hover:border-brand-400 hover:text-brand-600"
            >
              <Plus size={15} /> Add gift
            </button>
          )}
        </div>
      </div>

      {!loading && people.length === 0 && (
        <p className="mt-6 rounded-xl bg-amber-50 p-4 text-sm text-amber-700">
          Tip: add people on the Birthdays page first, so gifts can be grouped per person.
        </p>
      )}
    </div>
  )
}

function SummaryCard({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
      <div className="text-xs font-medium uppercase tracking-wide text-slate-400">{label}</div>
      <div className="mt-1 text-xl font-bold text-slate-900">{value}</div>
    </div>
  )
}

function GiftForm({
  onCancel,
  onSave,
}: {
  onCancel: () => void
  onSave: (d: GiftInput) => void
}) {
  const [title, setTitle] = useState('')
  const [link, setLink] = useState('')
  const [price, setPrice] = useState('')
  const [notes, setNotes] = useState('')

  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!title.trim()) return
    onSave({ title: title.trim(), link: link.trim(), price: Number(price || 0), notes: notes.trim() })
  }

  return (
    <form
      onSubmit={submit}
      className="mt-3 flex flex-col gap-2 rounded-xl border border-brand-200 bg-brand-50/50 p-3"
    >
      <div className="flex items-center justify-between">
        <span className="text-xs font-semibold text-brand-700">New gift</span>
        <button type="button" onClick={onCancel} className="text-slate-400 hover:text-slate-600">
          <X size={15} />
        </button>
      </div>
      <input
        autoFocus
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        placeholder="Gift idea"
        className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm outline-none focus:border-brand-500"
      />
      <div className="grid grid-cols-2 gap-2">
        <input
          value={link}
          onChange={(e) => setLink(e.target.value)}
          placeholder="Link (https://…)"
          className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm outline-none focus:border-brand-500"
        />
        <input
          type="number"
          min={0}
          value={price}
          onChange={(e) => setPrice(e.target.value)}
          placeholder="Price (NOK)"
          className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm outline-none focus:border-brand-500"
        />
      </div>
      <input
        value={notes}
        onChange={(e) => setNotes(e.target.value)}
        placeholder="Notes (size, color…)"
        className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm outline-none focus:border-brand-500"
      />
      <button
        type="submit"
        className="rounded-lg bg-brand-600 py-1.5 text-sm font-semibold text-white hover:bg-brand-700"
      >
        Add
      </button>
    </form>
  )
}
