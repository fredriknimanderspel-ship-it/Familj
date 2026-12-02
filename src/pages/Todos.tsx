import { useMemo, useState } from 'react'
import { Eraser, ListTodo, Plus, Trash2 } from 'lucide-react'
import { useTodos } from '../lib/hooks'
import { errText } from '../lib/util'
import { notify } from '../lib/push'
import { useAuth } from '../context/AuthContext'
import { addTodo, clearDoneTodos, deleteTodo, toggleTodo } from '../lib/api'

export default function TodosPage() {
  const { todos, loading } = useTodos()
  const { user } = useAuth()
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // Open items first, done items sink to the bottom.
  const sorted = useMemo(
    () =>
      [...todos].sort(
        (a, b) => Number(a.done) - Number(b.done) || a.created_at.localeCompare(b.created_at),
      ),
    [todos],
  )

  const openCount = todos.filter((t) => !t.done).length
  const doneIds = useMemo(() => todos.filter((t) => t.done).map((t) => t.id), [todos])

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
    if (!text.trim() || busy) return
    setBusy(true)
    await run(async () => {
      await addTodo(text.trim())
      void notify('To-do added', text.trim(), user?.id)
      setText('')
    })
    setBusy(false)
  }

  return (
    <div className="mx-auto max-w-2xl">
      {/* Header */}
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-bold text-cream">
            <ListTodo className="text-gold" size={26} /> App to-do
          </h1>
          <p className="mt-1 text-sm text-cream/60">
            {openCount === 0
              ? todos.length === 0
                ? 'Nothing here yet — add the first thing to update or add in the app.'
                : 'All done! 🎉'
              : `${openCount} open · things to update or add in the app (shared)`}
          </p>
        </div>
        {doneIds.length > 0 && (
          <button
            onClick={() => run(() => clearDoneTodos(doneIds))}
            className="flex items-center gap-1 rounded-lg border border-gold/40 px-3 py-1.5 text-xs font-medium text-cream/70 hover:bg-panel2"
          >
            <Eraser size={14} /> Clear done ({doneIds.length})
          </button>
        )}
      </div>

      {error && (
        <div className="mb-4 rounded-lg border border-red-400/50 bg-red-500/10 px-4 py-2 text-sm text-red-300">
          {error}
        </div>
      )}

      {/* Add form */}
      <form
        onSubmit={submit}
        className="mb-6 flex flex-wrap gap-2 rounded-2xl border border-gold/25 bg-panel p-4 shadow-sm"
      >
        <input
          autoFocus
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="e.g. Add dark mode to the calendar…"
          className="min-w-36 flex-1 rounded-lg border border-gold/40 bg-ink/60 px-3 py-2 text-sm text-cream outline-none focus:border-gold"
        />
        <button
          type="submit"
          disabled={!text.trim() || busy}
          className="flex items-center gap-1 rounded-lg btn-primary px-4 py-2 text-sm disabled:opacity-50"
        >
          <Plus size={16} /> {busy ? 'Adding…' : 'Add'}
        </button>
      </form>

      {loading && <p className="text-sm text-cream/50">Loading…</p>}

      {/* List */}
      <div className="flex flex-col gap-2">
        {sorted.map((t) => (
          <div
            key={t.id}
            className={`flex items-center gap-3 rounded-xl border px-4 py-3 ${
              t.done ? 'border-gold/10 bg-panel/60 opacity-60' : 'border-gold/25 bg-panel'
            }`}
          >
            <input
              type="checkbox"
              checked={t.done}
              onChange={() => run(() => toggleTodo(t.id, !t.done))}
              aria-label={t.done ? `Mark "${t.text}" as not done` : `Mark "${t.text}" as done`}
              className="h-5 w-5 shrink-0 cursor-pointer accent-gold"
            />
            <span
              className={`min-w-0 flex-1 text-sm ${
                t.done ? 'text-cream/40 line-through' : 'font-medium text-cream'
              }`}
            >
              {t.text}
            </span>
            <button
              onClick={() => run(() => deleteTodo(t.id))}
              className="shrink-0 rounded-md p-1 text-cream/50 hover:bg-red-500/10 hover:text-red-400"
              title="Delete"
            >
              <Trash2 size={15} />
            </button>
          </div>
        ))}
        {!loading && todos.length === 0 && (
          <p className="rounded-xl border border-dashed border-gold/25 px-4 py-6 text-center text-sm text-cream/50">
            No to-dos yet — add something above.
          </p>
        )}
      </div>
    </div>
  )
}
