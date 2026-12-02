import { useMemo, useState } from 'react'
import { Eraser, Pin, PinOff, Plus, ShoppingCart, Trash2 } from 'lucide-react'
import { useShopping } from '../lib/hooks'
import { errText } from '../lib/util'
import { notify } from '../lib/push'
import { useAuth } from '../context/AuthContext'
import {
  addShoppingItem,
  clearBoughtShoppingItems,
  deleteShoppingItem,
  toggleShoppingItem,
  toggleShoppingPin,
} from '../lib/api'

export default function ShoppingPage() {
  const { items, loading } = useShopping()
  const { user } = useAuth()
  const [item, setItem] = useState('')
  const [amount, setAmount] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // Unbought first, pinned on top of those; bought sink to the bottom.
  const sorted = useMemo(
    () =>
      [...items].sort(
        (a, b) =>
          Number(a.bought) - Number(b.bought) ||
          Number(b.pinned) - Number(a.pinned) ||
          a.created_at.localeCompare(b.created_at),
      ),
    [items],
  )

  const remaining = items.filter((i) => !i.bought).length
  // "Clear bought" never removes pinned items — they are always on the list.
  const clearableBought = useMemo(
    () => items.filter((i) => i.bought && !i.pinned),
    [items],
  )

  const run = async (fn: () => Promise<unknown>) => {
    setError(null)
    try {
      await fn()
    } catch (e) {
      setError(errText(e))
    }
  }

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!item.trim() || busy) return
    setBusy(true)
    await run(async () => {
      await addShoppingItem(item.trim(), amount.trim())
      void notify('Shopping list updated', `${item.trim()}${amount.trim() ? ` (${amount.trim()})` : ''} added`, user?.id)
      setItem('')
      setAmount('')
    })
    setBusy(false)
  }

  return (
    <div className="mx-auto max-w-2xl">
      {/* Header */}
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-bold text-cream">
            <ShoppingCart className="text-gold" size={26} /> Shopping list
          </h1>
          <p className="mt-1 text-sm text-cream/60">
            {remaining === 0
              ? items.length === 0
                ? 'Nothing here yet — add your first item below.'
                : 'All done! 🎉'
              : `${remaining} item${remaining === 1 ? '' : 's'} left to buy`}
          </p>
        </div>
        {clearableBought.length > 0 && (
          <button
            onClick={() => run(() => clearBoughtShoppingItems(clearableBought.map((i) => i.id)))}
            className="flex items-center gap-1 rounded-lg border border-gold/40 px-3 py-1.5 text-xs font-medium text-cream/70 hover:bg-panel2"
          >
            <Eraser size={14} /> Clear bought ({clearableBought.length})
          </button>
        )}
      </div>

      {error && (
        <div className="mb-4 rounded-lg border border-red-400/50 bg-red-500/10 px-4 py-2 text-sm text-red-300">
          {error}
        </div>
      )}

      {/* Add form: Item + How much */}
      <form
        onSubmit={submit}
        className="mb-6 flex flex-wrap gap-2 rounded-2xl border border-gold/25 bg-panel p-4 shadow-sm"
      >
        <input
          autoFocus
          value={item}
          onChange={(e) => setItem(e.target.value)}
          placeholder="Item (e.g. Milk)"
          className="min-w-36 flex-1 rounded-lg border border-gold/40 bg-ink/60 px-3 py-2 text-sm text-cream outline-none focus:border-gold"
        />
        <input
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
          placeholder="How much (2 L)"
          className="w-24 rounded-lg border border-gold/40 bg-ink/60 px-3 py-2 text-sm text-cream outline-none focus:border-gold sm:w-32"
        />
        <button
          type="submit"
          disabled={!item.trim() || busy}
          className="flex items-center gap-1 rounded-lg btn-primary px-4 py-2 text-sm disabled:opacity-50"
        >
          <Plus size={16} /> {busy ? 'Adding…' : 'Add'}
        </button>
      </form>

      {loading && <p className="text-sm text-cream/50">Loading…</p>}

      {/* List */}
      <div className="flex flex-col gap-2">
        {sorted.map((i) => (
          <div
            key={i.id}
            className={`flex items-center gap-3 rounded-xl border px-4 py-3 ${
              i.bought
                ? 'border-gold/10 bg-panel/60 opacity-60'
                : i.pinned
                  ? 'border-gold/60 bg-gold/10'
                  : 'border-gold/25 bg-panel'
            }`}
          >
            <button
              onClick={() => run(() => toggleShoppingPin(i.id, !i.pinned))}
              title={i.pinned ? 'Unpin (remove from always-on list)' : 'Pin (always keep on list)'}
              className={`shrink-0 rounded-md p-1 ${
                i.pinned ? 'text-gold-strong' : 'text-cream/30 hover:text-gold'
              }`}
            >
              {i.pinned ? <Pin size={15} className="fill-gold" /> : <PinOff size={15} />}
            </button>
            <input
              type="checkbox"
              checked={i.bought}
              onChange={() => run(() => toggleShoppingItem(i.id, !i.bought))}
              aria-label={`Mark ${i.item} as bought`}
              className="h-5 w-5 shrink-0 cursor-pointer accent-gold"
            />
            <div className="min-w-0 flex-1">
              <span
                className={`block truncate text-sm font-medium ${
                  i.bought ? 'text-cream/40 line-through' : 'text-cream'
                }`}
              >
                {i.item}
              </span>
            </div>
            {i.amount && (
              <span className="shrink-0 rounded-full bg-gold/10 px-2.5 py-0.5 text-xs font-semibold text-gold-strong ring-1 ring-gold/30">
                {i.amount}
              </span>
            )}
            <button
              onClick={() => run(() => deleteShoppingItem(i.id))}
              className="shrink-0 rounded-md p-1 text-cream/50 hover:bg-red-500/10 hover:text-red-400"
              title="Remove"
            >
              <Trash2 size={15} />
            </button>
          </div>
        ))}
        {!loading && items.length === 0 && (
          <p className="rounded-xl border border-dashed border-gold/30 p-6 text-center text-sm text-cream/50">
            The list is empty — add something above. 🛒
          </p>
        )}
      </div>
    </div>
  )
}
