import { useMemo, useState } from 'react'
import {
  ExternalLink,
  EyeOff,
  Lock,
  Plus,
  Trash2,
  X,
} from 'lucide-react'
import { usePeople, useSecret } from '../lib/hooks'
import {
  addSecretItem,
  deleteSecretItem,
  updateSecretStatus,
  type SecretInput,
} from '../lib/api'
import { GIFT_STATUSES, type GiftStatus, type SecretItem } from '../lib/types'
import { useSecretLock } from '../components/SecretGate'

const STATUS_STYLES: Record<GiftStatus, string> = {
  idea: 'bg-panel2 text-cream/70',
  ordered: 'bg-sky-500/15 text-sky-300',
  bought: 'bg-amber-500/15 text-amber-300',
  wrapped: 'bg-pine-500/15 text-pine-500',
}

export default function SecretPage() {
  const { items, loading } = useSecret()
  const { people } = usePeople()
  const lock = useSecretLock()
  const [adding, setAdding] = useState(false)

  const personName = (id: string | null) =>
    id ? people.find((p) => p.id === id)?.name ?? '?' : null

  const boughtCount = items.filter((i) => i.status === 'bought' || i.status === 'wrapped').length

  const peopleSorted = useMemo(
    () => [...people].sort((a, b) => a.name.localeCompare(b.name)),
    [people],
  )

  const handleAdd = async (d: SecretInput & { personId: string | null }) => {
    await addSecretItem(d.personId, d)
    setAdding(false)
  }

  return (
    <div className="mx-auto max-w-3xl">
      {/* Header */}
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-bold text-cream">
            <Lock className="text-gold" size={24} /> Secret list
          </h1>
          <p className="mt-1 flex items-center gap-1.5 text-sm text-cream/60">
            <EyeOff size={14} />
            Private to you — nobody else can see these, and the page is locked behind
            your login password.
          </p>
        </div>
        <button
          onClick={lock}
          className="flex items-center gap-1.5 rounded-lg border border-gold/40 px-3 py-1.5 text-xs font-medium text-cream/70 hover:bg-panel2"
        >
          <Lock size={14} /> Lock
        </button>
      </div>

      {/* Summary */}
      <div className="mb-6 grid gap-4 sm:grid-cols-2">
        <div className="rounded-2xl border border-gold/25 bg-panel p-4 shadow-sm">
          <div className="text-xs font-medium uppercase tracking-wide text-cream/50">
            Ideas on the list
          </div>
          <div className="mt-1 text-xl font-bold text-cream">{items.length}</div>
        </div>
        <div className="rounded-2xl border border-gold/25 bg-panel p-4 shadow-sm">
          <div className="text-xs font-medium uppercase tracking-wide text-cream/50">
            Already bought
          </div>
          <div className="mt-1 text-xl font-bold text-cream">{boughtCount}</div>
        </div>
      </div>

      {/* Add */}
      {adding ? (
        <SecretForm
          people={peopleSorted}
          onCancel={() => setAdding(false)}
          onSave={handleAdd}
        />
      ) : (
        <button
          onClick={() => setAdding(true)}
          className="mb-6 flex w-full items-center justify-center gap-1 rounded-xl border border-dashed border-gold/40 py-3 text-sm font-medium text-cream/60 hover:border-gold hover:text-gold"
        >
          <Plus size={15} /> Add secret idea
        </button>
      )}

      {loading && <p className="text-sm text-cream/50">Loading…</p>}

      {/* List */}
      <div className="flex flex-col gap-2">
        {items.map((s) => (
          <SecretRow
            key={s.id}
            item={s}
            personName={personName(s.person_id)}
            onStatus={(status) => updateSecretStatus(s.id, status)}
            onDelete={() => deleteSecretItem(s.id)}
          />
        ))}
        {!loading && items.length === 0 && (
          <p className="rounded-xl border border-dashed border-gold/30 p-6 text-center text-sm text-cream/50">
            Nothing secret yet — add your first idea. 🤫
          </p>
        )}
      </div>
    </div>
  )
}

function SecretRow({
  item,
  personName,
  onStatus,
  onDelete,
}: {
  item: SecretItem
  personName: string | null
  onStatus: (s: GiftStatus) => void
  onDelete: () => void
}) {
  return (
    <div className="flex items-center gap-2 rounded-xl border border-gold/25 bg-panel px-4 py-3 shadow-sm">
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <span className="truncate text-sm font-medium text-cream">{item.title}</span>
          {item.link && (
            <a
              href={item.link}
              target="_blank"
              rel="noreferrer"
              className="shrink-0 text-cream/50 hover:text-gold"
              title={item.link}
            >
              <ExternalLink size={13} />
            </a>
          )}
        </div>
        <div className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs text-cream/60">
          {personName && (
            <span className="rounded-full bg-gold/10 px-2 py-0.5 font-medium text-gold-strong ring-1 ring-gold/30">
              {personName}
            </span>
          )}
          {Number(item.price || 0) > 0 && (
            <span>
              {item.price} {item.currency}
            </span>
          )}
          {item.notes && <span className="truncate">· {item.notes}</span>}
        </div>
      </div>
      <select
        value={item.status}
        onChange={(e) => onStatus(e.target.value as GiftStatus)}
        className={`rounded-full px-2 py-1 text-xs font-semibold ${STATUS_STYLES[item.status]}`}
      >
        {GIFT_STATUSES.map((s) => (
          <option key={s.value} value={s.value}>
            {s.label}
          </option>
        ))}
      </select>
      <button
        onClick={onDelete}
        className="rounded-md p-1 text-cream/50 hover:bg-red-500/10 hover:text-red-400"
        title="Remove"
      >
        <Trash2 size={14} />
      </button>
    </div>
  )
}

function SecretForm({
  people,
  onCancel,
  onSave,
}: {
  people: { id: string; name: string }[]
  onCancel: () => void
  onSave: (d: SecretInput & { personId: string | null }) => void
}) {
  const [title, setTitle] = useState('')
  const [personId, setPersonId] = useState('')
  const [link, setLink] = useState('')
  const [price, setPrice] = useState('')
  const [notes, setNotes] = useState('')

  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!title.trim()) return
    onSave({
      title: title.trim(),
      personId: personId || null,
      link: link.trim(),
      price: Number(price || 0),
      notes: notes.trim(),
    })
  }

  const inputCls =
    'rounded-lg border border-gold/40 bg-ink/60 px-3 py-1.5 text-sm text-cream outline-none focus:border-gold'

  return (
    <form
      onSubmit={submit}
      className="mb-6 flex flex-col gap-2 rounded-2xl border border-gold/40 bg-gold/10 p-4"
    >
      <div className="flex items-center justify-between">
        <span className="text-xs font-semibold text-gold-strong">🤫 New secret idea</span>
        <button type="button" onClick={onCancel} className="text-cream/50 hover:text-cream/70">
          <X size={15} />
        </button>
      </div>
      <input
        autoFocus
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        placeholder="What is it?"
        className={inputCls}
      />
      <div className="grid grid-cols-2 gap-2">
        <select
          value={personId}
          onChange={(e) => setPersonId(e.target.value)}
          className={`${inputCls} ${personId ? '' : 'text-cream/50'}`}
        >
          <option value="">For… (anyone)</option>
          {people.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </select>
        <input
          type="number"
          min={0}
          value={price}
          onChange={(e) => setPrice(e.target.value)}
          placeholder="Price (SEK)"
          className={inputCls}
        />
      </div>
      <input
        value={link}
        onChange={(e) => setLink(e.target.value)}
        placeholder="Link (https://…)"
        className={inputCls}
      />
      <input
        value={notes}
        onChange={(e) => setNotes(e.target.value)}
        placeholder="Notes (size, color…)"
        className={inputCls}
      />
      <button type="submit" className="rounded-lg btn-primary py-1.5 text-sm">
        Add
      </button>
    </form>
  )
}
