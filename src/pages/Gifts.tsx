import { useMemo, useState } from 'react'
import {
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Plus,
  Snowflake,
  Trash2,
  TreePine,
  User,
  X,
} from 'lucide-react'
import { useGifts, usePeople } from '../lib/hooks'
import {
  addGift as apiAddGift,
  deleteGift as apiDeleteGift,
  setGiftBudget,
  updateGiftBuyer,
  updateGiftStatus,
  type GiftInput,
} from '../lib/api'
import { christmasYear, daysUntilChristmas } from '../lib/dates'
import { errText } from '../lib/util'
import { notify } from '../lib/push'
import { useAuth } from '../context/AuthContext'
import { GIFT_STATUSES, type Gift, type GiftStatus } from '../lib/types'

const STATUS_STYLES: Record<GiftStatus, string> = {
  idea: 'bg-panel2 text-cream/70',
  ordered: 'bg-sky-500/15 text-sky-300',
  bought: 'bg-amber-500/15 text-amber-300',
  wrapped: 'bg-pine-500/20 text-pine-500',
}

export default function Gifts() {
  const [year, setYear] = useState(christmasYear())
  const { user } = useAuth()
  const { people } = usePeople()
  const { gifts, budgets, loading } = useGifts(year)
  const [addingFor, setAddingFor] = useState<string | 'other' | null>(null)
  const [error, setError] = useState<string | null>(null)

  const run = async (fn: () => Promise<unknown>) => {
    setError(null)
    try {
      await fn()
    } catch (e) {
      setError(errText(e))
    }
  }
  // Which people get a gift card on this page (persisted locally)
  const [hidden, setHidden] = useState<string[]>(() => {
    try {
      return JSON.parse(localStorage.getItem('gifts-hidden-people') ?? '[]') as string[]
    } catch {
      return []
    }
  })
  const togglePerson = (id: string) =>
    setHidden((h) => {
      const next = h.includes(id) ? h.filter((x) => x !== id) : [...h, id]
      localStorage.setItem('gifts-hidden-people', JSON.stringify(next))
      return next
    })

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
    await run(() => updateGiftStatus(gift.id, status))
  }

  const handleDeleteGift = async (id: string) => {
    await run(() => apiDeleteGift(id))
  }

  const handleAddGift = async (personId: string | null, data: GiftInput) => {
    await run(async () => {
      await apiAddGift(personId, year, data)
      void notify('New gift idea', data.title, user?.id)
      setAddingFor(null)
    })
  }

  const peopleSorted = useMemo(
    () => [...people].sort((a, b) => a.name.localeCompare(b.name)),
    [people],
  )

  const visiblePeople = useMemo(
    () => peopleSorted.filter((p) => !hidden.includes(p.id)),
    [peopleSorted, hidden],
  )

  return (
    <div>
      {/* Header */}
      <div className="mb-6 overflow-hidden rounded-2xl border border-xmas-500/40 bg-gradient-to-r from-xmas-600/25 via-panel to-pine-600/25 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-4 p-5">
          <div>
            <h1 className="flex items-center gap-2 text-2xl font-bold text-cream">
              <TreePine className="text-pine-500" size={26} />
              <span aria-hidden>🎄</span> Christmas gifts {year}
              <Snowflake className="text-cream/40" size={18} />
            </h1>
          <p className="mt-1 text-sm text-cream/60">
            {days === 0
              ? '🎄 It\'s Christmas Eve — Merry Christmas!'
              : `❄️ ${days} day${days === 1 ? '' : 's'} until Christmas Eve`}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => setYear(year - 1)}
            className="rounded-lg border border-gold/40 p-2 text-cream/70 hover:bg-panel2"
          >
            <ChevronLeft size={18} />
          </button>
          <span className="min-w-16 text-center font-semibold text-cream">{year}</span>
          <button
            onClick={() => setYear(year + 1)}
            className="rounded-lg border border-gold/40 p-2 text-cream/70 hover:bg-panel2"
          >
            <ChevronRight size={18} />
          </button>
          </div>
        </div>
        <div className="select-none border-t border-xmas-500/20 px-5 py-1.5 text-center text-xs tracking-[0.6em] text-cream/25">
          ❄ ❄ ❄ ❄ ❄ ❄ ❄
        </div>
      </div>

      {/* Summary */}
      <div className="mb-8 grid gap-4 sm:grid-cols-3">
        <SummaryCard label="Total budget" value={`${totalBudget.toFixed(0)} SEK`} />
        <SummaryCard label="Planned spending" value={`${totalSpent.toFixed(0)} SEK`} />
        <SummaryCard label="Gifts wrapped" value={`${wrappedCount} / ${gifts.length}`} />
      </div>

      {error && (
        <div className="mb-4 rounded-lg border border-red-400/50 bg-red-500/10 px-4 py-2 text-sm text-red-300">
          {error}
        </div>
      )}

      {loading && <p className="text-sm text-cream/50">Loading gifts…</p>}

      {/* Person selection: which people get a gift card */}
      {peopleSorted.length > 0 && (
        <div className="mb-6 flex flex-wrap items-center gap-2">
          <span className="text-xs font-medium uppercase tracking-wide text-cream/50">
            Show gifts for:
          </span>
          {peopleSorted.map((p) => {
            const on = !hidden.includes(p.id)
            return (
              <button
                key={p.id}
                onClick={() => togglePerson(p.id)}
                className={`rounded-full px-3 py-1 text-xs font-semibold ring-1 transition-colors ${
                  on
                    ? 'bg-gold/15 text-gold-strong ring-gold/40'
                    : 'bg-ink/60 text-cream/40 ring-gold/15 line-through'
                }`}
                title={on ? 'Hide this person' : 'Show this person'}
              >
                {p.name}
              </button>
            )
          })}
          <span className="text-xs text-cream/40">(“Other / unassigned” is always shown)</span>
        </div>
      )}

      {/* Per-person cards */}
      <div className="grid gap-6 lg:grid-cols-2">
        {visiblePeople.map((p) => {
          const list = giftsFor(p.id)
          const spent = spentFor(p.id)
          const budget = budgetFor(p.id)
          const pct = budget > 0 ? Math.min(100, (spent / budget) * 100) : 0
          return (
            <div key={p.id} className="rounded-2xl border border-gold/25 bg-panel p-5 shadow-sm">
              <div className="mb-3 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <TreePine className="shrink-0 text-xmas-500" size={18} />
                  <div>
                    <h2 className="text-lg font-semibold text-cream">{p.name}</h2>
                    {p.relation && <p className="text-xs text-cream/60">{p.relation}</p>}
                  </div>
                </div>
                <label className="flex items-center gap-1 text-xs font-medium text-cream/60">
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
                    className="w-20 rounded-lg border border-gold/40 px-2 py-1 text-right text-sm outline-none focus:border-gold"
                  />
                  <span>SEK</span>
                </label>
              </div>

              {budget > 0 && (
                <div className="mb-3">
                  <div className="h-2 overflow-hidden rounded-full bg-panel2">
                    <div
                      className={`h-full rounded-full ${pct >= 100 ? 'bg-xmas-500' : 'bg-gold/100'}`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                  <p className="mt-1 text-xs text-cream/60">
                    {spent.toFixed(0)} of {budget.toFixed(0)} SEK planned
                  </p>
                </div>
              )}

              <div className="flex flex-col gap-2">
                {list.map((g) => (
                  <div
                    key={g.id}
                    className="flex items-center gap-2 rounded-lg border border-gold/15 bg-ink px-3 py-2"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="truncate text-sm font-medium text-cream">
                          {g.title}
                        </span>
                        {g.link && (
                          <a
                            href={g.link}
                            target="_blank"
                            rel="noreferrer"
                            className="shrink-0 text-cream/50 hover:text-gold"
                            title={g.link}
                          >
                            <ExternalLink size={13} />
                          </a>
                        )}
                      </div>
                      <div className="text-xs text-cream/60">
                        {Number(g.price || 0) > 0 && `${g.price} ${g.currency}`}
                        {g.notes && ` · ${g.notes}`}
                      </div>
                      <BuyerInput gift={g} />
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
                      className="rounded-md p-1 text-cream/50 hover:bg-red-50 hover:text-red-600"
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
                  className="mt-3 flex w-full items-center justify-center gap-1 rounded-lg border border-dashed border-gold/40 py-2 text-sm font-medium text-cream/60 hover:border-gold hover:text-gold"
                >
                  <Plus size={15} /> Add gift
                </button>
              )}
            </div>
          )
        })}

        {/* Unassigned gifts */}
        <div className="rounded-2xl border border-gold/25 bg-panel p-5 shadow-sm">
          <h2 className="mb-3 text-lg font-semibold text-cream">Other / unassigned</h2>
          <div className="flex flex-col gap-2">
            {giftsFor(null).map((g) => (
              <div
                key={g.id}
                className="flex items-center gap-2 rounded-lg border border-gold/15 bg-ink px-3 py-2"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="truncate text-sm font-medium text-cream">{g.title}</span>
                    {g.link && (
                      <a href={g.link} target="_blank" rel="noreferrer" className="text-cream/50 hover:text-gold">
                        <ExternalLink size={13} />
                      </a>
                    )}
                  </div>
                  <div className="text-xs text-cream/60">
                    {Number(g.price || 0) > 0 && `${g.price} ${g.currency}`}
                  </div>
                  <BuyerInput gift={g} />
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
                  className="rounded-md p-1 text-cream/50 hover:bg-red-50 hover:text-red-600"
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
              className="mt-3 flex w-full items-center justify-center gap-1 rounded-lg border border-dashed border-gold/40 py-2 text-sm font-medium text-cream/60 hover:border-gold hover:text-gold"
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

/** Free-text "who is buying" — inline editable, always visible on the gift row. */
function BuyerInput({ gift }: { gift: Gift }) {
  return (
    <div className="mt-0.5 flex items-center gap-1 text-xs text-cream/60">
      <User size={12} className="shrink-0 text-gold/70" />
      <input
        key={`${gift.id}:${gift.buyer}`}
        defaultValue={gift.buyer}
        placeholder="Who is buying?"
        aria-label={`Who is buying ${gift.title}`}
        onBlur={(e) => {
          const v = e.target.value.trim()
          if (v !== gift.buyer) void updateGiftBuyer(gift.id, v)
        }}
        className="w-full min-w-0 rounded border border-transparent bg-transparent px-1 py-0.5 text-xs text-cream/80 outline-none placeholder:text-cream/35 hover:border-gold/30 focus:border-gold"
      />
    </div>
  )
}

function SummaryCard({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl border border-gold/25 bg-panel p-4 shadow-sm">
      <div className="text-xs font-medium uppercase tracking-wide text-cream/50">{label}</div>
      <div className="mt-1 text-xl font-bold text-cream">{value}</div>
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
  const [buyer, setBuyer] = useState('')

  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!title.trim()) return
    onSave({
      title: title.trim(),
      link: link.trim(),
      price: Number(price || 0),
      notes: notes.trim(),
      buyer: buyer.trim(),
    })
  }

  return (
    <form
      onSubmit={submit}
      className="mt-3 flex flex-col gap-2 rounded-xl border border-xmas-500/40 bg-xmas-600/10 p-3"
    >
      <div className="flex items-center justify-between">
        <span className="text-xs font-semibold text-gold-strong">🎁 New gift</span>
        <button type="button" onClick={onCancel} className="text-cream/50 hover:text-cream/70">
          <X size={15} />
        </button>
      </div>
      <input
        autoFocus
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        placeholder="Gift idea"
        className="rounded-lg border border-gold/40 px-3 py-1.5 text-sm outline-none focus:border-gold"
      />
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        <input
          value={link}
          onChange={(e) => setLink(e.target.value)}
          placeholder="Link (https://…)"
          className="rounded-lg border border-gold/40 px-3 py-1.5 text-sm outline-none focus:border-gold"
        />
        <input
          type="number"
          min={0}
          value={price}
          onChange={(e) => setPrice(e.target.value)}
          placeholder="Price (SEK)"
          className="rounded-lg border border-gold/40 px-3 py-1.5 text-sm outline-none focus:border-gold"
        />
      </div>
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        <input
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="Notes (size, color…)"
          className="rounded-lg border border-gold/40 px-3 py-1.5 text-sm outline-none focus:border-gold"
        />
        <input
          value={buyer}
          onChange={(e) => setBuyer(e.target.value)}
          placeholder="Who is buying? (e.g. Fredrik)"
          className="rounded-lg border border-gold/40 px-3 py-1.5 text-sm outline-none focus:border-gold"
        />
      </div>
      <button
        type="submit"
        className="rounded-lg btn-primary py-1.5 text-sm font-semibold"
      >
        Add
      </button>
    </form>
  )
}
