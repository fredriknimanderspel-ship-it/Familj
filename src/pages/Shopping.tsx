import { useMemo, useState } from 'react'
import { Eraser, Plus, ShoppingCart, Trash2 } from 'lucide-react'
import { useShopping } from '../lib/hooks'
import {
  addShoppingItem,
  clearBoughtShoppingItems,
  deleteShoppingItem,
  toggleShoppingItem,
} from '../lib/api'

export default function ShoppingPage() {
  const { items, loading } = useShopping()
  const [item, setItem] = useState('')
  const [amount, setAmount] = useState('')

  // Unchecked (still to buy) stay on top; bought sink to the bottom.
  const sorted = useMemo(
    () => [
      ...items.filter((i) => !i.bought),
      ...items.filter((i) => i.bought),
    ],
    [items],
  )

  const remaining = items.filter((i) => !i.bought).length
  const boughtIds = useMemo(
    () => items.filter((i) => i.bought).map((i) => i.id),
    [items],
  )

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!item.trim()) return
    await addShoppingItem(item.trim(), amount.trim())
    setItem('')
    setAmount('')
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
        {boughtIds.length > 0 && (
          <button
            onClick={() => clearBoughtShoppingItems(boughtIds)}
            className="flex items-center gap-1 rounded-lg border border-gold/40 px-3 py-1.5 text-xs font-medium text-cream/70 hover:bg-panel2"
          >
            <Eraser size={14} /> Clear bought ({boughtIds.length})
          </button>
        )}
      </div>

      {/* Add form: Item + How much */}
      <form
        onSubmit={submit}
        className="mb-6 flex gap-2 rounded-2xl border border-gold/25 bg-panel p-4 shadow-sm"
      >
        <input
          autoFocus
          value={item}
          onChange={(e) => setItem(e.target.value)}
          placeholder="Item (e.g. Milk)"
          className="min-w-0 flex-1 rounded-lg border border-gold/40 bg-ink/60 px-3 py-2 text-sm text-cream outline-none focus:border-gold"
        />
        <input
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
          placeholder="How much (2 L)"
          className="w-32 rounded-lg border border-gold/40 bg-ink/60 px-3 py-2 text-sm text-cream outline-none focus:border-gold"
        />
        <button
          type="submit"
          disabled={!item.trim()}
          className="flex items-center gap-1 rounded-lg btn-primary px-4 py-2 text-sm"
        >
          <Plus size={16} /> Add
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
                : 'border-gold/25 bg-panel'
            }`}
          >
            <input
              type="checkbox"
              checked={i.bought}
              onChange={() => toggleShoppingItem(i.id, !i.bought)}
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
              onClick={() => deleteShoppingItem(i.id)}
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
