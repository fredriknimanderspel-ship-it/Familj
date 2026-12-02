import { useMemo, useState } from 'react'
import { ChefHat, ExternalLink, Pencil, Plus, Trash2, X } from 'lucide-react'
import { useRecipes } from '../lib/hooks'
import {
  addRecipe,
  deleteRecipe,
  updateRecipe,
  type RecipeInput,
} from '../lib/api'
import { errText } from '../lib/util'
import { notify } from '../lib/push'
import { useAuth } from '../context/AuthContext'
import type { Recipe, RecipeType } from '../lib/types'

const TYPES: { value: RecipeType; label: string }[] = [
  { value: 'weekday', label: 'Weekday' },
  { value: 'cooking', label: 'Cooking' },
  { value: 'festive', label: 'Festive' },
]

const TYPE_STYLES: Record<RecipeType, string> = {
  weekday: 'bg-sky-500/15 text-sky-300 ring-sky-500/30',
  cooking: 'bg-amber-500/15 text-amber-300 ring-amber-500/30',
  festive: 'bg-xmas-500/15 text-xmas-300 ring-xmas-500/30',
}

const typeLabel = (t: RecipeType) => TYPES.find((x) => x.value === t)?.label ?? t

export default function RecipesPage() {
  const { recipes, loading } = useRecipes()
  const { user } = useAuth()
  const [editing, setEditing] = useState<Recipe | 'new' | null>(null)
  const [error, setError] = useState<string | null>(null)
  // Which types are visible (persisted locally)
  const [hiddenTypes, setHiddenTypes] = useState<RecipeType[]>(() => {
    try {
      return JSON.parse(localStorage.getItem('recipes-hidden-types') ?? '[]') as RecipeType[]
    } catch {
      return []
    }
  })
  const toggleType = (t: RecipeType) =>
    setHiddenTypes((h) => {
      const next = h.includes(t) ? h.filter((x) => x !== t) : [...h, t]
      localStorage.setItem('recipes-hidden-types', JSON.stringify(next))
      return next
    })
  const visible = useMemo(
    () => recipes.filter((r) => !hiddenTypes.includes(r.type)),
    [recipes, hiddenTypes],
  )

  const run = async (fn: () => Promise<unknown>) => {
    setError(null)
    try {
      await fn()
    } catch (e) {
      setError(errText(e))
    }
  }

  const handleSave = async (d: RecipeInput) => {
    await run(async () => {
      if (editing && editing !== 'new') await updateRecipe(editing.id, d)
      else await addRecipe(d)
      void notify(editing && editing !== 'new' ? 'Recipe updated' : 'New recipe', d.name, user?.id)
      setEditing(null)
    })
  }

  const handleDelete = async (id: string) => {
    await run(async () => {
      await deleteRecipe(id)
      setEditing(null)
    })
  }

  return (
    <div className="mx-auto max-w-2xl">
      {/* Header */}
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-bold text-cream">
            <ChefHat className="text-gold" size={26} /> Recipes
          </h1>
          <p className="mt-1 text-sm text-cream/60">
            {recipes.length === 0
              ? 'No recipes yet — add your first one.'
              : `${visible.length} of ${recipes.length} recipe${recipes.length === 1 ? '' : 's'} shown (shared)`}
          </p>
        </div>
        <button
          onClick={() => setEditing('new')}
          className="btn-primary flex items-center gap-1 rounded-lg px-3 py-2 text-sm"
        >
          <Plus size={16} /> Add recipe
        </button>
      </div>

      {error && (
        <div className="mb-4 rounded-lg border border-red-400/50 bg-red-500/10 px-4 py-2 text-sm text-red-300">
          {error}
        </div>
      )}

      {loading && <p className="text-sm text-cream/50">Loading recipes…</p>}

      {/* Type filter */}
      {recipes.length > 0 && (
        <div className="mb-4 flex flex-wrap items-center gap-2">
          <span className="text-xs font-medium uppercase tracking-wide text-cream/50">Show types:</span>
          {TYPES.map((t) => {
            const on = !hiddenTypes.includes(t.value)
            return (
              <button
                key={t.value}
                onClick={() => toggleType(t.value)}
                className={`rounded-full px-3 py-1 text-xs font-semibold ring-1 transition-colors ${
                  on ? TYPE_STYLES[t.value] : 'bg-ink/60 text-cream/40 ring-gold/15 line-through'
                }`}
                title={on ? `Hide ${t.label}` : `Show ${t.label}`}
              >
                {t.label}
              </button>
            )
          })}
        </div>
      )}

      {/* List: name + type (click to view/edit all info) */}
      <div className="flex flex-col gap-2">
        {visible.map((r) => (
          <button
            key={r.id}
            onClick={() => setEditing(r)}
            className="flex items-center gap-3 rounded-xl border border-gold/25 bg-panel px-4 py-3 text-left hover:bg-panel2"
          >
            <ChefHat size={16} className="shrink-0 text-gold/70" />
            <span className="min-w-0 flex-1 truncate text-sm font-medium text-cream">{r.name}</span>
            {r.season && (
              <span className="shrink-0 rounded-full bg-panel2 px-2.5 py-0.5 text-xs text-cream/60 ring-1 ring-gold/15">
                {r.season}
              </span>
            )}
            <span
              className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ${TYPE_STYLES[r.type] ?? TYPE_STYLES.weekday}`}
            >
              {typeLabel(r.type)}
            </span>
            {r.link && <ExternalLink size={13} className="shrink-0 text-cream/40" />}
            <Pencil size={14} className="shrink-0 text-cream/30" />
          </button>
        ))}
        {!loading && recipes.length === 0 && (
          <p className="rounded-xl border border-dashed border-gold/25 px-4 py-6 text-center text-sm text-cream/50">
            No recipes yet — click "Add recipe".
          </p>
        )}
        {!loading && recipes.length > 0 && visible.length === 0 && (
          <p className="rounded-xl border border-dashed border-gold/25 px-4 py-6 text-center text-sm text-cream/50">
            All types are hidden — toggle a type above to show recipes again.
          </p>
        )}
      </div>

      {/* Add / edit form */}
      {editing && (
        <RecipeForm
          recipe={editing === 'new' ? null : editing}
          onCancel={() => setEditing(null)}
          onSave={handleSave}
          onDelete={editing !== 'new' ? () => handleDelete(editing.id) : undefined}
        />
      )}
    </div>
  )
}

function RecipeForm({
  recipe,
  onCancel,
  onSave,
  onDelete,
}: {
  recipe: Recipe | null
  onCancel: () => void
  onSave: (d: RecipeInput) => void
  onDelete?: () => void
}) {
  const [name, setName] = useState(recipe?.name ?? '')
  const [description, setDescription] = useState(recipe?.description ?? '')
  const [type, setType] = useState<RecipeType>(recipe?.type ?? 'weekday')
  const [season, setSeason] = useState(recipe?.season ?? '')
  const [link, setLink] = useState(recipe?.link ?? '')
  const [busy, setBusy] = useState(false)

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!name.trim() || busy) return
    setBusy(true)
    await onSave({
      name: name.trim(),
      description: description.trim(),
      type,
      season: season.trim(),
      link: link.trim(),
    })
    setBusy(false)
  }

  const inputCls =
    'w-full rounded-lg border border-gold/40 bg-ink/60 px-3 py-2 text-sm text-cream outline-none focus:border-gold'

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 p-0 sm:items-center sm:p-4">
      <form
        onSubmit={submit}
        className="flex max-h-[90vh] w-full max-w-lg flex-col gap-3 overflow-y-auto rounded-t-2xl border border-gold/30 bg-panel p-5 shadow-xl sm:rounded-2xl"
      >
        <div className="flex items-center justify-between">
          <span className="text-sm font-semibold text-gold-strong">
            {recipe ? '✏️ Edit recipe' : '🍽️ New recipe'}
          </span>
          <button type="button" onClick={onCancel} className="text-cream/50 hover:text-cream/70">
            <X size={16} />
          </button>
        </div>

        <label className="flex flex-col gap-1 text-xs font-medium text-cream/60">
          Name
          <input autoFocus value={name} onChange={(e) => setName(e.target.value)} placeholder="Pancakes" className={inputCls} />
        </label>

        <label className="flex flex-col gap-1 text-xs font-medium text-cream/60">
          Description
          <textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Ingredients, steps…"
            rows={5}
            className={`${inputCls} resize-y`}
          />
        </label>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <label className="flex flex-col gap-1 text-xs font-medium text-cream/60">
            Type
            <select value={type} onChange={(e) => setType(e.target.value as RecipeType)} className={inputCls}>
              {TYPES.map((t) => (
                <option key={t.value} value={t.value}>
                  {t.label}
                </option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1 text-xs font-medium text-cream/60">
            Season (optional)
            <input
              value={season}
              onChange={(e) => setSeason(e.target.value)}
              placeholder="e.g. Summer, Christmas"
              className={inputCls}
            />
          </label>
        </div>

        <label className="flex flex-col gap-1 text-xs font-medium text-cream/60">
          Link to recipe website
          <input
            value={link}
            onChange={(e) => setLink(e.target.value)}
            placeholder="https://…"
            className={inputCls}
          />
        </label>

        <div className="flex items-center gap-2">
          <button type="submit" disabled={!name.trim() || busy} className="btn-primary flex-1 rounded-lg py-2 text-sm font-semibold disabled:opacity-50">
            {busy ? 'Saving…' : recipe ? 'Save changes' : 'Add recipe'}
          </button>
          {onDelete && (
            <button
              type="button"
              onClick={onDelete}
              className="flex items-center gap-1 rounded-lg border border-red-400/40 px-3 py-2 text-sm text-red-300 hover:bg-red-500/10"
            >
              <Trash2 size={14} /> Delete
            </button>
          )}
        </div>
      </form>
    </div>
  )
}
