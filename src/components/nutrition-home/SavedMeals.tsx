import { useState } from 'react'
import { Bookmark, LoaderCircle, Plus, X } from 'lucide-react'
import { Sheet } from '../workout/Sheet'
import { GroupLabel } from '../ui/GroupList'
import { fmtInt } from '../../lib/nutritionHome'
import {
  defaultMealName,
  itemsFromEntries,
  savedMealTotals,
  sortSavedMeals,
  type SavedMeal,
} from '../../lib/savedMeals'
import { useAddSavedMeal, useDeleteSavedMeal, useSavedMeals } from '../../hooks/useSavedMeals'
import type { FoodEntry, Meal, SavedRecipe } from '../../types'
import { useRecipes } from '../../hooks/useRecipes'
import { useFavoriteRecipes } from '../../hooks/useFavoriteRecipes'
import { favoriteRecipes } from '../../lib/favorites'

/** Fragt nur nach dem Namen und speichert die Einträge einer Mahlzeit als Vorlage. */
export function SaveMealSheet({
  meal,
  entries,
  onClose,
  onSaved,
  initialName,
}: {
  meal: Meal
  entries: FoodEntry[]
  onClose: () => void
  onSaved?: (name: string) => void
  /** Vorschlag für den Namen (z. B. Name eines zusammengesetzten Eintrags) */
  initialName?: string
}) {
  const { data: saved = [] } = useSavedMeals()
  const add = useAddSavedMeal()
  const [name, setName] = useState(
    () =>
      initialName ??
      defaultMealName(
        meal,
        saved.map((m) => m.name),
      ),
  )
  const kcal = savedMealTotals(itemsFromEntries(entries)).kcal

  async function submit() {
    const n = name.trim().slice(0, 60)
    if (!n || add.isPending) return
    try {
      await add.mutateAsync({ name: n, meal, items: itemsFromEntries(entries) })
      onSaved?.(n)
      onClose()
    } catch {
      /* Fehler steht unten */
    }
  }

  return (
    <Sheet
      title="Als Mahlzeit speichern"
      subtitle={`${entries.length} ${entries.length === 1 ? 'Eintrag' : 'Einträge'} · ${fmtInt(kcal)} kcal`}
      onClose={onClose}
      footer={
        <button
          className="btn-primary w-full gap-2 py-3.5 text-base"
          onClick={submit}
          disabled={add.isPending || !name.trim()}
        >
          {add.isPending ? <LoaderCircle size={18} className="animate-spin" /> : <Bookmark size={18} />}
          Speichern
        </button>
      }
    >
      <label className="block">
        <span className="label">Name</span>
        <input
          className="input text-base"
          autoFocus
          maxLength={60}
          value={name}
          onChange={(e) => setName(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && submit()}
          enterKeyHint="done"
        />
      </label>
      <p className="px-1 text-xs text-cocoa-muted">Später beim Hinzufügen mit einem Tipp eintragen.</p>
      {add.error && <p className="text-sm text-red-500 dark:text-red-400">{(add.error as Error).message}</p>}
    </Sheet>
  )
}

/**
 * Favoriten als Chips: gespeicherte Mahlzeiten (Tipp trägt alles ein) und – mit `onRecipe` – Lieblingsrezepte
 * (1 Portion). „Bearbeiten“ zeigt ein × zum Löschen gespeicherter Mahlzeiten.
 */
export function SavedMealChips({
  meal,
  busy,
  onPick,
  onRecipe,
  label = 'Favoriten',
  scroll = false,
}: {
  /** Mahlzeit, zu der gerade hinzugefügt wird (passende zuerst) */
  meal: Meal | null
  busy?: boolean
  onPick: (m: SavedMeal) => void
  /** Lieblingsrezepte mit anzeigen (1 Portion eintragen) */
  onRecipe?: (r: SavedRecipe) => void
  label?: string
  /** Eine wischbare Reihe statt umbrechender Chips (spart Höhe im Sheet) */
  scroll?: boolean
}) {
  const { data: saved = [] } = useSavedMeals()
  const { data: recipes = [] } = useRecipes()
  const { ids } = useFavoriteRecipes()
  const del = useDeleteSavedMeal()
  const [edit, setEdit] = useState(false)
  const favs = onRecipe ? favoriteRecipes(recipes, ids) : []
  if (saved.length === 0 && favs.length === 0) return null
  const list = sortSavedMeals(saved, meal)
  const chip =
    'press flex h-10 max-w-full items-center gap-1.5 rounded-[10px] bg-cream pl-1.5 pr-3.5 text-sm disabled:opacity-100'
  const plus = (
    <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-sand text-cocoa">
      <Plus size={14} strokeWidth={2.5} />
    </span>
  )

  return (
    <div>
      <GroupLabel
        right={
          saved.length > 0 && (
            <button className="-my-2 h-8 text-xs font-semibold text-brand" onClick={() => setEdit((v) => !v)}>
              {edit ? 'Fertig' : 'Bearbeiten'}
            </button>
          )
        }
      >
        {label}
      </GroupLabel>
      <div
        className={
          scroll
            ? '-mx-5 flex gap-2 overflow-x-auto px-5 pt-1.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden'
            : 'flex flex-wrap gap-2'
        }
      >
        {list.map((m, i) => {
          const t = savedMealTotals(m.items)
          return (
            <span key={m.id} className="anim-rise relative shrink-0" style={{ animationDelay: `${i * 40}ms` }}>
              <button disabled={busy || edit} onClick={() => onPick(m)} className={chip}>
                {plus}
                <span className="max-w-[11rem] truncate font-medium">{m.name}</span>
                <span className="tabular shrink-0 text-xs text-cocoa-muted">{fmtInt(t.kcal)}</span>
              </button>
              {edit && (
                <button
                  className="anim-fade absolute -right-1.5 -top-1.5 grid h-6 w-6 place-items-center rounded-full bg-cocoa text-bg"
                  aria-label={`„${m.name}“ löschen`}
                  onClick={() => del.mutate(m.id)}
                >
                  <X size={13} strokeWidth={3} />
                </button>
              )}
            </span>
          )
        })}
        {!edit &&
          favs.map((r, i) => (
            <button
              key={r.id}
              disabled={busy}
              onClick={() => onRecipe?.(r)}
              className={`${chip} anim-rise shrink-0`}
              style={{ animationDelay: `${(list.length + i) * 40}ms` }}
              aria-label={`${r.title} eintragen (1 Portion)`}
            >
              {plus}
              <span className="max-w-[11rem] truncate font-medium">{r.title}</span>
              <span className="tabular shrink-0 text-xs text-cocoa-muted">{fmtInt(r.kcal)}</span>
            </button>
          ))}
      </div>
    </div>
  )
}
